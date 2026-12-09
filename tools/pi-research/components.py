"""Offline component/document/BOM evidence projection, never procurement approval.

Input: deliberately reviewed public evidence and scalar-cell BOM transcriptions.
No acquisition, PDF parser, spreadsheet formula engine, CAD or host clock here.
The ordered356 coverage rows account for gaps; they do not close those gaps.
"""
from collections import Counter, defaultdict
from decimal import Decimal
import hashlib
import json
import math
from pathlib import Path, PurePosixPath
import re

from core import BASELINE_SHA256, iso_date, source_chronology_errors, web_url, zoned_timestamp
from component_sources import PIN_METHOD, validate_entries

INPUT = "docs/catalogues/pi-component-evidence.json"
KINDS = {"board-documentation", "license-notice", "component-bom", "datasheet",
         "module-datasheet", "connector-datasheet", "processor-datasheet", "product-brief",
         "white-paper", "hardware-resource-index", "bom-access-discussion", "distributor-product-page"}
ID = re.compile(r"[A-Z0-9][A-Z0-9-]{1,95}\Z")
SHA1 = re.compile(r"[0-9a-f]{40}\Z")
SHA256 = re.compile(r"[0-9a-f]{64}\Z")
NOTICE_SOURCE_IDS = {
    "docs/catalogues/pi-component-notices/chameleon-CERN-OHL-S-2.0.txt": "YUZUKI-CHAMELEON-LICENSE",
    "docs/catalogues/pi-component-notices/lizard-mirror-CERN-OHL-S-2.0.txt": "YUZUKI-LIZARD-LICENSE-MIRROR",
    "docs/catalogues/pi-component-notices/tiny200-source-MIT-LICENSE.txt": "TINY200-LICENSE"}
NOTICES = list(NOTICE_SOURCE_IDS)


def unique(rows, label):
    ids = [r.get("id") for r in rows]
    if (any(not isinstance(i, str) or not ID.fullmatch(i) for i in ids)
            or len(ids) != len(set(ids))):
        raise ValueError("missing/unsafe/duplicate " + label + " ID")
    return {r["id"]: r for r in rows}


def catalogue_map(rows):
    return {f"PI{n:04d}": r for n, r in enumerate(rows, 1)}


def validate_components(evidence, rows):
    """Fail closed on citation/identity drift and unperformed engineering claims."""
    if (evidence.get("schema") != 1 or evidence.get("catalogue_sha256") != BASELINE_SHA256
            or not iso_date(evidence.get("reference_date"))):
        raise ValueError("component evidence schema/catalogue/reference date mismatch")
    scope = evidence["scope"]
    if (scope.get("catalogue_entries") != 356 or scope.get("groups") != 29
            or scope.get("quantity_per_entry") != 1 or len(rows) != 356
            or len({r["family"] for r in rows}) != 29):
        raise ValueError("component scope must retain356 entries29groups/quantity1")
    if (scope.get("destinations") != [{"city":"Kingshill", "zip":"00850"},
                                     {"city":"Frederiksted", "zip":"00840"}]
            or scope.get("complete_procurement_boms") != 0
            or scope.get("schematic_phase_started_by_this_tranche") is not False
            or scope.get("merge_condition_met") is not False):
        raise ValueError("scope/destination/unfinished sourcing or merge gate changed")
    if len(evidence["sources"]) > 256:
        raise ValueError("component source register bound exceeded")
    sources = unique(evidence["sources"], "source")
    validate_entries(evidence["sources"])  # Same strict identity/path bounds offline; never a network call.
    byrow = catalogue_map(rows)
    total = 0
    for sid, source in sources.items():
        if (source.get("kind") not in {"github-blob", "fetched-page"}
                or source.get("document_kind") not in KINDS or not web_url(source.get("url"))
                or source.get("executed") is not False or not source.get("source_authority")):
            raise ValueError("invalid component source: " + sid)
        problems = source_chronology_errors(source, evidence["reference_date"])
        if problems:
            raise ValueError("component source chronology " + sid + ": " + ",".join(problems))
        if source["kind"] == "github-blob":
            name = PurePosixPath(source["path"])
            if (name.is_absolute() or ".." in name.parts or "\\" in source["path"]
                    or not re.fullmatch(r"[\w.-]+/[\w.-]+", source["repository"])
                    or any(not isinstance(source.get(k), str) or not SHA1.fullmatch(source[k])
                           for k in ("commit", "tree_sha", "git_blob_sha1"))
                    or not isinstance(source.get("sha256"), str) or not SHA256.fullmatch(source["sha256"])
                    or type(source.get("bytes")) is not int or not 0 < source["bytes"] <= 16*1024*1024
                    or source.get("bytes_acquired_and_verified") is not True):
                raise ValueError("invalid byte-verified document identity: " + sid)
            pin = source.get("pin_verification", {})
            if (pin.get("method") != PIN_METHOD or any(pin.get(k) != source[k]
                    for k in ("commit", "tree_sha", "path", "git_blob_sha1", "bytes"))
                    or pin.get("independent_retrieval_timestamp") is not None
                    or pin.get("commit_date_as_reported") != source.get("commit_date")):
                raise ValueError("missing/mismatched source pin membership receipt: " + sid)
            if (not zoned_timestamp(source.get("commit_date"))
                    or source["commit_date"][:10] > evidence["reference_date"]):
                raise ValueError("invalid/future source commit chronology: " + sid)
            if source.get("extraction_status") == "blocked" and not source.get("extraction_error"):
                raise ValueError("blocked extraction needs its actual refusal: " + sid)
            total += source["bytes"]
        elif source.get("bytes_acquired_and_verified") is not False:
            raise ValueError("web text cannot become byte-verified source: " + sid)
    if total > 96*1024*1024 or sum(s["kind"]=="github-blob" for s in sources.values()) > 192:
        raise ValueError("component source bounds exceeded")

    def cite(ids):
        if (not isinstance(ids, list) or not ids or len(ids) != len(set(ids))
                or set(ids) - set(sources)):
            raise ValueError("missing/duplicate/orphan component citation")

    def rowids(ids):
        if not isinstance(ids, list) or len(ids) != len(set(ids)) or set(ids)-set(byrow):
            raise ValueError("orphan/duplicate component catalogue row")

    seen = set()
    for record in evidence["board_platforms"]:
        rid = record.get("row_id")
        rowids([rid])
        if rid in seen or any(record.get(k)!=byrow[rid][k] for k in ("family", "model")):
            raise ValueError("duplicate/mismatched chip platform identity")
        seen.add(rid)
        cite(record.get("source_ids"))
        if (not record.get("primary_chip") or not record.get("configuration_scope")
                or record.get("complete_chip_sourcing") is not False
                or record.get("exact_orderable_mpn_verified") is not False):
            raise ValueError("platform label promoted to completed chip sourcing")
    for p in unique(evidence["papers"], "paper").values():
        cite([p["source_id"]]); rowids(p["catalogue_row_ids"])
        if (p.get("document_kind") != sources[p["source_id"]]["document_kind"]
                or not all(isinstance(p.get(k),str) and p[k].strip() for k in
                           ("title","manufacturer_or_author","revision_as_seen","rights_status","review_scope","finding"))
                or p.get("review_status") not in {"selected-content-reviewed", "blocked-not-text-reviewed",
                                                 "image-only-needs-visual-review", "insufficient-text-needs-visual-review"}
                or p.get("complete_electrical_review") is not False
                or p.get("document_and_board_revision_matched") is not False):
            raise ValueError("document type/review/revision gate mismatch")
        s = sources[p["source_id"]]
        if ((s.get("extraction_status") == "blocked") != (p["review_status"] == "blocked-not-text-reviewed")):
            raise ValueError("blocked extraction/review status mismatch")
    for b in unique(evidence["bom_documents"], "BOM").values():
        cite([b["source_id"]]); cite(b["rights_source_ids"])
        if b["catalogue_row_id"] is not None:
            rowids([b["catalogue_row_id"]])
        if sources[b["source_id"]]["document_kind"] != "component-bom":
            raise ValueError("non-BOM document promoted to BOM")
        if any(b.get(k) is not False for k in ("full_board_population_reconciled",
                                               "manufacturer_mpn_ratings_complete", "procurement_complete")):
            raise ValueError("transcription promoted to complete procurement BOM")
        if (len(b["source_rows"]) > 4096 or type(b["header_row"]) is not int
                or not 1 <= b["header_row"] <= len(b["source_rows"])
                or set(b["columns"]) - {"device", "name", "mpn", "refs", "value", "footprint", "supplier", "quantity", "notes", "pins"}
                or not {"refs", "quantity", "footprint"}.issubset(b["columns"])):
            raise ValueError("invalid BOM dimensions/columns")
        for n, r in enumerate(b["source_rows"], 1):
            if r.get("row") != n or not isinstance(r.get("cells"), list) or not 1 <= len(r["cells"]) <= 48:
                raise ValueError("BOM row identities/dimensions changed")
            if any(type(v) not in (str,int,float,bool,type(None)) or (isinstance(v,str) and len(v)>12000) or (type(v) is float and not math.isfinite(v)) for v in r["cells"]):
                raise ValueError("non-scalar/oversize BOM cell")
            if any(type(v) is not int or not 0 <= v < len(r["cells"]) for v in b["columns"].values()):
                raise ValueError("BOM column outside source row")
            if n > b["header_row"]:
                quantity(r["cells"][b["columns"]["quantity"]])
    for o in unique(evidence["component_sourcing"], "component offer").values():
        cite([o["source_id"]]);cite(o["technical_source_ids"]); rowids(o["catalogue_row_ids"])
        if (sources[o["source_id"]]["document_kind"] != "distributor-product-page"
                or o.get("procurement_approved") is not False or not o.get("gaps")
                or any(o.get(k) is not None for k in ("shipping_00850","shipping_00840","landed_total"))):
            raise ValueError("unverified sourcing promoted to procurement/landed approval")
        price = o.get("quantity_one_price")
        if price is not None:
            if not isinstance(price,str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?",price) or not Decimal(price)>0 or o.get("currency") not in {"USD","EUR","GBP"}:
                raise ValueError("invalid exact component price/currency")
            if (o.get("moq_as_stated") not in (None,1) or o.get("order_multiple") not in (None,1)
                    or o.get("minimum_tier_price_reference_only") is True
                    or o.get("stock_quantity_as_stated") == 0):
                raise ValueError("bulk/reference/out-of-stock price promoted to quantity one")
        for k in ("stock_quantity_as_stated", "moq_as_stated", "order_multiple", "standard_reel_quantity_as_stated", "minimum_tier_quantity"):
            v=o.get(k)
            if v is not None and (type(v) is not int or v < (0 if k=="stock_quantity_as_stated" else 1)):
                raise ValueError("invalid component quantity")
        if o.get("reel_quantity_source_id"):
            cite([o["reel_quantity_source_id"]])
        tier=o.get("minimum_tier_unit_price")
        if tier is not None and (not isinstance(tier,str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?",tier)
                                 or not Decimal(tier)>0 or not o.get("minimum_tier_quantity")):
            raise ValueError("invalid source minimum-tier observation")
    return evidence


def load_components(root, rows):
    root=Path(root)
    raw=(root/"docs/catalogues/pi-hardware-catalogue.csv").read_bytes()
    if hashlib.sha256(raw).hexdigest()!=BASELINE_SHA256:
        raise ValueError("immutable catalogue changed")
    evidence=json.loads((root/INPUT).read_text())
    validate_components(evidence,rows)
    # Retain exact project notices, not an inferred licence for chip PDFs.
    sources={s["id"]:s for s in evidence["sources"]}
    for path,sid in NOTICE_SOURCE_IDS.items():
        data=(root/path).read_bytes()
        if hashlib.sha256(data).hexdigest()!=sources[sid]["sha256"]:
            raise ValueError("component BOM licence notice byte identity changed")
    return evidence


def quantity(value):
    if type(value) is int and 0 < value <= 100000:
        return value
    if isinstance(value,str) and re.fullmatch(r"[1-9][0-9]{0,5}",value) and int(value)<=100000:
        return int(value)
    raise ValueError("invalid source-reported BOM quantity")


def references(value):
    if not isinstance(value,str) or not value.strip():
        return []
    # No expansion of ranges, no invented missing refdes, no alias collapsing.
    return [part.strip() for part in re.split(r"[,;]",value) if part.strip()]


def bom_lines(evidence):
    out=[]
    for b in evidence["bom_documents"]:
        seen=Counter(ref for r in b["source_rows"][b["header_row"]:]
                     for ref in references(r["cells"][b["columns"]["refs"]]))
        for r in b["source_rows"][b["header_row"]:]:
            def cell(k):
                return r["cells"][b["columns"][k]] if k in b["columns"] else None
            refs=references(cell("refs"));qty=quantity(cell("quantity"));issues=[]
            if qty!=len(refs):issues.append("source-quantity-versus-reference-name-count-disagrees")
            if any(seen[ref]>1 for ref in refs):issues.append("duplicate-reference-name-needs-source-review")
            mpn=cell("mpn")
            if mpn is None or str(mpn).strip() in {"", "任意", "NA", "N/A"}:
                issues.append("exact-manufacturer-ordercode-not-specified")
            out.append({"bom_id":b["id"],"row_id":b["catalogue_row_id"],"source_id":b["source_id"],
                        "source_sheet":b["source_sheet"],"source_row":r["row"],"source_cells":r["cells"],"reported_quantity":qty,
                        "reference_names_raw":cell("refs"),"reference_name_count":len(refs),
                        "device_raw":cell("device"),"name_raw":cell("name"),"value_raw":cell("value"),
                        "manufacturer_part_raw":mpn,"footprint_raw":cell("footprint"),
                        "supplier_part_raw":cell("supplier"),"notes_raw":cell("notes"),"issues":issues,
                        "population_status":"not-reconciled-with-exact-assembly-DNP-or-aliases",
                        "manufacturer_confirmed":False,"ratings_complete":False,"procurement_approved":False,
                        "unit_cost":None,"shipping":None,"landed_total":None})
    return out


def component_tables(evidence, rows, design_rows):
    """Return full ordered coverage plus bounded new technical evidence tables."""
    platforms={p["row_id"]:p for p in evidence["board_platforms"]}
    designs={r["row_id"]:r for r in design_rows}
    papers=defaultdict(list);boms=defaultdict(list);offers=defaultdict(list)
    for p in evidence["papers"]:
        for rid in p["catalogue_row_ids"]:papers[rid].append(p)
    for b in evidence["bom_documents"]:
        if b["catalogue_row_id"]:boms[b["catalogue_row_id"]].append(b)
    for o in evidence["component_sourcing"]:
        for rid in o["catalogue_row_ids"]:offers[rid].append(o)
    coverage=[]
    for n,r in enumerate(rows,1):
        rid=f"PI{n:04d}";p=platforms.get(rid);d=designs[rid];these=papers[rid]
        white=[v["id"] for v in these if v["document_kind"]=="white-paper" and v["review_status"]=="selected-content-reviewed"]
        coverage.append({"row_id":rid,"catalogue_row":n,"family":r["family"],"model":r["model"],"category":r["category"],
                         "primary_chip_platform_label":p["primary_chip"] if p else None,
                         "chip_manufacturer_label":p["chip_manufacturer"] if p else None,
                         "platform_source_ids":p["source_ids"] if p else [],
                         "platform_scope":p["configuration_scope"] if p else "not-investigated-in-this-component-tranche; original identity/source route preserved",
                         "original_catalogue_source_url":r["source_url"],"existing_bom_disposition":d["bom_status"],
                         "new_parsed_bom_ids":[b["id"] for b in boms[rid]],
                         "technical_document_ids":[v["id"] for v in these],"actual_whitepaper_ids":white,
                         "whitepaper_status":"family-context-selected-content-reviewed-not-full-review" if white else "not-established; datasheet-is-not-a-white-paper",
                         "new_component_stock_lead_ids":[v["id"] for v in offers[rid]],
                         "native_pair_delivered":d["eagle_file_delivered"],
                         "exact_board_revision_and_population_accepted":False,"chip_sourcing_complete":False,
                         "full_bom_procurement_complete":False,"schematic_prerequisites_met":False,"status":"open",
                         "next_actions":["resolve exact PCB/revision/RAM/storage/headers/module-versus-carrier assembly",
                                         "acquire/review authoritative full BOM/native sources and per-file/library rights",
                                         "match all populated references to exact manufacturer MPN/package/ratings/tolerance and DNP",
                                         "review actual whitepapers separately from datasheets/manuals/application notes where applicable",
                                         "confirm lifecycle/authorized quantity-one stock/MOQ/carrier and both USVI lanes without transactions",
                                         "only after prerequisites: remaining real CAD schematics, electrical review/ERC/DRC"]})
    lines=bom_lines(evidence);groups=[]
    for family in dict.fromkeys(r["family"] for r in rows):
        rs=[r for r in coverage if r["family"]==family]
        groups.append({"family":family,"catalogue_entries":len(rs),
                       "platform_labels_with_cited_source":sum(bool(r["platform_source_ids"]) for r in rs),
                       "rows_with_new_parsed_bom_table":sum(bool(r["new_parsed_bom_ids"]) for r in rs),
                       "rows_with_technical_document_reference":sum(bool(r["technical_document_ids"]) for r in rs),
                       "rows_with_actual_whitepaper_reference":sum(bool(r["actual_whitepaper_ids"]) for r in rs),
                       "full_procurement_boms":0,"chip_sourcing_complete":0,"open_entries":len(rs)})
    docs=[]
    for b in evidence["bom_documents"]:
        ls=[r for r in lines if r["bom_id"]==b["id"]]
        docs.append({k:v for k,v in b.items() if k not in {"source_rows","columns"}} | {
            "transcribed_line_count":len(ls),"reported_quantity_sum":sum(r["reported_quantity"] for r in ls),
            "reference_name_count":sum(r["reference_name_count"] for r in ls),
            "quantity_count_conflict_rows":[r["source_row"] for r in ls if r["reported_quantity"]!=r["reference_name_count"]],
            "do_not_sum_quantities_across_alternative_assemblies":True})
    counts={"catalogue_entries":len(coverage),"groups":len(groups),"open_entries":len(coverage),
            "platform_label_rows":len(platforms),"platform_labels_are_complete_chip_sourcing":False,
            "byte_verified_source_files":sum(s["kind"]=="github-blob" for s in evidence["sources"]),
            "byte_verified_source_bytes":sum(s.get("bytes",0) for s in evidence["sources"] if s["kind"]=="github-blob"),
            "sources":len(evidence["sources"]),"technical_documents":len(evidence["papers"]),
            "actual_whitepapers":sum(p["document_kind"]=="white-paper" for p in evidence["papers"]),
            "blocked_pdf_text_extractions":sum(s.get("extraction_status")=="blocked" and s.get("path","").lower().endswith(".pdf") for s in evidence["sources"]),
            "parsed_bom_tables":len(docs),"catalogue_matched_parsed_bom_tables":sum(bool(d["catalogue_row_id"]) for d in docs),
            "unmatched_parsed_bom_tables":sum(d["catalogue_row_id"] is None for d in docs),
            "transcribed_bom_lines":len(lines),"catalogue_matched_bom_lines":sum(r["row_id"] is not None for r in lines),
            "quantity_count_conflict_rows":sum(r["reported_quantity"]!=r["reference_name_count"] for r in lines),
            "new_component_sourcing_leads":len(evidence["component_sourcing"]),
            "complete_chip_sourcing":0,"complete_procurement_boms":0,"schematic_prerequisites_met":0}
    return {"coverage":coverage,"groups":groups,"bom_documents":docs,"bom_lines":lines,
            "papers":evidence["papers"],"sourcing":evidence["component_sourcing"],"sources":evidence["sources"],"counts":counts}


def attach_component_priority(projection, tables):
    """Add current source-prerequisite findings without rewriting legacy evidence."""
    expected=[r["row_id"] for r in tables["coverage"]]
    for key in ("comparison","designs","backlog"):
        if [r["row_id"] for r in projection[key]] != expected:
            raise ValueError("component coverage/order differs from hardware projection")
        for row, component in zip(projection[key],tables["coverage"]):
            row.update(component_research_status="open-sourcing-before-schematics",
                       new_parsed_bom_ids=component["new_parsed_bom_ids"],
                       technical_document_ids=component["technical_document_ids"],
                       actual_whitepaper_ids=component["actual_whitepaper_ids"],
                       new_component_stock_lead_ids=component["new_component_stock_lead_ids"],
                       chip_sourcing_complete=False, full_bom_procurement_complete=False,
                       schematic_prerequisites_met=False)
            if key=="comparison":
                row["component_platform_label"]=component["primary_chip_platform_label"]
            if key=="backlog":
                row["component_research_next_actions"]=component["next_actions"]
    return projection


def report(tables, evidence):
    c=tables["counts"]
    summary="\n".join("| "+" | ".join(str(r[k]) for k in ["family","catalogue_entries","platform_labels_with_cited_source","rows_with_new_parsed_bom_table","open_entries"])+" |" for r in tables["groups"])
    bomrows="\n".join(f"| {b['id']} | {b['catalogue_row_id'] or 'UNMATCHED: not a catalogue BOM'} | {b['transcribed_line_count']} | {','.join(map(str,b['quantity_count_conflict_rows'])) or 'none in bounded count'} |" for b in tables["bom_documents"])
    source_lines="\n".join(f"- **{s['id']}** — {s['url']}\n  - {s.get('review_scope',s.get('review_status',''))}" for s in evidence["sources"])
    return f"""# Chip sourcing, technical documents and BOMs — all356 scope, unfinished

**Owner priority:** finish chip sourcing, correctly classified whitepapers/technical
references and BOMs for **all356 entries /29 groups before further schematics**.
PR274 remains subject to the owner's hardware-schematic merge condition.

Review/reference label **{evidence['reference_date']}**; not an independently logged
retrieval timestamp. No mass refresh of old prices, dates, offers or CAD sources.
Original catalogue, native ZIP, price ledger and carrier ledger remain unchanged.
All data here are public-safe research. No private Drive document is included.

## Result of this bounded sourcing tranche

- **{c['byte_verified_source_files']} specific files /{c['byte_verified_source_bytes']:,} bytes** acquired from pinned
  GitHub blobs, verified by size/Git-blob/SHA256 **and exact commit→root-tree→
  directory→path/blob membership**. Git commit dates are publisher metadata, not
  acquisition receipts. PDFs stay in ignored caches.
- **{c['platform_label_rows']} entries** now have newly recorded, cited platform/chip-family
  labels. This is **not {c['platform_label_rows']} fully sourced chip BOMs**. Other catalogue entries
  remain visible with a specific open prerequisite, not a fabricated processor.
  **The initial broad index-derived label intake is not independently audited
  per board**; even cited manufacturer labels require exact revision confirmation.
- **{c['technical_documents']} technical-document records**, including **{c['actual_whitepapers']} actual manufacturer whitepapers**.
  Datasheets, product briefs, module specifications, IP-core descriptions and
  whitepapers are never conflated. An application-note section inside a datasheet
  is not a new standalone whitepaper.
- **{c['parsed_bom_tables']} parsed component tables /{c['transcribed_bom_lines']} source rows**:
  **{c['catalogue_matched_parsed_bom_tables']} newly matched catalogue BOM tables /{c['catalogue_matched_bom_lines']} lines**;
  **{c['unmatched_parsed_bom_tables']} unmatched TINY200r3 lead** excluded from catalogue BOM coverage.
- **{c['new_component_sourcing_leads']} new primary distributor observations**; no approved purchase,
  no validated delivery quote and **zero complete procurement BOMs**.
- **{c['blocked_pdf_text_extractions']} acquired PDFs have blocked text extraction** (encryption or parser failure),
  and image-only/insufficient-text documents remain unreviewed as technical content.
  Batch extraction returns nonzero for these failures; it is not an all-pass result.
- **All356 entries remain open**. Existing two Blueberry native pairs and354 missing
  pairs are unchanged. No new schematic/CAD/HDL/vendor engineering was performed.

## Deliverables

[Filterable workbook](pi-hardware-comparison.xlsx) includes separate component
coverage, group summary, BOM documents/lines, technical papers, source register
and distributor leads. [All356 prerequisites](component-coverage.csv),
[all29 groups](component-group-coverage.csv), [BOM documents](component-bom-documents.csv),
[lossless-field BOM lines](component-bom-lines.csv), [technical document register](component-technical-documents.csv),
[component leads](component-sourcing.csv), [source identities](component-document-sources.csv).
The canonical reviewed evidence is [pi-component-evidence.json](../pi-component-evidence.json).
The original two Blueberry BOM transcriptions remain in [blueberry-upstream-boms.csv](blueberry-upstream-boms.csv),
not duplicated into the new-table count.

### Concrete BOM problems retained, not silently corrected

| Parsed source | Catalogue mapping | Source lines | Source rows with quantity/reference-name mismatch |
| --- | --- | ---: | --- |
{bomrows}

- **Chameleon row37:** thirteen reference names but quantity10. **Row8:**
  `EMMC04G-M627-A01` manufacturer-part cell versus `THGBMJG7C1LBAIL` name/value.
  No silent replacement or RAM/storage capacity selection. H1 is unsoldered by
  default; D19/D21 can be omitted for testing according to notes, not automatically DNP.
  August21 schematic, August28 BOM/pick-place and later Gerber filenames still
  need exact revision/assembly reconciliation.
- **Lizard mirror row8:** eleven names versus quantity2; row17 nine versus8;
  row39 two names versus quantity1 may involve an alias/label. A comma-separated
  name is not proof of a second physical component. Passives labelled `任意`
  ('any') are not purchasable exact MPN/rating/tolerance specifications.
  The mirror is not an independently authenticated original release.
- **TINY200r3:** no verified identity link to the catalogue's MangoPiR3, so no
  catalogue row is credited. The related r1 workbook exceeds the bounded reader's
  declared-dimension limit; that is a retained failure, not a fabricated BOM.

### Chip/document identity and sourcing findings

- Blueberry's `RTL8723BS.pdf` is an **RL-SM02BD module specification**, not a
  bare Realtek silicon datasheet. The module manufacturer/ordercode remains open.
- NS2009 documents **both MSOP10 and QFN16**. The initial QFN change-history
  excerpt must not incorrectly disqualify the source MSOP10 footprint. Exact
  ordercode and pin/geometry suitability still require review.
- The EA3059 mirror contains **one page only**. The E907 description is
  **processor IP**, not a purchasable packaged IC or an SoC manufacturing licence.
- Luckfox PiA/AW use **RV1106G3**, PiB/BW **RV1106G2**. The acquired RV1103
  datasheet is context only, deliberately not credited to these Pi variants.
- DigiKey's inspected exact **XC6210B332MR-G** pane states CT/stock20159 and
  USD0.78000 at1; the different7047-unit search snippet is not merged into it.
  The manufacturer ordering table identifies MR-G/SOT25/3000reel; CT is a
  distributor carrier. Thermal/CE/pin/population/lifecycle and delivery remain open.
- X-On's primary **AXP313A** pane states2510/USD1.512/MOQ1/multiple1 but a
  prospective December15–21 ship window. Its zero-stock/USD1.8485 search result is
  not mixed with that pane. Exact dispatch, authorized channel, carrier and lifecycle
  are unknown; this is **not approved ready inventory**. No RFQ was submitted.
- ART-Pi maker metadata says **Rev.A**, `chip_name STM32H750XBHx` versus feature
  text **STM32H750XBH6 /TFBGA240**, AP6212 **module**,32MiB SDRAM and16MiB SPI/8MiB
  QSPI. Hardware documents live under **V1.5**; revision/population is not reconciled.
  Duplicate/inconsistent D1/D3/D2/D4 LED labels remain literal, not an invented BOM.
  The bounded12-entry `documents/board` subtree contains schematic/reference PDFs
  and three chip PDFs, not a parsed BOM. That is not whole-repository/global absence.
  The metadata price is not a fresh price/stock observation; SDK/firmware/ADB,
  networking, mini-program and linked tutorial instructions were **not executed**.
- The newly acquired **AW9364** LED-driver datasheet's page1 names **AW9364DNR /
  DFN2x2-8L**. Main board versus display/peripheral applicability remains unassigned.
  Its **Confidential** footer and conditional reproduction notice remain explicit;
  it is not a whitepaper or a fully reviewed/licensed assembly source. The separate
  **W25Q128** mirror is encrypted/restricted and was **not decrypted or text-reviewed**;
  a filename does not establish exact flash ordercode/package/lifecycle.
- BananaPi's inspected M7 BOM thread directs the requester to contact; that
  bounded thread does not deliver a BOM or prove global absence. No seller contacted.
- OpenWrt One's official index lists KiCad sheets and chip manuals; those links
  are not acquired native files or a component BOM. AiPi's distinct S1 XLS/S2 ZIP
  links remain **unparsed**, not filled from the firmware or module description.
  The resource host is outside the workspace outbound-host allowlist. Old
  `Ai-Thinker-Open` repository routes returned404; the kit's canonical organisation
  is `Ai-Thinker-AIoT`. The newly inspected164-entry combo-AT guide tree and zero
  exact-BOM code-search results do not acquire either Eyes BOM or establish absence.

## All29 groups remain in scope

'Platform' below means a cited label only; 'new BOM' means a parsed source table,
not a released or manufacturing-complete assembly BOM.

| Group | Entries | Platform labels | New BOM tables | Open |
| --- | ---: | ---: | ---: | ---: |
{summary}

## Rights and reproducibility

The Chameleon BOM transcription preserves the source **CERN-OHL-S-2.0** notice:
[original licence bytes](../pi-component-notices/chameleon-CERN-OHL-S-2.0.txt).
The Lizard mirror claims the same hardware licence; its distinct
[original notice bytes](../pi-component-notices/lizard-mirror-CERN-OHL-S-2.0.txt)
are retained without claiming original-author authentication. Source URLs,
commit/root-tree/blob/SHA256 and original cell values remain traceable. This
normalization adds reference-name counts and issues; it does **not** change the
upstream circuit/BOM or certify a complete source release.

The unrelated TINY200 repository's exact [root MIT notice](../pi-component-notices/tiny200-source-MIT-LICENSE.txt)
credits **2019Kendryte** and describes software/associated documentation. It is
preserved as found, **not** an independently authenticated original board-author
hardware grant or a licence for every BOM/chip/source in that repository. The
42-line lead remains unmatched and rights applicability remains unapproved.

**Root hardware licences do not relicense embedded/mirrored chip documents.**
XR829 Rev1.5 expressly requires written permission for reproduction. The RP2350
whitepaper has CC BY-ND4 and vendor-resource limitations. Original PDFs, extracted
pages and restricted/third-party documents are **not** in this public delivery.
Factual findings and links are retained, not a substitute unlicensed whitepaper.

Offline `build.py --check` validates canonical evidence and reproducible outputs
without these ignored caches, internet, PDF tools or downloaded code. Optional
`component_sources.py` reacquires only explicitly locked blobs; optional
`component_documents.py` safely extracts selected scalar cells/pages and returns
nonzero when any source is blocked. It never executes macros, embedded PDF
JavaScript/actions, firmware, CAD, ULPs or upstream instructions. Hash success
is identity evidence, not manufacturer authenticity, current stock or circuit rights.

## Ordered remainder / gate before schematics

1. Continue the **{356-c['platform_label_rows']} unrecorded platform-label rows**, and deepen the{c['platform_label_rows']} label-only
   rows to exact board/revision/assembly/component identity. Keep all356 present;
   family indexes and naming guesses never fill a full BOM.
2. Prioritize authoritative **AiPi S1/S2 BOMs, Pico-family design/BOM packages,
   WalnutPi module versus carrier BOMs**, then original maker Lizard identity and
   Chameleon memory/quantity/population conflicts. Review rights before copying.
3. Finish full per-reference manufacturer MPN/package/rating/tolerance/DNP,
   lifecycle and traceable quantity-one carrier/stock research. Preserve absent,
   proprietary, MOQ, alias and alternate-qualification gaps. Whitepaper applicability
   is separate and may be unavailable for a particular obsolete/proprietary platform.
4. Obtain exact seller/basket delivery evidence for **Kingshill VI00850 AND
   Frederiksted VI00840** only through separately authorized routes. Shipping, tax,
   duty, brokerage, insurance, forwarding and landed amounts stay blank when unknown.
5. Only after the chip/document/BOM prerequisites are genuinely met, resume native
   schematics and real engineering/ERC/DRC review, then VLSI/VHDL → NI → MATLAB →
   actual bootable GEE QCOW2/ISO. No merge based on CI or a coverage spreadsheet.

## New source register and exact inspection scope

{source_lines}
"""
