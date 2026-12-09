#!/usr/bin/env python3
"""Build an honest, row-complete research handoff, not a completed buying guide.

Offline by default. Unknown freight/tax/duty/landed totals stay blank. The
original356-row catalogue and every original upstream CAD/BOM byte are immutable.
Only --fetch-missing permits read-only requests for pinned public GitHub blobs.
"""
import argparse
import csv
from datetime import datetime
from decimal import Decimal, InvalidOperation
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import zipfile

from audit_eagle import bounded_bytes, spreadsheet_safe
from core import BASELINE_SHA256, load_inputs, project, web_url
from package_sources import PACKAGE_NAME, package_sources, verify_data, checked_path
from shipping import INPUT as CARRIER_INPUT, load_shipping, shipping_tables
from components import (INPUT as COMPONENT_INPUT, NOTICES as COMPONENT_NOTICES,
                        load_components, component_tables, attach_component_priority, report as component_report)

ROOT = Path(__file__).resolve().parents[2]
REPORT_NAME = "pi-hardware-research-report.md"
WORKBOOK_NAME = "pi-hardware-comparison.xlsx"


def cell_text(value):
    if value is None:
        return None
    if isinstance(value, (list, dict)):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return value


def write_csv(path, rows):
    fields = list(dict.fromkeys(k for row in rows for k in row))
    with Path(path).open("w", newline="", encoding="utf-8-sig") as out:
        writer = csv.DictWriter(out, fieldnames=fields, lineterminator="\n")
        writer.writeheader()
        for row in rows:
            writer.writerow({key: spreadsheet_safe(cell_text(value)) for key, value in row.items()})


def is_money_column(name):
    return (name in {"price", "price_max", "item_price", "merchandise_subtotal", "amount", "tax", "duty", "brokerage", "insurance", "forwarding", "shipping", "landed_total", "difference_from_lowest_item_price"}
            or name.endswith(("_item_price", "_subtotal", "_usd"))
            or re.fullmatch(r"(?:shipping|tax|duty|brokerage|insurance|forwarding|landed_total)_\d{5}", name))


def workbook(tables, destination, reference_date):
    # The optional lxml accelerator changes serialized XML. Use only the locked
    # stdlib/et-xmlfile path, independent of unrelated packages on the machine.
    os.environ["OPENPYXL_LXML"] = "False"
    try:
        import openpyxl
        import et_xmlfile
        from openpyxl.xml import LXML
        from openpyxl.styles import Alignment, Font, PatternFill
        from openpyxl.worksheet.table import Table, TableStyleInfo
        from openpyxl.utils import get_column_letter
    except ImportError as error:
        raise SystemExit("Install the hash-pinned tools/pi-research/requirements.txt to build XLSX") from error
    if openpyxl.__version__ != "3.1.5" or et_xmlfile.__version__ != "2.0.0" or LXML:
        raise ValueError("workbook requires pinned openpyxl3.1.5/et-xmlfile2.0.0 without lxml; run in a clean process")
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    wb.properties.creator = "Pi hardware research"
    wb.properties.title = "Pi hardware — partial evidence comparison and open gaps"
    wb.properties.subject = "356 entries; Kingshill00850/Frederiksted00840; unknown landed charges are blank"
    wb.properties.description = "Row coverage is complete; research, shipping verification and engineering are NOT complete."
    stamp = reference_date + "T00:00:00Z"
    for i, (title, rows) in enumerate(tables, 1):
        ws = wb.create_sheet(title)
        fields = list(dict.fromkeys(k for row in rows for k in row))
        if not fields:
            fields = ["status"]
            rows = [{"status": "no accepted records"}]
        ws.append(fields)
        for row in rows:
            ws.append([None] * len(fields))
            for col, field in enumerate(fields, 1):
                value = cell_text(row.get(field))
                cell = ws.cell(ws.max_row, col)
                if isinstance(value, str) and is_money_column(field):
                    try:
                        number = Decimal(value)
                        if number.is_finite():
                            value = float(number)
                    except InvalidOperation:
                        pass
                if isinstance(value, str):
                    # Even strings beginning '=' must stay inert text in OOXML.
                    if len(value) > 32760:
                        raise ValueError("cell exceeds Excel text bound: " + title + "/" + field)
                    cell.value = value
                    cell.data_type = "s"
                    cell.number_format = "@"
                    if web_url(value) and len(value) < 2000:
                        cell.hyperlink = value
                        cell.font = Font(color="0563C1", underline="single")
                else:
                    cell.value = value
                if is_money_column(field) and isinstance(value, (int, float)) and not isinstance(value, bool):
                    cell.number_format = "0.00"
                cell.alignment = Alignment(vertical="top", wrap_text=True)
        ws.freeze_panes = "D2" if len(fields) >= 4 else "A2"
        ws.sheet_view.zoomScale = 85
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.print_title_rows = "1:1"
        for cell in ws[1]:
            cell.font = Font(color="FFFFFF", bold=True)
            cell.fill = PatternFill("solid", fgColor="173D52")
            cell.alignment = Alignment(vertical="center", wrap_text=True)
        ws.row_dimensions[1].height = 42
        for col, field in enumerate(fields, 1):
            width = (70 if field in ("details", "notes", "summary", "finding", "next_actions", "scope", "evidence_summary")
                     else 55 if field.endswith(("_url", "_urls")) or field in ("url", "configuration", "source_urls", "exclusion_reasons")
                     else 32 if field in ("family", "model", "seller", "design_status", "research_status", "native_format")
                     else 18 if is_money_column(field) else min(38, max(14, len(field) * .72)))
            ws.column_dimensions[get_column_letter(col)].width = width
        for row in range(2, ws.max_row + 1):
            ws.row_dimensions[row].height = 60 if title != "Read me" else 84
        table = Table(displayName=f"Research{i:02d}", ref=f"A1:{get_column_letter(len(fields))}{ws.max_row}")
        table.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
        ws.add_table(table)
    wb.active = 0
    wb.save(destination)
    # Canonical metadata/ZIP timestamps keep the generated workbook reproducible
    # within the pinned Python/openpyxl toolchain; this is reference metadata,
    # never asserted as an independently timestamped inventory observation.
    contents = {}
    with zipfile.ZipFile(destination) as archive:
        for name in archive.namelist():
            data = archive.read(name)
            if name == "docProps/core.xml":
                data = re.sub(rb"(<dcterms:(?:created|modified)[^>]*>)[^<]*(</dcterms:(?:created|modified)>)",
                              lambda m: m[1] + stamp.encode("ascii") + m[2], data)
            contents[name] = data
    dt = datetime.fromisoformat(reference_date)
    with zipfile.ZipFile(destination, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(contents.items()):
            info = zipfile.ZipInfo(name, (dt.year, dt.month, dt.day, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compresslevel=9)


def markdown_table(rows, fields):
    def escape(value):
        return str(value if value is not None else "unknown").replace("|", "\\|").replace("\n", " ")
    return "\n".join(["| " + " | ".join(fields) + " |", "| " + " | ".join("---" for _ in fields) + " |"]
                     + ["| " + " | ".join(escape(row.get(f)) for f in fields) + " |" for row in rows])


def secondary_coverage_text(counts):
    """Condition counts are overlapping row coverage, not a sum of units to buy."""
    text = (f"Secondary-condition merchandise candidates cover {counts['used_refurbished_rows_with_merchandise_candidates']} rows: "
            f"{counts['used_only_rows_with_merchandise_candidates']} with used offers, "
            f"{counts['open_box_rows_with_merchandise_candidates']} with open-box offers and "
            f"{counts['refurbished_rows_with_merchandise_candidates']} with refurbished offers. "
            "These condition counts may overlap on a row; do not add them as extra units. ")
    if not counts['refurbished_rows_with_merchandise_candidates']:
        text += "No eligible ready-stock refurbished offer enters a subtotal. "
    return text + "Quote-only and excluded listings remain visible in Offers without an invented buyable price."


def readme_rows(x, ledger):
    c = x["counts"]
    return [
        {"section": "START HERE — NOT COMPLETE", "details": "All 356 catalogue rows have a disposition. This is NOT356 completed price investigations, 356 EAGLE designs, or a delivered-cost comparison. Blanks mean UNKNOWN, never zero/free."},
        {"section": "Scope", "details": "One unit per named catalogue entry; new versus used/refurbished/open-box kept separate; actual seller identity, not marketplace name. Both Kingshill VI 00850 and Frederiksted VI 00840. Catalogue includes historical/DIY/modules/carriers/MCUs/aliases, not 356 Linux SBCs."},
        {"section": "Reference date and evidence", "details": ledger["observation_date_basis"]},
        {"section": "Evidence counts", "details": json.dumps(c, ensure_ascii=False)},
        {"section": "Condition candidates", "details": secondary_coverage_text(c)},
        {"section": "Comparison356", "details": "One row per original entry, unchanged order; model-level lowest reviewed REPRESENTATIVE configuration within currency. Different RAM/storage/kits must not be treated as like-for-like. Filter Offers for exact alternatives."},
        {"section": "Offers", "details": f"All {c['offer_or_lead_records']} offer-or-lead records retained, including sold/out/quote-only/configuration/currency/date conflicts and unstated conditions. Only eligible_merchandise_only=true enters item subtotals. That flag is NOT USVI deliverability."},
        {"section": "Coverage", "details": "1424 rows=356 entries×2condition groups×2ZIPs. Mixed/grouped search checks are not independent condition verification. A sold product page still counts as a page observation, NOT stock."},
        {"section": "Seller baskets", "details": "ALTERNATIVE seller-coverage baskets. One representative configuration per catalogue entry at each actual seller. Never add baskets across sellers or conditions: the same entry appears in alternatives. No consolidated shipping rates are known."},
        {"section": "Partial allocation", "details": "One chosen offer per entry per condition/currency scenario. Lowest reviewed ITEM-price heuristic, not delivered-cost or seller-count optimization. USD/EUR and new/used scenarios are alternatives, not a grand total. Most catalogue rows are missing accepted prices."},
        {"section": "Like for like", "details": "Only manually reviewed matching configuration keys within the SAME currency and condition group. No FX rates, RAM substitutions or cross-condition winner inferred."},
        {"section": "Shipping evidence", "details": "Four city/state/ZIP-only anonymous checkout attempts, six displayed service lines. Destinations were not echoed/validated; amounts are indicative only. Policy tariffs are separate from quotes. Tax/duty/brokerage/insurance/forwarding and all accepted landed totals remain unknown."},
        {"section": "Carrier references and input gaps", "details": "Separate conditional published-postage/service/tax references; USPS retail Flat Rate14.65/25.80/36.10 is not a seller/SKU or USVI address quote.712 per-entry/destination gap rows retain unverified packing/origin/weight and blank charges. No category weights,61-quotable claim,250-row replacement or universal duty/excise assumption is adopted."},
        {"section": "Design matrix", "details": f"356 explicit dispositions;{c['rows_with_design_source_disposition']} have some source-discovery/review evidence. {c['native_eagle_pairs_delivered']} original native EAGLE pairs retained in the companion ZIP;{c['remaining_native_eagle_entries']} are not delivered. Documentation, PDFs, Allegro, mechanical STEP, pinouts and module footprints are not EAGLE board designs."},
        {"section": "Blueberry limitations", "details": "Static XML/library/explicit-net/source-BOM reconciliation only. No EAGLE opened/ERC/DRC/implicit supply/value/footprint/function approval. Four-layer author says UNTESTED. Source BOM is not a fully specified/orderable manufacturing BOM."},
        {"section": "Original component leads", "details": "Historical Blueberry component/pin checks remain separate from the new component supplement; none is a fully procurable BOM. TI PW/PWR stock0 observations are not refreshed. Alternate suffixes, BSS138TA exact ordering code and ADV7611 exact suffix/HDMI eligibility remain unresolved."},
        {"section": "Backlog", "details": "All 356 entries remain open for research and engineering; per-row concrete next actions. Source discovery and honest row accounting are not completion acceptance."},
        {"section": "Spreadsheet safety", "details": "No formulas/macros/external data connections. All imported strings remain literal text; CSV formula triggers are escaped. ZIP codes remain text with leading zeros. Unknown charges are empty cells. Links open only on a reader's explicit action."},
        {"section": "No transactions", "details": "No orders, payments, accounts, full recipient address/contact details, seller messages, forwarding booking or connected-app uploads/writes. Anonymous prior country/state/city/ZIP requests only."},
        {"section": "Rebuild and validation", "details": "See tools/pi-research/README.md; generated delivery-manifest.json pins all output hashes. Python validation/unit controls are NOT native CAD/electrical or physical-device acceptance."}
    ]


def report(x, ledger, source_package, carriers=None):
    c = x["counts"]
    carrier_rows = [{"Service": r["service"], "Published retail USD": r["published_postage_usd"],
                     "Inside inches": r["inside_dimensions_inches"], "Quote?": "NO",
                     "Evidence": f"[{r['source_id']}]({r['evidence_url']})"}
                    for r in (carriers or {}).get("carrier_rates", [])]
    followups = [{"Rows": ", ".join(f["rows"]), "Source IDs": ", ".join(f["source_ids"]),
                  "Check IDs": ", ".join(f["check_ids"]), "Finding / limits": f["finding"]}
                 for f in ledger.get("bounded_followups", [])]
    coverage = [
        {"Measure": "Catalogue dispositions", "Recorded": f"{c['catalogue_entries']} entries /{c['families']} groups", "Meaning": "All original rows retained; not all individually researched"},
        {"Measure": "Price evidence", "Recorded": f"{c['source_records']} sources; {c['offer_or_lead_records']} offer-or-lead records; {c['research_checks']} checks; {c['seller_identities']} sellers", "Meaning": "Includes sold, unresolved, grouped and failed checks"},
        {"Measure": "Reviewed merchandise candidates", "Recorded": f"{c['eligible_merchandise_offer_records']} offer records; {c['new_rows_with_merchandise_candidates']} new rows; {c['used_refurbished_rows_with_merchandise_candidates']} used/open-box rows", "Meaning": "Item price/configuration/quantity-one stock stated; not delivered offers"},
        {"Measure": "Independent exact-model condition queries", "Recorded": f"{c['rows_with_independent_new_query']} new rows; {c['rows_with_independent_used_refurbished_query']} used/refurbished-group rows", "Meaning": "Combined-condition/grouped queries do not count; not exhaustive market coverage"},
        {"Measure": "Individual primary product-page observations", "Recorded": f"{c['rows_with_primary_new_product_check']} new rows; {c['rows_with_primary_used_refurbished_product_check']} used/refurbished rows", "Meaning": "May be unavailable/sold; not independent condition searches"},
        {"Measure": "Destination-condition accounting", "Recorded": str(c['destination_condition_coverage_rows']) + " rows", "Meaning": "356×2 condition groups×2 ZIPs; all accepted landed totals unknown"},
        {"Measure": "Design-source dispositions", "Recorded": f"{c['rows_with_design_source_disposition']} reviewed/discovery rows; {356-c['rows_with_design_source_disposition']} pending", "Meaning": "Many are file/index/link discovery only"},
        {"Measure": "Native EAGLE", "Recorded": f"{c['native_eagle_pairs_delivered']} pairs delivered; {c['remaining_native_eagle_entries']} not delivered", "Meaning": "Existing original Blueberry sources; no ERC/DRC or manufacturing approval"},
    ]
    basket_rows = [{"Seller": b["seller"], "Condition": ", ".join(b["actual_conditions"]), "Currency": b["currency"],
                    "Entries": b["catalogue_rows_covered"], "Item subtotal": b["merchandise_subtotal"],
                    "00850 / 00840 freight": "unknown / unknown"} for b in x["seller_baskets"]]
    totals = [{"Condition": a["condition_group"], "Currency": a["currency"], "Entries priced": a["rows_covered"],
               "Missing of 356": a["rows_missing_of_356"], "Sellers": a["seller_count"], "Item subtotal": a["merchandise_subtotal"],
               "Landed 00850 / 00840": "unknown / unknown"} for a in x["allocation_totals"]]
    like = [{"Configuration key": a["comparison_key"], "Seller": a["seller"], "Currency": a["currency"],
             "Item price": a["item_price"], "Evidence": f"[{a['offer_id']}]({next(o['evidence_url'] for o in x['offers'] if o['id']==a['offer_id'])})"} for a in x["like_for_like"]]
    quote_rows = []
    for attempt in ledger["shipping_attempts"]:
        for rate in attempt["rates"]:
            quote_rows.append({"Seller": ledger["sellers"][attempt["seller_id"]]["name"],
                               "Requested destination": attempt["requested_city"] + " VI" + attempt["requested_zip"],
                               "Item": ",".join(attempt["offer_ids"]), "Service": rate["service"],
                               "Displayed USD": rate["amount"], "Accepted quote?": "NO — indicative only"})
    audits = []
    for a in source_package["summaries"]:
        b = a["bom_reconciliation"]
        audits.append({"Design": a["design"], "Sch parts /sheets": str(a["schematic_parts"]) + " /" + str(a["schematic_sheets"]),
                       "Board elements /signals": str(a["board_elements"]) + " /" + str(a["board_signals"]),
                       "Source BOM lines /units": str(b["upstream_lines"]) + " /" + str(b["upstream_quantity_sum"]),
                       "CAD-only refs": ",".join(b["board_elements_missing_from_upstream_bom"]) or "none",
                       "Explicit-net mismatches": len(a["explicit_contact_net_mismatches"])})
    methods = [{"Method/source": m["source_id"], "Outcome": m["status"], "Evidence": ledger["sources"][m["source_id"]]["url"]}
               for m in ledger.get("method_attempts", []) if m["source_id"].startswith(("META-", "ARCHIVE-"))]
    return f"""# Pi hardware: price, USVI shipping and design-source research

**Reference/review date: {ledger['reference_date']}. Status: incomplete research, complete row accounting.**

**Current owner priority: finish chip sourcing + actual whitepapers/technical
references + BOMs for all356 entries BEFORE further schematics.** See the
[new component research report](component-research-report.md),
[all356 sourcing prerequisites](component-coverage.csv), [BOM lines](component-bom-lines.csv),
[typed technical documents](component-technical-documents.csv) and
[primary component observations](component-sourcing.csv). Labels/tables/green CI
are not procurement or engineering approval. PR274 remains held for the owner's
hardware-schematic merge condition; after sourcing/schematics preserve bounded
VLSI/VHDL → NI → MATLAB → actual bootable GEE QCOW2/ISO.

The original **356 entries / 29 groups** are all present in the comparison and
backlog. This is **not 356 finished investigations, 356 buyable computers, 356 EAGLE
designs, or a complete delivered-cost comparison**. Prices and stock statements
can change or be cached. No accepted address-validated shipping quote or landed
total has been established for either destination.

## Deliverables

- [Excel workbook]({WORKBOOK_NAME}) — filterable comparison, all offers and sources,
  destination/condition coverage, actual-seller baskets, partial allocations,
  shipping evidence, design matrix, component leads, BOMs and per-row backlog.
- [356-row comparison CSV](pi-hardware-comparison.csv).
- [1,424-row destination/condition coverage](destination-condition-coverage.csv).
- [Carrier rate references](carrier-reference-rates.csv), [bounded source notes](carrier-source-notes.csv)
  and [712 per-entry/destination shipping-input gaps](shipping-input-gaps.csv). These
  references are separate from prices, quote evidence and landed totals.
- [All offer/lead records and exclusions](offers.csv), [evidence](evidence-sources.csv)
  and [research checks](research-checks.csv).
- [Seller coverage baskets](seller-coverage-baskets.csv),
  [their exact item rows](seller-basket-items.csv),
  [partial one-per-entry allocation](partial-allocation.csv), and
  [allocation totals](partial-allocation-totals.csv).
- [356-row design matrix](design-source-matrix.csv),
  [reviewed repository file identities](design-source-files.csv),
  [component-source leads](component-source-leads.csv) and [ordered open work](research-backlog.csv).
- [Native EAGLE/BOM source package]({PACKAGE_NAME}) — BOTH Blueberry source pairs,
  original BOMs/licenses/README files and limited static audit outputs.
- [Machine-readable validation](validation.json) and [output hashes](delivery-manifest.json).

Only public hardware/source information is included. No supplied document,
recipient street address/contact details, private inventory, private account/session
identifier or authentication material is part of this handoff.

## Scope and date rules

Quantity **one per named entry**; new versus used/refurbished/open-box scenarios
remain separate. Unused surplus is recorded under its actual condition, not
silently promoted to factory new or refurbished. Actual marketplace seller
accounts are separate businesses; eBay/RobotShop are not a single shipping basket.

Destinations are **Kingshill VI 00850** and **Frederiksted VI 00840**, not a single
“Frederiksted 00850” address. Neither ZIP substitutes for an address-validated
carrier transaction.

{ledger['observation_date_basis']}

Per-source editorial labels and separately recorded review dates retain their
explicit basis. The legacy `review_reference_date` offer column is not an
independently timed stock observation. A retrieval timestamp needs its own
timezone and receipt; absent receipts remain blank, never filled from a build,
server, publication or dispatch date. No independent retrieval time is retained
for the current real source records.

Post-reference publication/update dates are preserved as source claims and
excluded where they create an explicit unresolved as-of conflict. Recording a
review or retrieval time cannot erase that conflict. No historical
inventory reconstruction is claimed. Design-source pins use reported
at/before-reference commits where needed; immutable catalogue identity-source
links can point to separately versioned documents and are not price timestamps.

## Honest coverage

{markdown_table(coverage, ['Measure','Recorded','Meaning'])}

A row marked pending means **not yet established**, not “unavailable,” “no design
exists,” or “free.” Mixed-condition OR searches and broad seller catalogues are
useful leads but do not establish independent per-row new/used/refurbished checks.
The workbook exposes both kinds rather than inflate 356 into completed research.
{secondary_coverage_text(c)}

## Bounded follow-up evidence (not completed research)

{markdown_table(followups, ['Rows','Source IDs','Check IDs','Finding / limits'])}

These use per-source reference/review labels, not independently recorded retrieval
timestamps. Partial fragments, unavailable/condition-unknown products, conflicting
condition prose and later-dated delivery metadata remain explicitly qualified.
No default mainland postage is reused for either destination. New documentation
dispositions are not full native designs, BOMs or rights/engineering approval.

### Pi4 / Pi5 / Zero follow-up: what changed

PI0009–PI0013 adds **C0326–C0373 /48 price-ledger sources**, including20
separate condition queries. Repeated queries are not extra models or primary
verifications. **O0315–O0328** retain14 distinct offer/lead observations;
O0079/O0068/O0087/O0085/O0076/O0167 are same-seller-item refreshes with their
previous observations retained, **not extra units**.

- Sickle and Scythe's seller-tested **USED Pi4B/2GB USD40 /stock1** (O0315) and
  **8GB USD62.99 /stock3** (O0317) include an HDMI adapter. Published Store API
  SKU/price/minimum1 corroborates the pages, not actual RAM/authenticity or USVI
  delivery. The **4GB USD47** title conflicts with2GB specifications and remains
  excluded. Tested/cleaned used is not independently refurbished.
- frost*byte's **USED ZeroWv1.1 USD24.99 /last1** (O0321) is a bare-board
  merchandise candidate. The older seller description's2available is not the
  current pane count. Country-of-origin and dispatch-location text are unverified.
- Primary stsumo ZeroV1.3 **USD29.95 /2available**, not the search26.95/4available,
  has a **December7 update after the trusted November17 session date** and is
  excluded (O0318). Adafruit6007 **USD90 /in-stock/max2** has a future November25
  banner: current O0167 eligibility is withdrawn, not silently dated December.
  Its prior observation stays in history. No independent retrieval time exists.
- Codebun's **USD59 used ZeroV1.3** discloses a missing camera-connector clasp;
  it is not an intact/full-function candidate. Thanves' **USD190 open-box Pi5/8GB
  kit** is not a bare board and explicit ready stock remains unverified. Baily's
  **USD47.45 starter bundle is open-box, not refurbished**; photo-only contents
  remain unresolved. Sold listings, an INR/RFQ refurbished lead, an unselected
  EUR refurbished range and Rokland's unpriced open-box option stay excluded.
- PiShop Zero/W/2W and Pi5/2GB show back-in-stock notifications. Pi4/4GB
  SC0194-versus-SC0193 and Zero2W SC1176-versus-SC1146 labels remain unresolved.
  No refreshed price is counted twice at the same seller/configuration.

New source reviews explicitly use **2026-11-17 /recorded-source-review-date**;
old labels and explicit future/cached-metadata conflicts are preserved. A
prospective delivery estimate alone is not a publication/update conflict. These
changes add three used item offers and withdraw one earlier item offer; they
add **zero destination freight/landed quotes, orderable BOMs or native designs**.

## What enters a merchandise subtotal

An offer must have an explicitly reviewed primary page, exact named model,
identified configuration, fixed positive item price in a confirmed ISO currency,
quantity-one availability and a stated ready-stock status. Sold/out-of-stock,
quote-only, delayed/preorder, bulk-only, range/from prices, currency ambiguities,
wrong-model substitutes, redirected items and unresolved date/configuration
conflicts remain in `Offers` with exclusions; they do not enter subtotals.

This is **merchandise-only eligibility**, NOT a claim that the vendor will deliver
to either USVI address. A representative model-level floor can use different RAM,
storage or kit configurations at different sellers; compare exact rows in
`Offers`, not just the wide model-level floor.

### Like-for-like item-price observations

{markdown_table(like, ['Configuration key','Seller','Currency','Item price','Evidence'])}

These limited same-currency/configuration observations do not establish a landed
winner, exact PCB subrevision match or global cheapest price. Other Pi 5 RAM
options remain separate offer records, not extra catalogue entries to buy.

### Actual-seller coverage baskets — alternatives, NOT additive

{markdown_table(basket_rows, ['Seller','Condition','Currency','Entries','Item subtotal','00850 / 00840 freight'])}

Each basket uses one representative configuration per named entry at that seller.
**Do not sum this table:** sellers cover overlapping catalogue rows, currencies
and conditions. Source stock is not reserved, simultaneous basket availability is
not verified, and consolidated postage is unknown. Retail shipping promotions
and generic “US free shipping” thresholds are not automatically USVI eligible.

### Partial one-per-entry allocation

{markdown_table(totals, ['Condition','Currency','Entries priced','Missing of 356','Sellers','Item subtotal','Landed 00850 / 00840'])}

Within a condition/currency scenario each entry is chosen once by minimum reviewed
**item price**, not a delivered-cost or seller-count optimizer. EUR/USD scenarios
are alternatives; the EUR AiPi row overlaps the USD scenario. New and secondary-
condition totals are not additive. These are **not complete 356-item baskets**.
No FX rate, tax-zero assumption, shipping allocation or customs rate is invented.

Included modules must not be charged again as incremental kit contents: PicoCalc
includes Pico H, TechNexion PICO kits contain a SoM and carrier, and Clockwork core
options differ. Such delayed/unresolved kits are not promoted into these ready-
stock baskets. A bare carrier price is not the price of a complete CPU system.

## Shipping: policy, indicative display, validated quote

1. **Published policy/tariff:** establishes only the stated rule and geography.
2. **ZIP-only indicative display:** a service/price response without a complete
   validated delivery address or reliable destination echo.
3. **Address-validated quote:** an exact seller/SKU/quantity/basket/destination
   transaction with all applicable charges and quote timing. **None obtained.**

{markdown_table(quote_rows, ['Seller','Requested destination','Item','Service','Displayed USD','Accepted quote?'])}

For ameriDroid, the recorded single-item ROCK 4D 6 GB basket is USD 138.95; Ground
USD 15.59 would arithmetically display USD 154.54 before other unknown charges.
For Arace, ROCK 5C 2 GB is USD 69 and the displayed USD 20 service label says
“goods<$60 /tax incl.”, conflicting with the basket value and general DDU policy.
Neither display is accepted as destination-validated freight or a landed total.
Matching displayed prices for two ZIP requests **do not prove lane equivalence**.

PiShop/Adafruit published policies explicitly mention USVI with service conditions;
OpenELAB publishes a USVI EUR 6.95 tariff at orders ≤ EUR 60 / free above EUR 60. These
are policy evidence, not an accepted quote for these exact baskets. VAT/export
handling, packed weight/dimensions, lithium restrictions, signature requirements,
shipping origin, carrier handoff and returns still matter. Marketplace non-USVI
postage displays are not reused as USVI freight. See `Seller policies` and linked
source records for limits; a generic US threshold is not a territory promise.

### Published carrier references — not basket quotes or a packing model

{markdown_table(carrier_rows, ['Service','Published retail USD','Inside inches','Quote?','Evidence'])}

The USPS Notice123 domestic Retail table, effective2026-10-04, corroborates the
Small/Medium/Large Flat Rate postage values **USD14.65 /25.80 /36.10**. This does
**not** establish that any catalogue SKU plus protective packing fits, that a
seller offers that service, or that a full address is accepted. These values
never populate per-offer/destination freight or landed totals. Actual packaging
must close within its normal folds and comply with weight/content rules. No
“61 quotable rows,”250-row replacement catalogue or lowest-postage winner follows.

USPS Ground Advantage geography/pricing, the UPS2026 USVI guide opening and
FedEx2026 USVI service sections were reviewed within the scopes in `Carrier sources`.
They establish general service/input requirements, not exact seller/postcode
acceptance, an all-in rate or delivery dates. UPS billable-weight and multibox
rules require actual shipments, not assumed seller consolidation. Future-effective
2027 rates and dynamic later-dated banners are not retroactive rate evidence.

`Shipping input gaps` retains356 entries × both destinations = **712 rows**.
All measured outer-package weights/dimensions, verified warehouse/origin,
package counts, packing fit and address-validated quotes remain unestablished.
Seeed SKU102110207 lists a **65g /120×75×20mm** gross-logistics lead for Pi3A+,
but scope, padding and actual shipping carton are unverified; it remains a lead,
not a measured shipment or a new ready-stock offer. PiShop's original Zero
**9g /65×30×5mm** and ZeroW **9.3g /66×30.5×5mm** are explicitly DEVICE-only
leads, not padded packages or Flat Rate assignments. The later per-source policy
review explicitly lists **USVI USPS only** for PiShop. Sickle's generic eligible-US
free-standard policy does not establish USVI eligibility. Neither a policy/contact
address nor seller item-location text proves dispatch origin. Source-specific
review dates/bases and any retrieval receipt are separate from the carrier
ledger's original reference label; no source was blanket-redated. No
category-weight/value averages were imported.

The historical2022 BIR booklet describes business-use excise on invoice plus5%
markup with category rates and exemptions (including an other-items4% catch-all).
It does **not** support a universal2.5% rate or applying4% to every row. Historical,
unofficial duty-credit text likewise does not establish an extra6% on every
shipment. Current purpose/category/origin/credit/exemption determinations remain
with BIR/CBP and the tax adviser; no per-SKU rate or tax amount is adopted.

All accepted **freight, tax, duty, brokerage, insurance, forwarding and landed
fields stay blank/unknown** unless established for the transaction. No order,
payment, account, full street address/contact submission, seller message,
forwarding booking or connected-app upload/write was made.

## Design-source matrix and EAGLE work

Every row has an explicit design disposition. There are **{c['rows_with_design_source_disposition']} reviewed/discovery
dispositions**, not completed electronic designs; the other {356-c['rows_with_design_source_disposition']} still require
individual source discovery. Exact revision/native format, complete schematic,
BOM, rights, library identities and orderable parts must be established before
any reconstruction or conversion. A filename alone is not design validation.

### Native EAGLE delivered: two original Blueberry pairs

Source: [petit-miner/Blueberry-PI pinned commit](https://github.com/petit-miner/Blueberry-PI/tree/8e5f529aa944d0ec7fb9a602106b28ec3f422d60).
**{source_package['original_files']} original files / {source_package['original_bytes']:,} bytes**
are preserved unchanged inside the source ZIP. Source-lock lengths, Git blob SHA1
and SHA256 were verified. Commit and root tree are separately identified.

{markdown_table(audits, ['Design','Sch parts /sheets','Board elements /signals','Source BOM lines /units','CAD-only refs','Explicit-net mismatches'])}

Both pairs have zero detected XML/library/reference identity errors, missing
packaged parts and explicit pin-to-pad/contact-net mismatches in this auditor.
Two-layer source BOM has 0 explicit-MPN lines; four-layer has 2. Two-layer H1–H4 and
LOGO2 are disclosed CAD-only elements, not silently added to a purchasing list.

**This is NOT an EAGLE application-open, ERC/DRC, implicit-supply analysis,
component-value/assembly reconciliation, footprint geometry, layout/power review,
simulation or manufacturing acceptance. Four-layer author says UNTESTED.** No
new full hardware design has been invented to fill a source gap. Original sources
were retrieved and audited, not claimed as newly engineered work.

Retain root BSD-3-Clause and embedded library-specific notices, including
SparkFun/GeekAmmo CC BY-SA descriptions. Root licensing is not a blanket
relicense of every embedded library. No imported ULP, firmware or executable ran.

### Important non-EAGLE and partial-source findings

- Original Raspberry Pi A/B now have pinned official model-identity documentation
  and a separately pinned 2021 schematics-index/notice review. The original models
  are distinct from A+/B+; no complete original native circuit/BOM was acquired.
  Linked reduced PDF references for other models are not substitutes. Documentation
  CC BY-SA wording/link scope does not establish external circuit rights. For
  that historical original-A/B tranche, Archive.org was not queried; its pending
  fallback record is preserved rather than rewritten as a completed search.
- The distinct Pi4/Pi5/Zero tranche really performed **GitHub then Archive.org**:
  three bounded official-org code queries (one phrase/extension each) returned0
  with incomplete_results=false. Archive's broad query returned15items; exact
  title queries returned Pi4=1 reducedPDF, Pi5=0, Zero=1 mechanical case. These
  are scoped searches, not global absence or a complete all-revision native audit.
  The Pi4 archive item's15-file metadata lists a reducedPDF, not nativeCAD/BOM;
  uploader public-domain/viruscheck labels do not authenticate rights or safety.
- Pi4, ZeroW and Zero2W official documents are **reduced schematics**, not full
  native circuits. In pinned Zero documentation the labels are swapped:
  **RP-008365-DS is mechanical rev1.2**, while **RP-008366-DS is the Zero rev1.3
  reduced schematic (2016-11-16)**. Content, not a link label or an extracted
  .opj title, determines format. Pi5 model/port/mechanical documentation likewise
  does not establish native production CAD or an orderable BOM. Verified
  documentation licence text says Attribution4.0 but links/contains BY-SA4.0;
  that mismatch and circuit/patent/trademark/embedded-library rights remain open.
- Original Raspberry Pi Pico/H and W/WH official design links identify **Cadence
  Allegro**, not EAGLE; permission text is recorded. Pico 2 license text is not proof
  of a downloaded PCB source. Pico symbols/minimal reference designs are not the
  finished production board.
- BPI-Pico-RP2040 V0.2 and BPI-PicoW-S3 V0.4 repositories expose schematic PDFs; their
  file hashes are pinned, not converted or fully BOM-audited designs.
- WalnutPi 2B filename says **reduced** schematic; CM2 available PDF is an **IO carrier**,
  not the full compute module. Clockwork PDF sets likewise separate mainboard,
  core, adapter, keypad and battery assemblies.
- ROCK 4D V1.11 official PDF was partially inspected, not fully net-reviewed;
  legacy `radxa/oshw` rock_pro/rock2 files are different products, not ROCK 3/4/5.
- AiPi manufacturer lists separate S1/S2 schematic, PCB ZIP and BOM links; files,
  format and per-file rights remain unverified. Luckfox's shared Pi schematic
  still needs A/AW/B/BW and core/population matching.
- Atomic Pi publishes processor-I/O and breakout resources. A breakout BOM/Gerber
  is not the full Atom processor board. TechNexion's carrier files are not the
  proprietary SoM internals.
- Blackberry handheld maker BOMs/assembly instructions and mechanical STEP files
  are not full electronic EAGLE designs. Zhou Xu's Pi Zero W build and Taylor Hay's
  Pi 4/8 GB build are different assemblies, not an official BlackBerry SBC family.
- ArchiveOrangePi5Plus metadata identifies a candidate PDF; file retrieval,
  authenticity, rights and complete contents are unverified. A mirror or failed
  fetch is not authoritative absence evidence.

### Component sourcing is NOT a completed costed BOM

Four early checks are in `Component leads`:

- SN74ALVC244PW exact DigiKey page: advertised quantity-one USD 1.19, **stock 0**;
  no three-unit purchasable cost is accepted for U2–U4.
- PWR cut-tape candidate: USD 0.82, **stock 0**; different ordering suffix/packaging
  is not an approved substitute. Reel MOQ 2000 is not a one-board requirement.
- Diodes BSS138 family is identified, but upstream **BSS138TA** exact ordering code
  remains unresolved. PCN2561 affects specified -79 variants, not proof TA is EOL.
- ADV7611 family/order suffix and HDMI-adopter procurement eligibility are
  unresolved; no bypass or generic substituted part is approved.

Passives need package/rating/tolerance, connectors need exact order codes, modules
need internal versus assembly scope, and DNP/holes/logos must be classified. No
complete orderable-BOM total, assembly quote or fabrication release is provided.

## Requested search methods and retrieval limits

{markdown_table(methods, ['Method/source','Outcome','Evidence'])}

The SearX directory is not a hardware search result. Empty/irrelevant/failed
transport is not a “no hardware/design exists” finding. Dogpile's unavailable
response was recorded rather than fabricated results. GitHub repository trees
are source-file discovery; Archive metadata is a later fallback, not a license.

## Ordered remainder and acceptance

The [356-row backlog](research-backlog.csv) preserves every make/model. **First**
resolve the [all356 chip/document/BOM prerequisites](component-coverage.csv).
Family labels, mirrored/source BOM transcriptions and stock leads remain partial.
No remaining schematic work starts, and no PR merge is authorized, by this build.
The following older price/shipping/design tasks remain open under that priority:

1. Run actual separate exact-model new and used/refurbished research, resolve
   identity/PCB revision and preserve query/failure evidence without grouped
   searches masquerading as independent verification.
2. Read exact seller/configuration pages; establish condition, item price,
   currency, ready stock, MOQ, kit contents and returns. Reject wrong-model,
   accessory, “from”, sold and unavailable offers from priced baskets.
3. Consolidate actual-seller baskets and validate BOTH destination lanes for the
   exact contents. Preserve taxes/customs/brokerage/insurance/forwarding unknowns;
   a reader can seek address-validated quotes without disclosing details here.
4. Establish authoritative complete design/BOM/native CAD and rights. If missing,
   keep a source gap; do not fabricate proprietary circuits or rename PDFs.
5. Pin original bytes, map every library/pin/package and assembly option, identify
   orderable MPNs, review conversion losses and run real CAD ERC/DRC. Independent
   engineering, licensing, functional and manufacturing approval remain required.

Repository app-restoration work is a **separate backlog**. This hardware tranche
does not mark `dependency-bound-utilities-portals`, native/device, rights,
security, remote-publication,76-page/OCR or printing gates complete. Historical
merge/CI receipts do not certify this uncommitted research change.

Rebuild/check commands and exact validation scope: [tools README](../../../tools/pi-research/README.md).
The baseline catalogue SHA256 remains `{BASELINE_SHA256}`.
"""


def extra_tables(x, ledger, design, source_package):
    evidence = [dict(source_id=sid, **source) for sid, source in ledger["sources"].items()]
    checks = []
    for c in ledger["checks"]:
        checks.append(dict(c, evidence_url=ledger["sources"][c["source_id"]]["url"]))
    policies = [dict(seller_id=sid, **s, policy_url=ledger["sources"][s["policy_source_id"]]["url"] if s.get("policy_source_id") else None)
                for sid, s in ledger["sellers"].items()]
    shipping = []
    for a in ledger["shipping_attempts"]:
        for rate in a["rates"]:
            shipping.append(dict(attempt_id=a["id"], seller_id=a["seller_id"], seller=ledger["sellers"][a["seller_id"]]["name"],
                                 requested_city=a["requested_city"], requested_state=a["requested_state"], zip=a["requested_zip"],
                                 offer_ids=a["offer_ids"], quantities=a["quantities"], status=a["status"],
                                 destination_values_echoed=a["destination_values_echoed"], **rate,
                                 source_id=a["source_id"], evidence_url=ledger["sources"][a["source_id"]]["url"],
                                 evidence_summary=ledger["sources"][a["source_id"]]["summary"],
                                 tax=None, duty=None, brokerage=None, insurance=None, forwarding=None, landed_total=None))
    files = []
    for repo, r in design["repositories"].items():
        for f in r["files"]:
            files.append(dict(repository=repo, commit=r["commit"], tree_sha=r["tree_sha"], commit_date=r["commit_date"],
                              repository_license_metadata=r["repository_license_metadata"], pin_selection=r["pin_selection"],
                              content_status="original-bytes-retained-in-native-package" if repo == "petit-miner/Blueberry-PI" else "file-identity-indexed-content-not-necessarily-read",
                              **f))
    external = [dict(source_id=sid, **s) for sid, s in design["external_sources"].items()]
    audit = []
    for a in source_package["summaries"]:
        audit.append({**{k: v for k, v in a.items() if k not in ("bom_reconciliation", "notes")},
                      **{"bom_"+k: v for k, v in a["bom_reconciliation"].items()}, "notes": a["notes"]})
    method = [dict(**m, url=ledger["sources"][m["source_id"]]["url"], summary=ledger["sources"][m["source_id"]]["summary"])
              for m in ledger.get("method_attempts", [])]
    return {"evidence": evidence, "checks": checks, "policies": policies, "shipping": shipping, "files": files,
            "external": external, "audit": audit, "methods": method}


def verify_projection(rows, x):
    expected = [f"PI{i:04d}" for i in range(1, 357)]
    for key in ("comparison", "designs", "backlog"):
        if [r["row_id"] for r in x[key]] != expected:
            raise ValueError("row omission/reordering in " + key)
    cover = {(r["row_id"], r["condition_group"], r["zip"]) for r in x["coverage"]}
    if len(cover) != 1424 or len(x["coverage"]) != 1424:
        raise ValueError("missing/duplicate destination-condition row")
    seen = set()
    for a in x["allocation"]:
        key = a["row_id"], a["condition_group"], a["currency"]
        if key in seen:
            raise ValueError("duplicate entry in a one-per-entry scenario")
        seen.add(key)
    for o in x["offers"]:
        for zip_code in ("00850", "00840"):
            for field in ("shipping", "tax", "duty", "brokerage", "insurance", "forwarding", "landed_total"):
                if o[field + "_" + zip_code] is not None:
                    raise ValueError("unknown charge invented")


def build(root, out, source_root, fetch_missing=False):
    rows, ledger, design = load_inputs(root)
    carrier_evidence = load_shipping(root, rows, ledger["reference_date"])
    carriers = shipping_tables(carrier_evidence, rows, ledger["destinations"])
    component_evidence = load_components(root, rows)
    out.mkdir(parents=True, exist_ok=True)
    source_package = package_sources(root, source_root, out, fetch_missing)
    x = project(rows, ledger, design)
    components = component_tables(component_evidence, rows, x["designs"])
    attach_component_priority(x, components)
    verify_projection(rows, x)
    extra = extra_tables(x, ledger, design, source_package)
    tables = [
        ("Read me", readme_rows(x, ledger)),
        ("Comparison356", x["comparison"]), ("Offers", x["offers"]), ("Coverage1424", x["coverage"]),
        ("Seller baskets", x["seller_baskets"]), ("Basket items", x["seller_basket_items"]),
        ("Partial allocation", x["allocation"]), ("Allocation totals", x["allocation_totals"]),
        ("Like for like", x["like_for_like"]), ("Shipping indicative", extra["shipping"]),
        ("Seller policies", extra["policies"]), ("Evidence", extra["evidence"]), ("Research checks", extra["checks"]),
        ("Method attempts", extra["methods"]), ("Design matrix356", x["designs"]), ("Design files", extra["files"]),
        ("Design external sources", extra["external"]), ("Component leads", design["component_reviews"]),
        ("Blueberry static audits", extra["audit"]), ("Blueberry CAD elements", source_package["cad_rows"]),
        ("Blueberry upstream BOM", source_package["upstream_rows"]), ("Backlog356", x["backlog"]),
        ("Carrier sources", carriers["carrier_sources"]), ("Carrier references", carriers["carrier_rates"]),
        ("Shipping input gaps", carriers["shipping_gaps"])]
    outputs = {
        "pi-hardware-comparison.csv": x["comparison"], "offers.csv": x["offers"],
        "destination-condition-coverage.csv": x["coverage"], "seller-coverage-baskets.csv": x["seller_baskets"],
        "seller-basket-items.csv": x["seller_basket_items"], "partial-allocation.csv": x["allocation"],
        "partial-allocation-totals.csv": x["allocation_totals"], "like-for-like.csv": x["like_for_like"],
        "shipping-indicative.csv": extra["shipping"], "seller-policies.csv": extra["policies"],
        "evidence-sources.csv": extra["evidence"], "research-checks.csv": extra["checks"], "method-attempts.csv": extra["methods"],
        "design-source-matrix.csv": x["designs"], "design-source-files.csv": extra["files"],
        "design-external-sources.csv": extra["external"], "component-source-leads.csv": design["component_reviews"],
        "blueberry-static-audits.csv": extra["audit"], "blueberry-cad-elements.csv": source_package["cad_rows"],
        "blueberry-upstream-boms.csv": source_package["upstream_rows"], "research-backlog.csv": x["backlog"],
        "carrier-source-notes.csv": carriers["carrier_sources"], "carrier-reference-rates.csv": carriers["carrier_rates"],
        "shipping-input-gaps.csv": carriers["shipping_gaps"]}
    component_exports = [
        ("component-coverage.csv", "Component coverage356", "coverage"),
        ("component-group-coverage.csv", "Component groups29", "groups"),
        ("component-bom-documents.csv", "New BOM documents", "bom_documents"),
        ("component-bom-lines.csv", "New BOM scalar lines", "bom_lines"),
        ("component-technical-documents.csv", "Typed technical documents", "papers"),
        ("component-sourcing.csv", "New chip sourcing leads", "sourcing"),
        ("component-document-sources.csv", "Component document sources", "sources")]
    for filename, title, key in component_exports:
        outputs[filename] = components[key]
        tables.append((title, components[key]))
    tables[0][1].extend([
        {"section": "CURRENT OWNER PRIORITY", "details": "Finish chip sourcing, actual whitepapers/technical documents and BOMs for ALL356 entries BEFORE further schematics; then bounded VLSI/VHDL, NI, MATLAB and real bootable GEE QCOW2/ISO. PR274 held for the owner schematic merge condition. All356 entries remain open."},
        {"section": "New component evidence", "details": json.dumps(components["counts"], ensure_ascii=False)},
        {"section": "Component document/BOM limits", "details": "Cited platform labels are not exact ordercodes/full chip BOMs. Datasheets, briefs, modules/IP and actual whitepapers are separate. Blocked PDF extraction and unmatched TINY200 table stay unresolved. Full source rights, per-reference MPN/package/ratings/DNP, lifecycle/stock/MOQ/carrier and both USVI lanes remain prerequisites."},
        {"section": "BOM source notices", "details": "CERN-OHL-S-2.0 project notices and pinned source URLs are retained beside canonical component evidence. Root project licences do not relicense mirrored chip PDFs; restricted originals/extractions are not publicly bundled. No formula/macro/embedded action is executed."}])
    for name, records in outputs.items():
        write_csv(out / name, records)
    workbook(tables, out / WORKBOOK_NAME, ledger["reference_date"])
    (out / REPORT_NAME).write_text(report(x, ledger, source_package, carriers), encoding="utf-8")
    (out / "component-research-report.md").write_text(component_report(components, component_evidence), encoding="utf-8")
    validation = {"schema": 1, "reference_date": ledger["reference_date"], "status": "offline-data-invariants-passed-NOT-completion-or-engineering-acceptance",
                  "counts": x["counts"], "checks": ["catalogue-SHA256-and356-unique-entries29-groups", "no-orphan-offers-checks-sources-or-design-records",
                  "explicit-condition-search-accounting", "independent-356-row-comparison-design-backlog-order", "all1424-destination-condition-combinations",
                  "one-entry-per-condition-currency-allocation", "no-unknown-charge-promoted-to-zero", "explicit-primary-merchandise-gates",
                  "original-native-source-size-SHA256-Git-blob-verification", "two-limited-native-EAGLE-static-audits",
                  "all356-component-prerequisites-and29groups", "source-pin-and-document-type-scope-integrity",
                  "lossless-scalar-BOM-rows-with-unfixed-conflicts", "no-bulk-or-reference-cost-promoted-to-quantity-one",
                  "no-platform-table-or-link-promoted-to-completed-sourcing-or-schematics"],
                  "native_eagle_application_opened": False, "erc_run": False, "drc_run": False,
                  "manufacturing_approved": False, "complete_price_investigation": False,
                  "complete_designs_for_all_entries": False, "workbook_sheets": len(tables),
                  "native_source_members_sha256": source_package["content_sha256"],
                  "carrier_reference_sources": len(carriers["carrier_sources"]),
                  "conditional_carrier_references": len(carriers["carrier_rates"]),
                  "shipping_input_gap_rows": len(carriers["shipping_gaps"]),
                  "measured_outer_shipping_packages": 0, "carrier_references_are_destination_quotes": False,
                  "component_research": components["counts"],
                  "component_sourcing_complete_for_all_entries": False,
                  "complete_procurement_boms_for_all_entries": False,
                  "sourcing_before_schematics_gate_met": False}
    (out / "validation.json").write_text(json.dumps(validation, ensure_ascii=False, indent=2) + "\n")
    files = list(outputs) + [WORKBOOK_NAME, REPORT_NAME, "component-research-report.md", PACKAGE_NAME, "validation.json"]
    files += [f"blueberry-audits/{layer}-layer/{filename}" for layer in ("2", "4")
              for filename in ("source-audit.json", "cad-elements-bom.csv", "upstream-bom-transcribed.csv", "embedded-library-notices.json")]
    inputs = ["docs/catalogues/pi-hardware-catalogue.csv", "docs/catalogues/pi-price-evidence.json",
              "docs/catalogues/pi-design-evidence.json", "docs/catalogues/pi-eagle-source-lock.json", CARRIER_INPUT,
              COMPONENT_INPUT, *COMPONENT_NOTICES]
    tools = ["tools/pi-research/core.py", "tools/pi-research/build.py", "tools/pi-research/audit_eagle.py",
             "tools/pi-research/package_sources.py", "tools/pi-research/shipping.py", "tools/pi-research/requirements.txt",
             "tools/pi-research/components.py", "tools/pi-research/component_sources.py",
             "tools/pi-research/component_documents.py", "tools/pi-research/requirements-documents.txt",
             "tests/test_pi_research.py", "tests/test_pi_components.py", "tests/pi-research-policy.test.mjs",
             ".github/workflows/pi-hardware-research.yml"]
    manifest = {"schema": 1, "reference_date": ledger["reference_date"], "scope": "Public hardware research outputs only; hashes are integrity identities, not independent timestamps, sourcing or engineering approval.",
                "inputs": [{"path": p, "sha256": hashlib.sha256((root / p).read_bytes()).hexdigest()} for p in inputs + tools],
                "files": [{"path": p, "bytes": (out / p).stat().st_size, "sha256": hashlib.sha256((out / p).read_bytes()).hexdigest()} for p in sorted(files)]}
    (out / "delivery-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    return validation


def materialize_retained_sources(root, out, temp_root):
    lock = json.loads((root / "docs/catalogues/pi-eagle-source-lock.json").read_text())
    if (out / PACKAGE_NAME).stat().st_size > 64 * 1024 * 1024:
        raise ValueError("retained source package exceeds compressed bound")
    with zipfile.ZipFile(out / PACKAGE_NAME) as archive:
        infos = archive.infolist()
        if len(infos) > 256 or sum(i.file_size for i in infos) > 64 * 1024 * 1024:
            raise ValueError("retained source package exceeds member/expansion bounds")
        if len(infos) != len({i.filename for i in infos}):
            raise ValueError("duplicate retained package members")
        for entry in lock["files"]:
            info = archive.getinfo("upstream/" + entry["path"])
            if info.file_size != entry["bytes"]:
                raise ValueError("retained source length mismatch")
            data = archive.read(info)
            verify_data(entry, data)
            path = checked_path(temp_root, entry["path"])
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    return temp_root


def archive_payloads(path):
    """Compare actual member bytes, not platform-dependent DEFLATE streams."""
    with zipfile.ZipFile(path) as archive:
        infos = archive.infolist()
        if len(infos) > 256 or sum(i.file_size for i in infos) > 64 * 1024 * 1024:
            raise ValueError("generated archive exceeds member/expansion bounds")
        if len(infos) != len({i.filename for i in infos}) or any(i.flag_bits & 1 for i in infos):
            raise ValueError("duplicate/encrypted generated archive members")
        return {i.filename: archive.read(i) for i in infos}


def check_outputs(out, regenerated):
    expected = json.loads((regenerated / "delivery-manifest.json").read_text())
    retained = json.loads((out / "delivery-manifest.json").read_text())
    mismatches = []
    if {k: v for k, v in expected.items() if k != "files"} != {k: v for k, v in retained.items() if k != "files"}:
        mismatches.append("manifest-inputs-or-scope")
    retained_files = {r["path"]: r for r in retained["files"]}
    if len(retained_files) != len(retained["files"]) or set(retained_files) != {r["path"] for r in expected["files"]}:
        raise ValueError("retained manifest has missing/duplicate/extra output paths")
    for entry in expected["files"]:
        p = entry["path"]
        existing = checked_path(out, p)
        if not existing.exists():
            mismatches.append(p)
            continue
        raw = bounded_bytes(existing, 64 * 1024 * 1024)
        previous = retained_files[p]
        # Every retained download remains pinned to its EXACT delivered bytes,
        # including compressed archives. A semantic comparison across rebuilds
        # must never hide tampering with a retained file or its byte-hash record.
        if len(raw) != previous["bytes"] or hashlib.sha256(raw).hexdigest() != previous["sha256"]:
            mismatches.append(p + ":retained-byte-hash")
            continue
        if p.endswith((".zip", ".xlsx")):
            same = archive_payloads(existing) == archive_payloads(regenerated / p)
        else:
            same = raw == (regenerated / p).read_bytes()
        if not same:
            mismatches.append(p + ":content")
    return mismatches


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--source-dir", type=Path)
    parser.add_argument("--fetch-missing", action="store_true")
    parser.add_argument("--check", action="store_true", help="rebuild offline and compare every manifest-listed output")
    args = parser.parse_args()
    root = args.root.resolve()
    out = args.out or root / "docs/catalogues/pi-research"
    source = args.source_dir or root / ".cache/pi-hardware-sources/blueberry"
    (root / ".cache").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="pi-research-", dir=root / ".cache") as temp:
        temp = Path(temp)
        if not source.exists() and (out / PACKAGE_NAME).exists() and not args.fetch_missing:
            source = materialize_retained_sources(root, out, temp / "sources")
        destination = temp / "rebuild" if args.check else out
        result = build(root, destination, source, args.fetch_missing)
        if args.check:
            mismatches = check_outputs(out, destination)
            if mismatches:
                raise SystemExit("Stale/modified output(s): " + ", ".join(mismatches))
            manifest = json.loads((destination / "delivery-manifest.json").read_text())
            print(f"All {len(manifest['files'])} output contents, retained byte hashes and manifest inputs match the offline rebuild.")
        print(json.dumps(result["counts"], indent=2))


if __name__ == "__main__":
    main()
