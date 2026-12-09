"""Original synthetic controls + retained PUBLIC-source integration checks.

No network, checkout, EAGLE execution, private source, or imported script runs.
The expected reference/quantity/net results below are independent fixed controls,
not an assertion that zero XML findings means a manufacturable circuit.
"""
import copy
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import warnings
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools/pi-research"))
import audit_eagle as eagle
from core import (BASELINE_SHA256, condition_group, eligibility_reasons,
                  load_inputs, project, validate, web_url)
from package_sources import checked_path, package_sources, verify_data
from build import archive_payloads, check_outputs, readme_rows, secondary_coverage_text
from shipping import load_shipping, shipping_tables, validate_shipping

OUTPUT = ROOT / "docs/catalogues/pi-research"


def fixture_pair(directory):
    """An authored two-pad buffer with two EXPLICIT nets, not a real board."""
    library = '''<library name="fixture"><description>Authored synthetic test library</description>
      <packages><package name="PKG"><smd name="1" x="0" y="0" dx="1" dy="1" layer="1"/>
      <smd name="2" x="2" y="0" dx="1" dy="1" layer="1"/></package></packages>
      <symbols><symbol name="BUF"><pin name="IN"/><pin name="OUT"/></symbol></symbols>
      <devicesets><deviceset name="BUF"><gates><gate name="G$1" symbol="BUF"/></gates>
      <devices><device name="" package="PKG"><connects><connect gate="G$1" pin="IN" pad="1"/>
      <connect gate="G$1" pin="OUT" pad="2"/></connects></device></devices></deviceset></devicesets></library>'''
    sch = f'''<?xml version="1.0" encoding="utf-8"?><!DOCTYPE eagle SYSTEM "eagle.dtd">
    <eagle version="9.0.0"><drawing><schematic><libraries>{library}</libraries><parts>
    <part name="U1" library="fixture" deviceset="BUF" device="" value="BUFFER"/></parts><sheets><sheet><nets>
    <net name="INPUT"><segment><pinref part="U1" gate="G$1" pin="IN"/></segment></net>
    <net name="OUTPUT"><segment><pinref part="U1" gate="G$1" pin="OUT"/></segment></net>
    </nets></sheet></sheets></schematic></drawing></eagle>'''
    brd = f'''<eagle version="9.0.0"><drawing><board><libraries>{library}</libraries><elements>
    <element name="U1" library="fixture" package="PKG" value="BUFFER"/></elements><signals>
    <signal name="INPUT"><contactref element="U1" pad="1"/></signal>
    <signal name="OUTPUT"><contactref element="U1" pad="2"/></signal>
    </signals></board></drawing></eagle>'''
    a, b = directory / "fixture.sch", directory / "fixture.brd"
    a.write_text(sch)
    b.write_text(brd)
    return a, b


def edit_xml(path, fn):
    root = ET.fromstring(path.read_bytes())
    fn(root)
    path.write_bytes(ET.tostring(root, encoding="utf-8"))


def bom_csv(directory, rows):
    path = directory / "bom.csv"
    with path.open("w", newline="") as out:
        writer = csv.writer(out, delimiter=";")
        writer.writerow(["Qty", "Value", "Parts", "Device", "Package", "MPN"])
        writer.writerows(rows)
    return path


def tiny_xlsx(path, namespace="http://purl.oclc.org/ooxml/spreadsheetml/main", formula=False, extra_sheet=False):
    ns = "{" + namespace + "}"
    root = ET.Element(ns + "worksheet")
    data = ET.SubElement(root, ns + "sheetData")
    for i, values in enumerate((["Qty", "Value", "Parts", "Device", "Package", "MPN"], ["1", "BUFFER", "U1", "BUF", "PKG", "ORDER-CODE"]), 1):
        row = ET.SubElement(data, ns + "row", r=str(i))
        for col, value in zip("ABCDEF", values):
            cell = ET.SubElement(row, ns + "c", r=f"{col}{i}", t="inlineStr")
            inline = ET.SubElement(cell, ns + "is")
            ET.SubElement(inline, ns + "t").text = value
            if formula and i == 2 and col == "A":
                ET.SubElement(cell, ns + "f").text = "1+0"
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("xl/worksheets/sheet1.xml", ET.tostring(root))
        if extra_sheet:
            archive.writestr("xl/worksheets/sheet2.xml", ET.tostring(root))
    return path


class EagleSyntheticTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.sch, self.brd = fixture_pair(self.directory)

    def audit(self, bom=None):
        return eagle.audit_pair(self.sch, self.brd, bom)

    def test_explicit_reference_control_passes_without_signoff(self):
        summary, cad, _, notices = self.audit()
        self.assertEqual((summary["schematic_parts"], summary["board_elements"], summary["board_signals"]), (1, 1, 2))
        self.assertEqual(summary["explicit_contact_count_schematic"], 2)
        self.assertEqual(eagle.structural_findings(summary), {})
        self.assertFalse(summary["eagle_application_opened"])
        self.assertFalse(summary["erc_run"])
        self.assertFalse(summary["drc_run"])
        self.assertFalse(summary["manufacturing_ready"])
        self.assertEqual(cad[0]["procurement_status"], "not-source-verified")
        self.assertIn("Authored synthetic", notices[0]["original_description"])

    def test_changed_signal_detected(self):
        edit_xml(self.brd, lambda r: r.find("drawing/board/signals/signal").set("name", "WRONG"))
        summary = self.audit()[0]
        self.assertEqual(summary["explicit_contact_net_mismatches"], [{"part": "U1", "pad": "1", "schematic_explicit_nets": ["INPUT"], "board_signal_nets": ["WRONG"]}])
        self.assertEqual(eagle.structural_findings(summary)["explicit_contact_net_mismatches"], 1)

    def test_unknown_board_pad_detected(self):
        edit_xml(self.brd, lambda r: r.find("drawing/board/signals/signal/contactref").set("pad", "99"))
        self.assertTrue(any(e.get("error") == "signal pad absent" for e in self.audit()[0]["reference_errors"]))

    def test_unknown_schematic_pin_detected(self):
        edit_xml(self.sch, lambda r: r.find("drawing/schematic/sheets/sheet/nets/net/segment/pinref").set("pin", "MISSING"))
        self.assertTrue(any(e["error"] == "net pinref unresolved" for e in self.audit()[0]["reference_errors"]))

    def test_unknown_device_pad_detected(self):
        edit_xml(self.sch, lambda r: r.find(".//connect").set("pad", "99"))
        self.assertTrue(any("unknown package pad" in e["error"] for e in self.audit()[0]["reference_errors"]))

    def test_missing_packaged_element_detected(self):
        edit_xml(self.brd, lambda r: r.find("drawing/board/elements").clear())
        self.assertEqual(self.audit()[0]["packaged_schematic_parts_absent_from_board"], ["U1"])

    def test_board_library_identity_mismatch_detected(self):
        edit_xml(self.brd, lambda r: r.find("drawing/board/elements/element").set("library_urn", "urn:fixture:different"))
        self.assertEqual(len(self.audit()[0]["pair_identity_mismatches"]), 1)

    def test_same_display_name_different_urns_are_resolved(self):
        for path, parent in [(self.sch, "drawing/schematic"), (self.brd, "drawing/board")]:
            def mutate(root):
                libs = root.find(parent + "/libraries")
                managed = copy.deepcopy(libs[0])
                managed.set("urn", "urn:fixture:managed:1")
                libs.append(managed)
                if path == self.sch:
                    root.find(parent + "/parts/part").set("library_urn", "urn:fixture:managed:1")
                else:
                    root.find(parent + "/elements/element").set("library_urn", "urn:fixture:managed:1")
            edit_xml(path, mutate)
        self.assertEqual(eagle.structural_findings(self.audit()[0]), {})

    def test_duplicate_identical_library_identity_rejected(self):
        edit_xml(self.sch, lambda r: r.find("drawing/schematic/libraries").append(copy.deepcopy(r.find("drawing/schematic/libraries/library"))))
        with self.assertRaisesRegex(ValueError, "duplicate library identity"):
            self.audit()

    def test_duplicate_part_identity_rejected(self):
        edit_xml(self.sch, lambda r: r.find("drawing/schematic/parts").append(copy.deepcopy(r.find("drawing/schematic/parts/part"))))
        with self.assertRaisesRegex(ValueError, "duplicate XML identity"):
            self.audit()

    def test_non_eagle_format_rejected(self):
        self.sch.write_text("<kicad_sch/>")
        with self.assertRaisesRegex(ValueError, "not native EAGLE XML"):
            self.audit()

    def test_entity_and_internal_dtd_rejected(self):
        with self.assertRaisesRegex(ValueError, "DTD|entity"):
            eagle.xml_bytes(b'<!DOCTYPE eagle [<!ENTITY test "expanded">]><eagle>&test;</eagle>')

    def test_utf16_cannot_hide_entity_declaration(self):
        with self.assertRaisesRegex(ValueError, "UTF-8"):
            eagle.xml_bytes('<!DOCTYPE eagle [<!ENTITY test "expanded">]><eagle/>'.encode("utf-16"))

    def test_bounded_reader_rejects_large_input(self):
        path = self.directory / "large"
        path.write_bytes(b"x" * 11)
        with self.assertRaisesRegex(ValueError, "bound"):
            eagle.bounded_bytes(path, 10)

    def test_geometry_and_values_are_not_approved(self):
        def mutate(root):
            root.find("drawing/board/elements/element").set("value", "A DIFFERENT VALUE")
            root.find(".//smd").set("x", "999")
        edit_xml(self.brd, mutate)
        summary = self.audit()[0]
        self.assertEqual(eagle.structural_findings(summary), {})
        self.assertFalse(summary["manufacturing_ready"])
        self.assertIn("geometry", (ROOT / "tools/pi-research/audit_eagle.py").read_text())

    def test_csv_bom_reference_and_quantity_control(self):
        p = bom_csv(self.directory, [[1, "BUFFER", "U1", "BUF", "PKG", "ORDER-CODE"]])
        b = self.audit(p)[0]["bom_reconciliation"]
        self.assertEqual((b["upstream_lines"], b["upstream_quantity_sum"], b["unique_upstream_references"], b["explicit_mpn_lines"]), (1, 1, 1, 1))
        self.assertEqual(b["board_elements_missing_from_upstream_bom"], [])

    def test_bom_quantity_and_duplicate_references_detected(self):
        p = bom_csv(self.directory, [[2, "", "U1", "BUF", "PKG", ""], [1, "", "U1", "BUF", "PKG", ""]])
        b = self.audit(p)[0]["bom_reconciliation"]
        self.assertEqual(len(b["quantity_reference_count_disagreements"]), 1)
        self.assertEqual(b["duplicate_references"], {"U1": [2, 3]})
        self.assertTrue(eagle.structural_findings(self.audit(p)[0]))

    def test_upstream_unknown_reference_detected(self):
        p = bom_csv(self.directory, [[1, "", "U9", "BUF", "PKG", ""]])
        b = self.audit(p)[0]["bom_reconciliation"]
        self.assertEqual(b["upstream_bom_references_not_on_board"], ["U9"])
        self.assertEqual(b["board_elements_missing_from_upstream_bom"], ["U1"])

    def test_strict_ooxml_is_read_without_openpyxl(self):
        p = tiny_xlsx(self.directory / "strict.xlsx")
        bom = eagle.read_upstream_bom(p)
        self.assertEqual([(r["Qty"], r["Parts"], r["MPN"]) for r in bom], [("1", "U1", "ORDER-CODE")])

    def test_transitional_ooxml_is_read(self):
        p = tiny_xlsx(self.directory / "transitional.xlsx", "http://schemas.openxmlformats.org/spreadsheetml/2006/main")
        self.assertEqual(eagle.read_upstream_bom(p)[0]["Parts"], "U1")

    def test_formula_in_source_bom_is_refused(self):
        p = tiny_xlsx(self.directory / "formula.xlsx", formula=True)
        with self.assertRaisesRegex(ValueError, "formula"):
            eagle.read_upstream_bom(p)

    def test_multiple_worksheets_not_silently_dropped(self):
        p = tiny_xlsx(self.directory / "multi.xlsx", extra_sheet=True)
        with self.assertRaisesRegex(ValueError, "exactly one"):
            eagle.read_upstream_bom(p)

    def test_duplicate_zip_members_rejected(self):
        p = self.directory / "duplicate.xlsx"
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            with zipfile.ZipFile(p, "w") as archive:
                archive.writestr("xl/worksheets/sheet1.xml", "<worksheet/>")
                archive.writestr("xl/worksheets/sheet1.xml", "<worksheet/>")
        with self.assertRaisesRegex(ValueError, "duplicate"):
            eagle.read_upstream_bom(p)

    def test_spreadsheet_trigger_strings_are_escaped(self):
        triggers = ["=HYPERLINK(x)", "+1+1", "-1+1", "@SUM(A1)", "  =1+1", "\tplain", "\rplain", "\n=1", "\ufeff=1"]
        for text in triggers:
            self.assertEqual(eagle.spreadsheet_safe(text), "'" + text)
        self.assertEqual(eagle.spreadsheet_safe("ordinary text"), "ordinary text")
        self.assertEqual(eagle.spreadsheet_safe(12), 12)

    def test_cli_fails_on_a_detected_net_mismatch(self):
        edit_xml(self.brd, lambda r: r.find(".//signal").set("name", "WRONG"))
        p = subprocess.run([sys.executable, str(ROOT / "tools/pi-research/audit_eagle.py"), str(self.sch), str(self.brd), "--out", str(self.directory / "audit")], capture_output=True, text=True)
        self.assertEqual(p.returncode, 2, p.stderr)
        self.assertTrue((self.directory / "audit/source-audit.json").exists())


class PriceProjectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows, cls.ledger, cls.design = load_inputs(ROOT)
        cls.output = project(cls.rows, cls.ledger, cls.design)

    def test_original_catalogue_bytes_and_order_preserved(self):
        raw = (ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), BASELINE_SHA256)
        self.assertEqual((len(self.rows), len({r["family"] for r in self.rows})), (356, 29))
        for table in ("comparison", "designs", "backlog"):
            self.assertEqual([(r["family"], r["model"]) for r in self.output[table]], [(r["family"], r["model"]) for r in self.rows])

    def test_every_destination_condition_combination_present(self):
        actual = {(r["row_id"], r["condition_group"], r["city"], r["zip"]) for r in self.output["coverage"]}
        expected = {(f"PI{i:04d}", c, city, z) for i in range(1, 357) for c in ("new", "used_refurbished")
                    for city, z in (("Kingshill", "00850"), ("Frederiksted", "00840"))}
        self.assertEqual(actual, expected)
        self.assertEqual(len(self.output["coverage"]), 1424)

    def test_all_landed_charges_remain_unknown_not_zero(self):
        for row in self.output["coverage"]:
            for field in ("shipping", "tax", "duty", "brokerage", "insurance", "forwarding", "landed_total"):
                self.assertIsNone(row[field])
        self.assertEqual(self.output["counts"]["complete_landed_totals"], 0)
        for row in self.output["offers"]:
            source = self.ledger["sources"][row["source_id"]]
            self.assertEqual(row["review_reference_date"], source["review_date"])
            self.assertIn(source.get("review_date_basis", "reference-review-label"), row["date_basis"])
            self.assertIsNone(row["independent_retrieval_timestamp"])

    def test_unavailable_and_ambiguous_records_cannot_qualify(self):
        base = copy.deepcopy(next(o for o in self.ledger["offers"] if o["id"] == "O0154"))
        self.assertEqual(eligibility_reasons(base, self.ledger), [])
        cases = [{"stock": "sold"}, {"stock": "out-of-stock-stated"}, {"stock": "lead-time"},
                 {"price_kind": "from"}, {"currency": "dollar-unspecified"}, {"price": "0"},
                 {"price": "NaN"}, {"price": "Infinity"}, {"price": "-1"}, {"price_max": "100"},
                 {"date_conflict": True}, {"configuration_conflict": True}, {"functional_condition_gap": "missing camera clasp"},
                 {"model_match": "unresolved"},
                 {"product_url": "https://[bad"}, {"product_url_status": "not-extracted"},
                 {"merchandise_review": {}}, {"superseded_by_source_id": "ADA-SHIP"}]
        for mutation in cases:
            offer = dict(base, **mutation)
            self.assertTrue(eligibility_reasons(offer, self.ledger), mutation)

    def test_invalid_and_credential_urls_not_hyperlinks(self):
        for value in (None, "=1", "file:///tmp/x", "javascript:alert(1)", "https://[bad", "https://u:p@example.org", "https://example.org\n/x"):
            self.assertFalse(web_url(value))
        self.assertTrue(web_url("https://github.com/petit-miner/Blueberry-PI"))

    def test_unknown_currency_and_surplus_stay_separate(self):
        self.assertEqual(condition_group("new"), "new")
        self.assertEqual(condition_group("refurbished"), "used_refurbished")
        self.assertEqual(condition_group("open-box"), "used_refurbished")
        self.assertEqual(condition_group("unused-surplus-original-packaging"), "other_surplus")
        self.assertEqual(condition_group("unused-surplus-repackaged"), "other_surplus")
        for unknown in ("not-stated", "", None, "new-like"):
            self.assertEqual(condition_group(unknown), "unresolved")
        base = next(o for o in self.ledger["offers"] if o["id"] == "O0154")
        self.assertIn("condition-not-established", eligibility_reasons(dict(base, condition="not-stated"), self.ledger))
        for row in self.output["allocation"]:
            self.assertIn(row["currency"], {"USD", "EUR"})
            self.assertNotIn("surplus", row["condition"])

    def test_grouped_and_combined_checks_do_not_inflate_independent_coverage(self):
        c = self.output["counts"]
        self.assertEqual((c["rows_with_independent_new_query"], c["rows_with_independent_used_refurbished_query"]), (15, 15))
        self.assertLess(c["rows_with_independent_new_query"], 356)
        self.assertTrue(any("not-independent" in r["new_research_status"] for r in self.output["comparison"]))

    def test_pi1a_condition_followup_keeps_failed_search_and_retired_boilerplate_out_of_prices(self):
        expected = {
            "C0267": ("META-RPI1A-DOGPILE-N", "new", False),
            "C0268": ("META-RPI1A-BARE-U", "used", True),
            "C0269": ("META-RPI1A-LIBRE-R", "refurbished", True),
            "C0270": ("META-RPI1A-UTILIBRE-O", "open-box", True),
            "C0271": ("RPI1A-NEW-SEARCH", "new", True),
            "C0272": ("RPI1A-ADA1344-PRIMARY", "new", False),
            "C0273": ("RPI1A-CORE1344-PRIMARY", "new", False),
        }
        checks = {c["id"]: c for c in self.ledger["checks"]}
        for cid, (sid, condition, independent) in expected.items():
            c = checks[cid]
            self.assertEqual((c["family"], c["models"]), ("Raspberry Pi", ["Pi 1 Model A"]))
            self.assertEqual((c["source_id"], c["conditions"], c["independent_condition_search"]),
                             (sid, condition, independent))
            self.assertEqual(self.ledger["sources"][sid]["review_date"], "2026-11-17")
        self.assertEqual(self.ledger["sources"]["META-RPI1A-DOGPILE-N"]["kind"], "retrieval-failure")
        self.assertIn("IN STOCK", self.ledger["sources"]["RPI1A-ADA1344-PRIMARY"]["summary"])
        self.assertIn("No longer stocked", self.ledger["sources"]["RPI1A-ADA1344-PRIMARY"]["summary"])
        pi1a = self.output["comparison"][0]
        self.assertEqual(pi1a["row_id"], "PI0001")
        self.assertEqual((pi1a["new_independent_queries"], pi1a["used_refurbished_independent_queries"],
                          pi1a["new_primary_product_checks"]), (1, 3, 2))
        self.assertEqual((pi1a["new_eligible_offer_count"], pi1a["used_refurbished_eligible_offer_count"]), (0, 0))
        self.assertIsNone(pi1a["new_usd_item_price"])
        self.assertIsNone(pi1a["landed_total_00850"])
        self.assertIsNone(pi1a["landed_total_00840"])

    def test_pi1ab_followup_keeps_partial_primary_condition_stock_and_date_limits(self):
        expected = {
            "C0274": ("META-RPI1B-DOGPILE-N", "new", False),
            "C0275": ("META-RPI1B-BARE-U", "used", True),
            "C0276": ("META-RPI1B-LIBRE-R", "refurbished", True),
            "C0277": ("META-RPI1B-UTILIBRE-O", "open-box", True),
            "C0278": ("RPI1A-PRIDOPIA-PRIMARY", "not-stated", False),
            "C0279": ("RPI1B-EBAY-256054430084-PRIMARY", "used", False),
            "C0280": ("RPI1B-EBAY-227393741457-PRIMARY", "used", False),
            "C0281": ("RPI1B-EBAY-SEARCH-MIXED", "new;used;refurbished;open-box", False),
        }
        checks = {c["id"]: c for c in self.ledger["checks"]}
        for cid, (sid, condition, independent) in expected.items():
            c = checks[cid]
            self.assertEqual((c["source_id"], c["conditions"], c["independent_condition_search"]),
                             (sid, condition, independent))
            self.assertEqual(c["models"], ["Pi 1 Model A" if cid == "C0278" else "Pi 1 Model B"])
            self.assertEqual(self.ledger["sources"][sid]["review_date"], "2026-11-17")
            self.assertEqual(self.ledger["sources"][sid]["review_date_basis"], "reference-review-label")
            self.assertIsNone(self.ledger["sources"][sid]["independent_retrieval_timestamp"])
        self.assertEqual(self.ledger["sources"]["META-RPI1B-DOGPILE-N"]["kind"], "retrieval-failure")
        self.assertEqual(self.ledger["sources"]["META-RPI1B-UTILIBRE-O"]["chunks"], [0, 1, 2])
        ab_method_ids = {"META-RPI1B-DOGPILE-N", "META-RPI1B-BARE-U", "META-RPI1B-LIBRE-R", "META-RPI1B-UTILIBRE-O"}
        self.assertEqual({m["source_id"] for m in self.ledger["method_attempts"]} & ab_method_ids, ab_method_ids)
        offers = {o["id"]: o for o in self.output["offers"]}
        a, b1, b2 = (offers[cid] for cid in ("O0303", "O0304", "O0305"))
        self.assertEqual((a["condition"], a["condition_group"], a["price"], a["currency"], a["stock"]),
                         ("not-stated", "unresolved", "20.00", "GBP", "out-of-stock-stated"))
        self.assertIn("condition-not-established", a["exclusion_reasons"])
        self.assertEqual((b1["seller_id"], b1["condition"], b1["price"]), ("ebay-hollitronic2", "used", "34.99"))
        self.assertEqual((b2["seller_id"], b2["condition"], b2["price"]), ("ebay-kaaar-bftju4zv", "used", "22.00"))
        self.assertIn("New No Box", b1["notes"])
        for o in (b1, b2):
            self.assertIn("source-date-conflict-needs-revalidation", o["exclusion_reasons"])
            self.assertIn("23462", o["evidence_summary"])
            self.assertIsNone(o["independent_retrieval_timestamp"])
        for o in (a, b1, b2):
            self.assertFalse(o["eligible_merchandise_only"])
            for zipcode in ("00850", "00840"):
                self.assertIsNone(o["shipping_" + zipcode])
                self.assertIsNone(o["landed_total_" + zipcode])
            self.assertNotIn(o["id"], {a["offer_id"] for a in self.output["allocation"]})
        self.assertEqual(offers["O0173"]["stock"], "sold-ended", "old sold listing was not overwritten")
        pi1b = self.output["comparison"][1]
        self.assertEqual((pi1b["new_independent_queries"], pi1b["used_refurbished_independent_queries"],
                          pi1b["used_refurbished_primary_product_checks"]), (0, 3, 3))
        # Historical facts above remain scoped to their original IDs. Current
        # aggregate counts are pinned separately in the Pi4/Pi5/Zero controls.

    def test_original_pi1ab_documentation_history_is_not_native_design_or_blanket_circuit_rights(self):
        repo = self.design["repositories"]["raspberrypi/documentation"]
        self.assertEqual((repo["commit"], repo["tree_sha"]),
                         ("adc6175c45fda13ab7f9930436e181811b5dd46a", "a381fde90e66a4bfe0560e3aabdfdac57ee35228"))
        f = next(f for f in repo["files"] if f["path"].endswith("sbcs/sbc-models.adoc"))
        self.assertEqual((f["bytes"], f["git_blob_sha1"], f["sha256"]),
                         (39353, "8a1efa93b57fb69c5289e2344eba6544ca51ce19", "c51d726e0f1396cded56209cbe4e835466c30defd6f7d0aab039ad5c86b1af49"))
        self.assertIn("Complete text read", f["content_review"])
        historic = self.design["external_sources"]["RPI-DOCS-HISTORICAL-SCHEMATICS"]
        self.assertEqual((historic["commit"], historic["tree_sha"]),
                         ("0e86773f5170f708f306471960dcdb66e263ebed", "52b76addde87737effb0b5f15e23003ac51720db"))
        self.assertEqual((historic["bytes"], historic["sha256"]),
                         (1308, "9beebb53414e1af40283006a939c246975183eaa2220051870230f08abfc60f7"))
        self.assertFalse(historic["executed"])
        notice = self.design["external_sources"]["RPI-DOCS-HISTORICAL-LICENCE"]
        self.assertIn("not a blanket licence", notice["finding"])
        fallback = self.design["external_sources"]["RPI-ORIGINAL-AB-FALLBACK"]
        self.assertIn("not queried", fallback["review_scope"])
        for row in self.output["designs"][:2]:
            self.assertEqual(row["design_status"], "official-identity-documentation-native-source-unestablished")
            self.assertIn("not-established", row["native_format"])
            self.assertEqual(row["bom_status"], "not-established")
            for flag in ("eagle_file_delivered", "erc_run", "drc_run", "manufacturing_ready", "component_procurement_complete"):
                self.assertFalse(row[flag])
        self.assertEqual(self.output["counts"]["rows_with_design_source_disposition"], 52)

    def test_workbook_readme_uses_projected_counts_not_stale_literal_totals(self):
        readme = {r["section"]: r["details"] for r in readme_rows(self.output, self.ledger)}
        self.assertIn("All 328 offer-or-lead records", readme["Offers"])
        self.assertIn(";52 have some source-discovery/review evidence", readme["Design matrix"])
        synthetic = copy.deepcopy(self.output)
        synthetic["counts"].update(offer_or_lead_records=999, rows_with_design_source_disposition=88,
                                    native_eagle_pairs_delivered=3, remaining_native_eagle_entries=353)
        # Counts-only synthetic fixture is not new research/native-design evidence.
        readme = {r["section"]: r["details"] for r in readme_rows(synthetic, self.ledger)}
        self.assertIn("All 999 offer-or-lead records", readme["Offers"])
        self.assertIn(";88 have some source-discovery/review evidence", readme["Design matrix"])
        self.assertIn("3 original native EAGLE pairs", readme["Design matrix"])
        self.assertIn(";353 are not delivered", readme["Design matrix"])

    def test_plus_followup_separates_all_eight_queries_from_primary_failures_and_excluded_offers(self):
        checks = {c["id"]: c for c in self.ledger["checks"]}
        for n in range(282, 290):
            c = checks[f"C{n:04d}"]
            self.assertTrue(c["independent_condition_search"])
            self.assertEqual(len(c["models"]), 1)
        offers = {o["id"]: o for o in self.output["offers"]}
        for oid in ("O0306", "O0307", "O0308", "O0309"):
            o = offers[oid]
            self.assertFalse(o["eligible_merchandise_only"])
            self.assertNotIn(oid, {a["offer_id"] for a in self.output["allocation"]})
            self.assertIsNone(o["landed_total_00850"])
            self.assertIsNone(o["landed_total_00840"])
            self.assertIn("reference-review-label", o["date_basis"])
        self.assertEqual((offers["O0308"]["stock"], offers["O0308"]["price_kind"]), ("sold-ended", "lot-of-two"))
        self.assertEqual((offers["O0309"]["currency"], offers["O0309"]["price"]), ("EUR", "34.00"))
        self.assertIn("source-date-conflict-needs-revalidation", offers["O0307"]["exclusion_reasons"])
        self.assertEqual(self.ledger["sources"]["RPI1BP-NEWARK68X0156"]["kind"], "retrieval-failure")
        tranche = next(f for f in self.ledger["bounded_followups"] if f["id"] == "pi1plus-separate-condition-and-primary-followup")
        self.assertTrue({offers[oid]["source_id"] for oid in ("O0306", "O0307", "O0308", "O0309")} <= set(tranche["source_ids"]))

    def test_plus_official_product_pages_do_not_become_circuits_or_complete_research(self):
        for row in self.output["designs"][2:4]:
            self.assertIn(row["model"], ("Pi 1 Model A+", "Pi 1 Model B+"))
            self.assertEqual(row["design_status"], "official-identity-documentation-native-source-unestablished")
            self.assertFalse(row["eagle_file_delivered"])
            self.assertFalse(row["erc_run"])
            self.assertFalse(row["drc_run"])
            self.assertFalse(row["manufacturing_ready"])
        self.assertEqual(self.output["counts"]["native_eagle_pairs_delivered"], 2)
        self.assertEqual(self.output["counts"]["open_backlog_rows"], 356)

    def test_partial_allocation_has_no_duplicate_entry_within_scenario(self):
        keys = [(a["row_id"], a["condition_group"], a["currency"]) for a in self.output["allocation"]]
        self.assertEqual(len(keys), len(set(keys)))
        pi5 = [a for a in self.output["allocation"] if a["family"] == "Raspberry Pi" and a["model"] == "Pi 5"]
        self.assertEqual([a["offer_id"] for a in pi5], ["O0154"])

    def test_seller_basket_and_allocation_totals_fixed_controls(self):
        totals = {(a["condition_group"], a["currency"]): (a["rows_covered"], a["merchandise_subtotal"]) for a in self.output["allocation_totals"]}
        self.assertEqual(totals, {("new", "USD"): (33, "2380.76"), ("new", "EUR"): (1, "35.59"), ("used_refurbished", "USD"): (4, "149.99")})
        friendly = next(b for b in self.output["seller_baskets"] if b["seller_id"] == "friendlyelec")
        self.assertEqual((friendly["catalogue_rows_covered"], friendly["merchandise_subtotal"]), (9, "974.99"))
        self.assertEqual(len(self.output["offers"]), 328)

    def test_duplicate_marketplace_alias_not_a_second_seller(self):
        sellers = [s for s in self.ledger["sellers"] if "rolorolo" in s.lower()]
        self.assertEqual(sellers, ["ebay-rolorolo"])
        self.assertNotEqual(next(o["seller_id"] for o in self.ledger["offers"] if o["id"] == "O0150"), "robotshop")

    def test_validation_rejects_false_independent_search_and_false_landed_quote(self):
        bad = copy.deepcopy(self.ledger)
        bad["checks"][0]["independent_condition_search"] = not bad["checks"][0]["independent_condition_search"]
        with self.assertRaisesRegex(ValueError, "independent condition search"):
            validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, bad, self.design)
        bad = copy.deepcopy(self.ledger)
        bad["shipping_attempts"][0]["rates"][0]["accepted_for_landed_total"] = True
        with self.assertRaisesRegex(ValueError, "landed quote"):
            validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, bad, self.design)

    def test_validation_rejects_orphan_model_and_reference_date_drift(self):
        bad = copy.deepcopy(self.ledger)
        bad["offers"][0]["model"] = "NOT AN ORIGINAL CATALOGUE ENTRY"
        with self.assertRaisesRegex(ValueError, "orphan offer"):
            validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, bad, self.design)
        bad = copy.deepcopy(self.ledger)
        bad["review_date"] = "2026-12-05"
        with self.assertRaisesRegex(ValueError, "reference dates"):
            validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, bad, self.design)

    def test_source_review_dates_can_differ_without_redating_the_catalogue_or_other_sources(self):
        # Authored hypothetical later review, not an actual retrieval receipt.
        ledger = copy.deepcopy(self.ledger)
        source_id = next(o["source_id"] for o in ledger["offers"] if o["id"] == "O0154")
        ledger["sources"][source_id].update(review_date="2026-11-18",
                                             review_date_basis="recorded-source-review-date")
        validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, ledger, self.design)
        projected = project(self.rows, ledger, self.design)
        row = next(o for o in projected["offers"] if o["id"] == "O0154")
        self.assertEqual(row["review_reference_date"], "2026-11-18")
        self.assertIn("recorded-source-review-date", row["date_basis"])
        self.assertIsNone(row["independent_retrieval_timestamp"])
        self.assertIsNone(row["retrieval_timestamp_source"])
        self.assertEqual(ledger["reference_date"], "2026-11-17")
        self.assertEqual(ledger["sources"]["RPI1A-PRIDOPIA-PRIMARY"], self.ledger["sources"]["RPI1A-PRIDOPIA-PRIMARY"])
        self.assertEqual(projected["allocation_totals"], self.output["allocation_totals"])

    def test_source_chronology_validation_rejects_invalid_dates_and_untraceable_timestamps(self):
        source_id = "RPI1A-PRIDOPIA-PRIMARY"
        cases = [
            {"review_date": "2026-11-18"},  # No independently declared review basis.
            {"review_date": "2026-02-30"}, {"review_date": "20261117"}, {"review_date": None},
            {"review_date_basis": "publisher-date"}, {"review_date_basis": []},
            {"date_conflict": "false"},
            {"retrieval_timestamp_source": "receipt without a timestamp"},
            {"independent_retrieval_timestamp": "2026-11-17T12:00:00Z"},
        ]
        for stamp in ("2026-11-17", "2026-11-17T12:00:00", "2026-02-30T12:00:00Z",
                      "2026-11-17 12:00:00Z", "2026-11-17T12:00:00+00:60", True):
            cases.append({"independent_retrieval_timestamp": stamp,
                          "retrieval_timestamp_source": "Authored synthetic test only"})
        for fields in cases:
            ledger = copy.deepcopy(self.ledger)
            ledger["sources"][source_id].update(fields)
            with self.subTest(fields=fields), self.assertRaisesRegex(ValueError, "source .*date|source .*timestamp"):
                validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, ledger, self.design)

    def test_recorded_retrieval_time_survives_projection_but_never_erases_date_conflicts(self):
        ledger = copy.deepcopy(self.ledger)
        # These are synthetic values to exercise preservation, NOT new evidence.
        stamp, receipt = "2026-11-18T09:30:00+02:00", "Authored synthetic control; no network retrieval"
        base_offer = next(o for o in ledger["offers"] if o["id"] == "O0154")
        ledger["sources"][base_offer["source_id"]].update(
            independent_retrieval_timestamp=stamp, retrieval_timestamp_source=receipt, date_conflict=True)
        conflicted_offer = next(o for o in ledger["offers"] if o["id"] == "O0304")
        ledger["sources"][conflicted_offer["source_id"]].update(
            independent_retrieval_timestamp=stamp, retrieval_timestamp_source=receipt)
        validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, ledger, self.design)
        offers = {o["id"]: o for o in project(self.rows, ledger, self.design)["offers"]}
        for oid in ("O0154", "O0304"):
            self.assertEqual(offers[oid]["independent_retrieval_timestamp"], stamp)
            self.assertEqual(offers[oid]["retrieval_timestamp_source"], receipt)
            self.assertEqual(offers[oid]["review_reference_date"], "2026-11-17")
            self.assertFalse(offers[oid]["eligible_merchandise_only"])
            self.assertIn("source-date-conflict-needs-revalidation", offers[oid]["exclusion_reasons"])
        for source in self.ledger["sources"].values():
            self.assertIsNone(source.get("independent_retrieval_timestamp"), "real sources have no independently retained receipt")

    def test_local_watcher_writes_honest_coverage_not_an_autonomous_research_claim(self):
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp) / "progress.json"
            proc = subprocess.run([sys.executable, str(ROOT / "tools/pi-research/watch.py"), "--once", "--out", str(out)],
                                  capture_output=True, text=True)
            self.assertEqual(proc.returncode, 0, proc.stderr)
            result = json.loads(out.read_text())
            self.assertEqual(result["counts"]["rows_with_independent_new_query"], 15)
            self.assertEqual(result["counts"]["rows_with_independent_used_refurbished_query"], 15)
            self.assertEqual(len(result["row_coverage"]), 356)
            self.assertEqual(result["watcher_kind"], "local-ledger-projection-only-not-autonomous-web-research")

    def test_pdf_carrier_and_mechanical_sources_are_not_promoted_to_eagle(self):
        d = self.output["designs"]
        self.assertEqual(sum(r["eagle_file_delivered"] for r in d), 2)
        self.assertEqual({r["family"] for r in d if r["eagle_file_delivered"]}, {"Blueberry-PI"})
        self.assertFalse(any(r["manufacturing_ready"] for r in d))
        self.assertEqual(sum(r["design_status"] == "source-discovery-pending" for r in d), 304)


class Pi4ZeroFollowupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows, cls.ledger, cls.design = load_inputs(ROOT)
        cls.output = project(cls.rows, cls.ledger, cls.design)
        cls.tranche = next(f for f in cls.ledger["bounded_followups"]
                           if f["id"] == "pi4-pi5-zero-four-condition-and-source-followup")
        cls.offers = {o["id"]: o for o in cls.output["offers"]}

    def test_new_evidence_has_fixed_counts_and_declared_review_not_a_retrieval_timestamp(self):
        counts = self.output["counts"]
        expected = dict(source_records=453, offer_or_lead_records=328, research_checks=373,
                        seller_identities=101, eligible_merchandise_offer_records=42,
                        new_rows_with_merchandise_candidates=33,
                        used_refurbished_rows_with_merchandise_candidates=4,
                        used_only_rows_with_merchandise_candidates=3, open_box_rows_with_merchandise_candidates=1,
                        refurbished_rows_with_merchandise_candidates=0,
                        rows_with_independent_new_query=15, rows_with_independent_used_refurbished_query=15,
                        rows_with_primary_new_product_check=68, rows_with_primary_used_refurbished_product_check=15,
                        rows_with_design_source_disposition=52, native_eagle_pairs_delivered=2,
                        remaining_native_eagle_entries=354, open_backlog_rows=356)
        for field, value in expected.items():
            self.assertEqual(counts[field], value, field)
        self.assertEqual(self.tranche["after_counts"], counts)
        self.assertEqual(len(self.ledger["method_attempts"]), 74)
        self.assertEqual(self.tranche["check_ids"], [f"C{i:04d}" for i in range(326,374)])
        self.assertEqual(self.tranche["offer_ids"], [f"O{i:04d}" for i in range(315,329)])
        self.assertEqual(self.tranche["review_reference_date"], "2026-11-17")
        for sid in self.tranche["source_ids"]:
            source = self.ledger["sources"][sid]
            self.assertEqual((source["review_date"], source["review_date_basis"]),
                             ("2026-11-17", "recorded-source-review-date"))
            self.assertIsNone(source["independent_retrieval_timestamp"])
            self.assertIsNone(source.get("retrieval_timestamp_source"))

    def test_twenty_condition_queries_are_not_twenty_extra_models_or_primary_reviews(self):
        selected = [c for c in self.ledger["checks"] if c["id"] in self.tranche["check_ids"]]
        independent = [c for c in selected if c["independent_condition_search"]]
        models = [row["model"] for row in self.rows[8:13]]
        self.assertEqual(len(independent), 20)
        self.assertEqual({(c["models"][0], c["conditions"]) for c in independent},
                         {(model, condition) for model in models for condition in ("new", "used", "refurbished", "open-box")})
        requested = [c for c in selected if c["scope"] == "requested-search-method-attempt"]
        self.assertEqual(len(requested), 5)
        self.assertTrue(all(not c["independent_condition_search"] for c in requested))
        self.assertIn("unavailable", self.ledger["sources"]["META-RPI45Z-DOGPILE-N"]["summary"])
        self.assertIn("not a product search", self.ledger["sources"]["META-RPI45Z-SEARX-DIRECTORY"]["summary"])
        for row in self.output["comparison"][8:13]:
            self.assertEqual((row["new_independent_queries"], row["used_refurbished_independent_queries"]), (1, 3))

    def test_eligible_used_candidates_keep_ram_adapter_actual_stock_and_one_allocation(self):
        eligible = [oid for oid in self.tranche["offer_ids"] if self.offers[oid]["eligible_merchandise_only"]]
        self.assertEqual(eligible, ["O0315", "O0317", "O0321"])
        for oid, price, quantity in (("O0315", "40.00", 1), ("O0317", "62.99", 3), ("O0321", "24.99", 1)):
            offer = self.offers[oid]
            self.assertEqual((offer["condition"], offer["price"], offer["stock_quantity_stated"]), ("used", price, quantity))
            self.assertTrue(offer["merchandise_review"]["quantity_one"])
            self.assertIsNone(offer["landed_total_00850"])
            self.assertIsNone(offer["landed_total_00840"])
        for oid in ("O0315", "O0317"):
            self.assertIn("HDMI-to-microHDMI adapter", self.offers[oid]["configuration"])
            self.assertIn("RPI4B-SICKLE-STORE-API", self.offers[oid]["corroborating_source_ids"])
            self.assertNotIn("comparison_key", self.offers[oid], "not like-for-like with other RAM/bare-board offers")
        chosen = {a["offer_id"] for a in self.output["allocation"]}
        self.assertTrue({"O0315", "O0321"} <= chosen)
        self.assertNotIn("O0317", chosen, "8GB alternative is not an extra Pi4 to buy")
        sickle_basket = next(b for b in self.output["seller_baskets"] if b["seller_id"] == "sickle-and-scythe")
        self.assertEqual((sickle_basket["catalogue_rows_covered"], sickle_basket["merchandise_subtotal"]), (1, "40.00"))
        self.assertEqual([s for s in self.ledger["sellers"] if "baily" in s], ["ebay-baily"])

    def test_refreshes_keep_previous_observations_and_do_not_add_units(self):
        self.assertEqual(len(self.tranche["refreshed_offer_ids"]), 6)
        for oid in self.tranche["refreshed_offer_ids"]:
            current = self.offers[oid]
            previous = current["previous_observations"]
            self.assertEqual(len(previous), 1)
            self.assertEqual(previous[0]["id"], current["id"])
            self.assertEqual(previous[0]["product_url"], current["product_url"])
            self.assertEqual(previous[0]["seller_id"], current["seller_id"])
            self.assertNotEqual(previous[0]["source_id"], current["source_id"])
            self.assertEqual(self.ledger["sources"][current["source_id"]]["refresh_of_offer_ids"], [oid])
            self.assertEqual(sum(o["id"] == oid for o in self.output["offers"]), 1)
        prior_ada = self.offers["O0167"]["previous_observations"][0]
        self.assertEqual(eligibility_reasons(prior_ada, self.ledger), [], "historical source/stock fact not erased")
        self.assertIn("source-date-conflict-needs-revalidation", self.offers["O0167"]["exclusion_reasons"])
        for oid in ("O0068", "O0087", "O0085", "O0076"):
            self.assertEqual(self.offers[oid]["stock"], "out-of-stock-stated")
        for oid in ("O0079", "O0076"):
            self.assertIn("configuration-conflict", self.offers[oid]["exclusion_reasons"])
        zw_sequence = self.ledger["sources"]["RPIZW-PS-PRIMARY-REVIEW"]["observation_sequence"]
        self.assertEqual([o["stock"] for o in zw_sequence], ["not-verified", "out-of-stock-stated"])
        self.assertTrue(all(o["independent_retrieval_timestamp"] is None for o in zw_sequence))

    def test_date_kit_damage_sold_refurbished_and_variant_gaps_remain_excluded(self):
        expected = {
            "O0316": "configuration-conflict", "O0318": "source-date-conflict-needs-revalidation",
            "O0319": "not-stated-ready-stock-quantity-one", "O0320": "functional-condition-gap",
            "O0322": "configuration-conflict", "O0323": "not-stated-ready-stock-quantity-one",
            "O0324": "no-positive-finite-item-price", "O0325": "quantity-one-not-confirmed",
            "O0326": "price-range-not-exact-price", "O0327": "not-stated-ready-stock-quantity-one",
            "O0328": "no-positive-finite-item-price"}
        for oid, reason in expected.items():
            self.assertFalse(self.offers[oid]["eligible_merchandise_only"], oid)
            self.assertIn(reason, self.offers[oid]["exclusion_reasons"], oid)
        self.assertEqual((self.offers["O0318"]["price"], self.offers["O0318"]["stock_quantity_stated"]), ("29.95", 2))
        self.assertEqual((self.offers["O0322"]["condition"], self.offers["O0322"]["price"]), ("open-box", "47.45"))
        self.assertIn("missing locking clasp", self.offers["O0320"]["configuration"])
        self.assertIsNone(self.offers["O0324"]["price"], "accepted BestOffer price was undisclosed")
        self.assertEqual(self.offers["O0324"]["displayed_price"], "34.99")
        self.assertEqual(self.offers["O0325"]["currency"], "INR")
        self.assertIn("currency-iso-not-confirmed", self.offers["O0325"]["exclusion_reasons"])
        self.assertIsNone(self.offers["O0328"]["price"], "selected New price must not price unselected OpenBox")
        self.assertNotIn("date_conflict", self.offers["O0321"], "prospective delivery estimate alone is not a conflict")

    def test_offer_history_validation_fails_on_mismatched_or_orphan_history(self):
        for field, value in (("id", "O9999"), ("seller_id", "other"), ("source_id", "MISSING"),
                             ("product_url", "https://example.org/different-product")):
            ledger = copy.deepcopy(self.ledger)
            offer = next(o for o in ledger["offers"] if o["id"] == "O0167")
            offer["previous_observations"][0][field] = value
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, "previous offer observation"):
                validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, ledger, self.design)
        for value in (None, {}, "not-a-list", [None]):
            ledger = copy.deepcopy(self.ledger)
            next(o for o in ledger["offers"] if o["id"] == "O0167")["previous_observations"] = value
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "observation history|previous offer observation"):
                validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, ledger, self.design)

    def test_historical_baseline_reconstructs_from_refresh_history_without_rewriting_old_facts(self):
        ledger, design = copy.deepcopy(self.ledger), copy.deepcopy(self.design)
        new_sources, new_offers = set(self.tranche["source_ids"]), set(self.tranche["offer_ids"])
        ledger["sources"] = {sid: value for sid, value in ledger["sources"].items() if sid not in new_sources}
        ledger["checks"] = [c for c in ledger["checks"] if c["source_id"] not in new_sources]
        ledger["method_attempts"] = [m for m in ledger["method_attempts"] if m["source_id"] not in new_sources]
        new_sellers = {o["seller_id"] for o in ledger["offers"] if o["id"] in new_offers}
        prior_sellers = {o["seller_id"] for o in ledger["offers"] if o["id"] not in new_offers}
        ledger["offers"] = [o["previous_observations"][0] if o["id"] in self.tranche["refreshed_offer_ids"] else o
                            for o in ledger["offers"] if o["id"] not in new_offers]
        ledger["sellers"] = {sid: value for sid, value in ledger["sellers"].items() if sid not in new_sellers - prior_sellers}
        old_policy = ledger["sellers"]["pishop"]["previous_policy_observations"][0]
        ledger["sellers"]["pishop"] = old_policy
        ledger["bounded_followups"] = [f for f in ledger["bounded_followups"] if f["id"] != self.tranche["id"]]
        new_models = {row["model"] for row in self.rows[8:13]}
        design["records"] = [r for r in design["records"] if not (r["family"] == "Raspberry Pi" and r["model"] in new_models)]
        validate((ROOT / "docs/catalogues/pi-hardware-catalogue.csv").read_bytes(), self.rows, ledger, design)
        historical = project(self.rows, ledger, design)
        self.assertEqual(historical["counts"], self.tranche["before_counts"])
        self.assertEqual((len(ledger["sources"]), len(ledger["offers"]), len(ledger["checks"]), len(ledger["sellers"])), (405, 314, 325, 91))
        self.assertEqual(len(ledger["method_attempts"]), 49)
        self.assertEqual(historical["counts"]["eligible_merchandise_offer_records"], 40)
        self.assertEqual(historical["counts"]["rows_with_design_source_disposition"], 47)
        totals = {(a["condition_group"], a["currency"]): (a["rows_covered"], a["merchandise_subtotal"]) for a in historical["allocation_totals"]}
        self.assertEqual(totals, {("new", "USD"): (33, "2380.76"), ("new", "EUR"): (1, "35.59"), ("used_refurbished", "USD"): (2, "85.00")})

    def test_bounded_native_searches_and_corrected_zero_documents_never_become_native_designs(self):
        ext = self.design["external_sources"]
        for sid in ("RPI4-GITHUB-NATIVE-BOUNDED", "RPI5-GITHUB-NATIVE-BOUNDED", "RPIZERO-GITHUB-NATIVE-BOUNDED"):
            self.assertEqual(ext[sid]["total_count"], 0)
            self.assertIs(ext[sid]["incomplete_results"], False)
            self.assertIn("not a global absence", ext[sid]["finding"])
            self.assertFalse(ext[sid]["executed"])
        for sid, count in (("RPI45Z-ARCHIVE-BROAD", 15), ("RPI4-ARCHIVE-BOUNDED", 1),
                           ("RPI5-ARCHIVE-BOUNDED", 0), ("RPIZERO-ARCHIVE-BOUNDED", 1)):
            self.assertEqual(ext[sid]["num_found"], count)
        self.assertIn("RP-008365-DS", ext["RPIZERO-MISLABELED-MECHANICAL"]["url"])
        self.assertIn("MECHANICAL PDF/RPI-ZERO-V1_2", ext["RPIZERO-MISLABELED-MECHANICAL"]["finding"])
        self.assertIn("RP-008366-DS", ext["RPIZERO-CORRECT-REDUCED"]["url"])
        self.assertIn("rev1.3,2016-11-16", ext["RPIZERO-CORRECT-REDUCED"]["finding"])
        self.assertIn("not queried", ext["RPI-ORIGINAL-AB-FALLBACK"]["review_scope"], "historical pending fallback not silently rewritten")
        for row in self.output["designs"][8:13]:
            self.assertEqual(row["bom_status"], "not-established")
            for flag in ("eagle_file_delivered", "erc_run", "drc_run", "manufacturing_ready", "component_procurement_complete"):
                self.assertFalse(row[flag])
        files = {f["path"].split("/")[-1]: f for f in self.design["repositories"]["raspberrypi/documentation"]["files"]}
        self.assertEqual((files["zero-models.adoc"]["bytes"], files["zero-models.adoc"]["git_blob_sha1"], files["zero-models.adoc"]["sha256"]),
                         (11901, "b257f4f8962077db32556702bfe263cf05cffce6", "927faa6fdd07102cc17089dac849563cf0bb44b4e44e1e707e8bae7b95ab1b20"))
        self.assertEqual((files["zero-intro.adoc"]["bytes"], files["zero-intro.adoc"]["sha256"]),
                         (3032, "d1855bc7c67e44deb19eb14976ad45a73abcadbd294368d35833a5fd94ff862b"))

    def test_secondary_summary_tracks_real_and_synthetic_counts_without_additive_claims(self):
        text = secondary_coverage_text(self.output["counts"])
        self.assertIn("cover 4 rows: 3 with used offers, 1 with open-box offers and 0 with refurbished", text)
        self.assertIn("may overlap", text)
        self.assertIn("No eligible ready-stock refurbished", text)
        counts = dict(self.output["counts"], used_refurbished_rows_with_merchandise_candidates=9,
                      used_only_rows_with_merchandise_candidates=6, open_box_rows_with_merchandise_candidates=4,
                      refurbished_rows_with_merchandise_candidates=2)
        text = secondary_coverage_text(counts)
        self.assertIn("cover 9 rows: 6 with used offers, 4 with open-box offers and 2 with refurbished", text)
        self.assertNotIn("No eligible ready-stock refurbished", text)
        self.assertEqual(next(r["details"] for r in readme_rows(self.output, self.ledger) if r["section"] == "Condition candidates"),
                         secondary_coverage_text(self.output["counts"]))


class CarrierReferenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows, cls.ledger, _ = load_inputs(ROOT)
        cls.evidence = load_shipping(ROOT, cls.rows, cls.ledger["reference_date"])
        cls.tables = shipping_tables(cls.evidence, cls.rows, cls.ledger["destinations"])

    def test_conditional_retail_rates_are_not_destination_quotes(self):
        rates = self.tables["carrier_rates"]
        self.assertEqual(len(rates), 6)
        self.assertEqual([r["published_postage_usd"] for r in rates], ["14.65", "25.80", "36.10", None, None, None])
        self.assertEqual(rates[0]["inside_dimensions_inches"], "8-5/8 x 5-3/8 x 1-5/8")
        self.assertEqual(rates[0]["effective_date_stated"], "2026-10-04")
        self.assertTrue(all(r["is_destination_quote"] is False and r["accepted_for_landed_total"] is False for r in rates))
        self.assertEqual(len(self.tables["carrier_sources"]), 13)
        for source in self.tables["carrier_sources"]:
            self.assertIsNone(source["independent_retrieval_timestamp"])
            self.assertLessEqual(len(source["chunks_reviewed"]), source["total_chunks_returned"])

    def test_every_entry_destination_retains_unknown_measurements_charges_and_service(self):
        gaps = self.tables["shipping_gaps"]
        self.assertEqual(len(gaps), 712)
        self.assertEqual({(g["row_id"], g["city"], g["zip"]) for g in gaps},
                         {(f"PI{i:04d}", city, zipcode) for i in range(1,357)
                          for city, zipcode in (("Kingshill", "00850"), ("Frederiksted", "00840"))})
        for gap in gaps:
            for field in ("measured_packed_weight_kg", "measured_outer_length_inches", "measured_outer_width_inches",
                          "measured_outer_height_inches", "verified_shipping_origin_postcode", "verified_country_of_origin",
                          "verified_package_count", "shipping", "tax", "duty", "brokerage", "insurance", "forwarding", "landed_total"):
                self.assertIsNone(gap[field], (gap["row_id"], field))
            for field in ("flat_rate_fit_confirmed", "lead_is_measured_outer_package", "actual_seller_consolidation_confirmed",
                          "usps_service_accepted", "ups_service_accepted", "fedex_service_accepted", "address_validated_quote"):
                self.assertIs(gap[field], False)

    def test_one_seller_logistics_lead_is_not_a_generic_shipping_weight_or_verified_origin(self):
        leads = [g for g in self.tables["shipping_gaps"] if g["gross_weight_g_lead"] is not None]
        self.assertEqual(len(leads), 2)
        self.assertEqual({g["model"] for g in leads}, {"Pi 3 Model A+"})
        for lead in leads:
            self.assertEqual((lead["gross_weight_g_lead"], lead["dimensions_mm_lead"]), ("65", "120 x 75 x 20"))
            self.assertFalse(lead["lead_is_measured_outer_package"])
            self.assertIsNone(lead["measured_packed_weight_kg"])
            self.assertIsNone(lead["verified_country_of_origin"])

    def test_reference_validation_refuses_quote_promotion_invalid_amounts_and_orphan_sources(self):
        mutations = [("accepted_for_landed_total", True), ("is_destination_quote", None),
                     ("source_id", "MISSING"), ("published_postage_usd", "NaN"),
                     ("published_postage_usd", "-1"), ("published_postage_usd", 0)]
        for field, value in mutations:
            bad = copy.deepcopy(self.evidence)
            bad["rate_references"][0][field] = value
            with self.assertRaises(ValueError, msg=(field,value)):
                validate_shipping(bad, self.rows, self.ledger["reference_date"])
        bad = copy.deepcopy(self.evidence)
        bad["sources"][0]["chunks_reviewed"] = [33]
        with self.assertRaisesRegex(ValueError, "source scope"):
            validate_shipping(bad, self.rows, self.ledger["reference_date"])

    def test_reference_validation_refuses_unverified_lead_promotion_and_wrong_zip(self):
        for field in ("is_measured_outer_shipping_package", "applies_to_all_sellers_or_revisions"):
            bad = copy.deepcopy(self.evidence)
            bad["logistics_leads"][0][field] = True
            with self.assertRaisesRegex(ValueError, "logistics lead promoted"):
                validate_shipping(bad, self.rows, self.ledger["reference_date"])
        with self.assertRaisesRegex(ValueError, "both distinct destination"):
            shipping_tables(self.evidence, self.rows, [{"city":"Frederiksted", "zip":"00850"}])

    def test_pi2_pi3_tranche_keeps_redirects_unavailable_conditions_and_native_gaps_explicit(self):
        tranche = next(f for f in self.ledger["bounded_followups"]
                       if f["id"] == "pi2-pi3-four-condition-and-shipping-input-followup")
        checks = {c["id"]: c for c in self.ledger["checks"]}
        self.assertEqual(len(tranche["source_ids"]), 29)
        self.assertEqual(len(tranche["check_ids"]), 29)
        selected = [checks[c] for c in tranche["check_ids"]]
        self.assertEqual(sum(c["independent_condition_search"] for c in selected), 16)
        self.assertEqual({c["conditions"] for c in selected if c["independent_condition_search"]},
                         {"new", "used", "refurbished", "open-box"})
        for sid in ("RPI2B-EBAY405815746463-REDIRECT", "RPI2B-EBAY116745427854-REDIRECT"):
            self.assertIn("1837497964", self.ledger["sources"][sid]["summary"])
        offers = {o["id"]: o for o in self.ledger["offers"]}
        for oid in ("O0310", "O0311", "O0312", "O0313", "O0314"):
            self.assertTrue(eligibility_reasons(offers[oid], self.ledger), oid)
        self.assertIsNone(offers["O0311"]["price"])
        self.assertIsNone(offers["O0312"]["price"], "linked New alternative must not price open-box unit")
        self.assertEqual(offers["O0313"]["stock"], "sold-ended")
        plus = next(f for f in self.ledger["bounded_followups"] if f["id"] == "pi1plus-separate-condition-and-primary-followup")
        for sid in plus["source_ids"]:
            self.assertEqual(self.ledger["sources"][sid]["review_date_basis"], "reference-review-label")
        self.assertNotIn("date_conflict", offers["O0309"], "prospective delivery date alone is not a date conflict")
        designs = project(self.rows, self.ledger, load_inputs(ROOT)[2])["designs"][4:8]
        self.assertTrue(all(not r["eagle_file_delivered"] and not r["manufacturing_ready"] for r in designs))


    def test_device_leads_and_usps_only_policy_are_not_outer_packages_or_lane_quotes(self):
        leads = [g for g in self.tables["shipping_gaps"] if g["device_weight_g_lead"] is not None]
        self.assertEqual(len(leads), 4)
        expected = {"Pi Zero": ("9", "65 x 30 x 5"), "Pi Zero W": ("9.3", "66 x 30.5 x 5")}
        for lead in leads:
            self.assertEqual((lead["device_weight_g_lead"], lead["device_dimensions_mm_lead"]), expected[lead["model"]])
            self.assertIsNone(lead["gross_weight_g_lead"])
            self.assertIsNone(lead["dimensions_mm_lead"])
            self.assertIsNone(lead["measured_packed_weight_kg"])
            self.assertIsNone(lead["verified_shipping_origin_postcode"])
            self.assertFalse(lead["flat_rate_fit_confirmed"])
            self.assertFalse(lead["usps_service_accepted"])
        policy = next(s for s in self.tables["carrier_sources"] if s["id"] == "RPI45Z-PS-USVI-SUPPORT")
        self.assertIn("USVI USPS ONLY", policy["finding"])
        for source in self.tables["carrier_sources"][:8]:
            self.assertEqual(source["date_basis"], self.evidence["date_basis"], "legacy basis not blanket-redated")
        for source in self.tables["carrier_sources"][8:]:
            self.assertEqual(source["review_date_basis"], "recorded-source-review-date")
            self.assertIn("recorded-source-review-date", source["date_basis"])
            self.assertEqual(source["review_reference_date"], "2026-11-17")

    def test_carrier_and_requirements_keep_independent_per_source_chronology(self):
        # Authored later review/receipt fixture, not an actual network timestamp.
        evidence = copy.deepcopy(self.evidence)
        rate = evidence["rate_references"][0]
        sources = {s["id"]: s for s in evidence["sources"]}
        self.assertNotEqual(rate["source_id"], rate["requirements_source_id"])
        stamp, receipt = "2026-11-18T09:00:00+01:00", "Authored synthetic control only"
        sources[rate["source_id"]].update(review_date="2026-11-18", review_date_basis="recorded-source-review-date",
                                          independent_retrieval_timestamp=stamp, retrieval_timestamp_source=receipt)
        sources[rate["requirements_source_id"]].update(review_date="2026-11-19", review_date_basis="recorded-source-review-date")
        validate_shipping(evidence, self.rows, self.ledger["reference_date"])
        tables = shipping_tables(evidence, self.rows, self.ledger["destinations"])
        result = tables["carrier_rates"][0]
        self.assertEqual((result["review_reference_date"], result["independent_retrieval_timestamp"], result["retrieval_timestamp_source"]),
                         ("2026-11-18", stamp, receipt))
        self.assertEqual(result["requirements_review_reference_date"], "2026-11-19")
        self.assertIsNone(result["requirements_independent_retrieval_timestamp"])
        self.assertIn("recorded-source-review-date", result["date_basis"])
        self.assertIn("recorded-source-review-date", result["requirements_date_basis"])
        self.assertEqual(evidence["reference_date"], "2026-11-17")
        self.assertFalse(result["is_destination_quote"])
        self.assertFalse(result["accepted_for_landed_total"])
        self.assertEqual(result["published_postage_usd"], "14.65")
        self.assertEqual(result["effective_date_stated"], "2026-10-04")

    def test_carrier_chronology_validation_rejects_untraceable_or_mislabeled_dates(self):
        cases = [{"review_date": "2026-11-18"}, {"review_date": "2026-02-30"},
                 {"review_date_basis": "publisher-date"}, {"review_date_basis": []},
                 {"retrieval_timestamp_source": "receipt without a timestamp"},
                 {"independent_retrieval_timestamp": "2026-11-17T09:00:00Z"},
                 {"independent_retrieval_timestamp": "2026-11-17T09:00:00", "retrieval_timestamp_source": "synthetic"}]
        for fields in cases:
            evidence = copy.deepcopy(self.evidence)
            evidence["sources"][0].update(fields)
            with self.subTest(fields=fields), self.assertRaisesRegex(ValueError, "carrier .*source"):
                validate_shipping(evidence, self.rows, self.ledger["reference_date"])

    def test_carrier_duplicate_leads_and_invalid_device_weights_are_rejected(self):
        evidence = copy.deepcopy(self.evidence)
        evidence["logistics_leads"].append(copy.deepcopy(evidence["logistics_leads"][0]))
        with self.assertRaisesRegex(ValueError, "duplicate logistics"):
            validate_shipping(evidence, self.rows, self.ledger["reference_date"])
        for value in (0, "NaN", "-1", True):
            evidence = copy.deepcopy(self.evidence)
            evidence["logistics_leads"][-1]["device_weight_g_lead"] = value
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "logistics weight"):
                validate_shipping(evidence, self.rows, self.ledger["reference_date"])


class OutputFreshnessTests(unittest.TestCase):
    def make_output(self, root, compression, payload=b"authored synthetic payload"):
        root.mkdir()
        with zipfile.ZipFile(root / "sample.zip", "w", compression=compression) as archive:
            archive.writestr("fixture.txt", payload)
        raw = (root / "sample.zip").read_bytes()
        manifest = {"schema": 1, "inputs": [], "scope": "synthetic control only", "files": [
            {"path": "sample.zip", "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}]}
        (root / "delivery-manifest.json").write_text(json.dumps(manifest))

    def test_archive_compression_changes_not_content_can_be_portable(self):
        with tempfile.TemporaryDirectory() as temp:
            a, b = Path(temp) / "retained", Path(temp) / "rebuilt"
            self.make_output(a, zipfile.ZIP_STORED)
            self.make_output(b, zipfile.ZIP_DEFLATED)
            self.assertNotEqual((a / "sample.zip").read_bytes(), (b / "sample.zip").read_bytes())
            self.assertEqual(archive_payloads(a / "sample.zip"), archive_payloads(b / "sample.zip"))
            self.assertEqual(check_outputs(a, b), [])

    def test_tampered_bytes_and_changed_member_content_both_fail(self):
        with tempfile.TemporaryDirectory() as temp:
            a, b, c = (Path(temp) / p for p in ("retained", "rebuilt", "changed"))
            self.make_output(a, zipfile.ZIP_STORED)
            self.make_output(b, zipfile.ZIP_DEFLATED)
            self.make_output(c, zipfile.ZIP_DEFLATED, b"changed content with a matching new manifest")
            self.assertIn("sample.zip:content", check_outputs(a, c))
            with (a / "sample.zip").open("ab") as out:
                out.write(b"changed retained bytes")
            self.assertIn("sample.zip:retained-byte-hash", check_outputs(a, b))


class RetainedDeliveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lock = json.loads((ROOT / "docs/catalogues/pi-eagle-source-lock.json").read_text())
        cls.manifest = json.loads((OUTPUT / "delivery-manifest.json").read_text())

    def test_every_output_and_input_hash_matches_retained_bytes(self):
        # Eight new sourcing/BOM/document projections are real supplemental
        # outputs, not extra native pairs, quotes or completed procurement BOMs.
        self.assertEqual(len(self.manifest["files"]), 44)
        for f in self.manifest["files"]:
            data = (OUTPUT / f["path"]).read_bytes()
            self.assertEqual((len(data), hashlib.sha256(data).hexdigest()), (f["bytes"], f["sha256"]))
        for f in self.manifest["inputs"]:
            self.assertEqual(hashlib.sha256((ROOT / f["path"]).read_bytes()).hexdigest(), f["sha256"], f["path"])

    def test_native_package_originals_match_both_hash_algorithms(self):
        with zipfile.ZipFile(OUTPUT / "blueberry-native-eagle-and-boms.zip") as archive:
            originals = [n for n in archive.namelist() if n.startswith("upstream/")]
            self.assertEqual(len(originals), 11)
            self.assertEqual(len(archive.namelist()), len(set(archive.namelist())))
            for entry in self.lock["files"]:
                verify_data(entry, archive.read("upstream/" + entry["path"]))
            self.assertIn(b"BSD", archive.read("README.md"))
            self.assertIn(b"UNTESTED", archive.read("README.md"))
            sums = archive.read("SHA256SUMS.txt").decode().splitlines()
            self.assertEqual(len(sums), len(archive.namelist()) - 1)
            for row in sums:
                digest, name = row.split("  ", 1)
                self.assertEqual(hashlib.sha256(archive.read(name)).hexdigest(), digest)

    def test_original_native_pairs_rerun_against_fixed_integration_counts(self):
        with tempfile.TemporaryDirectory() as temp, zipfile.ZipFile(OUTPUT / "blueberry-native-eagle-and-boms.zip") as archive:
            temp = Path(temp)
            for entry in self.lock["files"]:
                path = checked_path(temp, entry["path"])
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(archive.read("upstream/" + entry["path"]))
            for layer, expected in (("2", (356, 173, 4, 137, 61, 168)), ("4", (412, 202, 6, 172, 85, 202))):
                d = temp / f"Hardware/{layer}-Layer-Version"
                bom = d / ("BOM.xlsx" if layer == "2" else "Blueberry Pi BOM.csv")
                a = eagle.audit_pair(d / "Blueberry Pi.sch", d / "Blueberry Pi.brd", bom)[0]
                self.assertEqual((a["schematic_parts"], a["board_elements"], a["schematic_sheets"], a["board_signals"],
                                  a["bom_reconciliation"]["upstream_lines"], a["bom_reconciliation"]["upstream_quantity_sum"]), expected)
                self.assertEqual(eagle.structural_findings(a), {})
                self.assertEqual(a, json.loads((OUTPUT / f"blueberry-audits/{layer}-layer/source-audit.json").read_text()))
            regenerated = package_sources(ROOT, temp, temp / "package")
            self.assertEqual(regenerated["path"].read_bytes(), (OUTPUT / "blueberry-native-eagle-and-boms.zip").read_bytes())

    def test_source_path_traversal_and_tampering_are_refused(self):
        with tempfile.TemporaryDirectory() as temp:
            for name in ("../outside", "/absolute", "a\\..\\outside"):
                with self.assertRaises(ValueError):
                    checked_path(temp, name)
        entry = self.lock["files"][0]
        with self.assertRaises(ValueError):
            verify_data(entry, b"tampered source")

    def test_xlsx_is_readable_without_formulas_macros_or_external_data(self):
        # Inspect actual OOXML independently of the workbook generator.
        with zipfile.ZipFile(OUTPUT / "pi-hardware-comparison.xlsx") as archive:
            names = archive.namelist()
            self.assertFalse(any("vbaProject" in n or n.startswith("xl/externalLinks/") or "connections" in n for n in names))
            book = ET.fromstring(archive.read("xl/workbook.xml"))
            self.assertEqual(len(book.findall("{*}sheets/{*}sheet")), 32)
            for name in names:
                if name.startswith("xl/worksheets/") and name.endswith(".xml"):
                    sheet = ET.fromstring(archive.read(name))
                    self.assertEqual(sheet.findall(".//{*}f"), [])
            sheet = ET.fromstring(archive.read("xl/worksheets/sheet4.xml"))
            self.assertEqual(len(sheet.findall("{*}sheetData/{*}row")), 1425)
            text = archive.read("xl/worksheets/sheet4.xml").decode()
            self.assertIn("00850", text)
            self.assertIn("00840", text)

    def test_csvs_keep_original_row_count_and_leading_zero_zips(self):
        with (OUTPUT / "pi-hardware-comparison.csv").open(encoding="utf-8-sig") as source:
            rows = list(csv.DictReader(source))
        self.assertEqual(len(rows), 356)
        self.assertEqual([r["row_id"] for r in rows], [f"PI{i:04d}" for i in range(1, 357)])
        with (OUTPUT / "destination-condition-coverage.csv").open(encoding="utf-8-sig") as source:
            coverage = list(csv.DictReader(source))
        self.assertEqual({r["zip"] for r in coverage}, {"00850", "00840"})
        self.assertTrue(all(r["landed_total"] == "" and r["shipping"] == "" for r in coverage))

    def test_report_makes_completion_and_engineering_gaps_visible(self):
        text = (OUTPUT / "pi-hardware-research-report.md").read_text()
        self.assertIn("incomplete research, complete row accounting", text)
        self.assertIn("354 not delivered", text)
        self.assertIn("None obtained", text)
        self.assertIn("UNTESTED", text)
        self.assertIn("not 356 finished investigations", text.replace("\n", " "))
        v = json.loads((OUTPUT / "validation.json").read_text())
        self.assertFalse(v["complete_price_investigation"])
        self.assertFalse(v["complete_designs_for_all_entries"])
        self.assertFalse(v["manufacturing_approved"])


if __name__ == "__main__":
    unittest.main()
