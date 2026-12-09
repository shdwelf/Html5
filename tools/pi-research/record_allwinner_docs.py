#!/usr/bin/env python3
"""One-shot auditable intake: official Allwinner SoC datasheets (maker mirror).

Phase "fetch": pin-verify tree membership and bytes for the three datasheets
that map to catalogue rows (A20, A31s, A83T) in the board maker's
Allwinner-Official-Documents repository, then extract title-page text for
revision evidence. Phase "append": add the reviewed entries to the
component-evidence ledger. The A80 datasheet and all four user manuals in the
same repository are identified but NOT acquired: A80 maps to no catalogue row
and the manuals would breach the policy source-byte bound (96 MiB). No
procurement, no execution of fetched content; datasheets are not whitepapers.
"""
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/pi-research"))
import component_sources as cs  # noqa: E402

LEDGER = ROOT / "docs/catalogues/pi-component-evidence.json"
CACHE = ROOT / ".cache/pi-components/sources"
REVIEW_DATE = "2026-12-09"
REPO = "BPI-SINOVOIP/Allwinner-Official-Documents"
COMMIT = "39682f48c77ce8d206ec27fea30aac745c1c4a77"
ROOT_TREE = "1c1b57b6689428bf515dedcc2d145be018343c62"
AUTHORITY = "chip-manufacturer-document-mirrored-in-board-maker-repository"

FILES = [
    ("DOC-ALLWINNER-A20-DS", "A20/A20_Datasheet_v1.5_20150510.pdf"),
    ("DOC-ALLWINNER-A31S-DS", "A31s/A31s_Datasheet_v1.5_20150510.pdf"),
    ("DOC-ALLWINNER-A83T-DS", "A83T/A83T_Datasheet_v1.3_20150510.pdf"),
]

PAPERS = {
    "DOC-ALLWINNER-A20-DS": dict(
        paper="PAPER-ALLWINNER-A20-DS", rows=["PI0034", "PI0035", "PI0067"],
        title="Allwinner A20 datasheet V1.5",
        author="Allwinner Technology (document); mirrored in BPI-SINOVOIP repository",
        revision="V1.5 dated 2015-05-10 per filename and title page",
        scope="Title/overview pages text-extracted from the pinned PDF; full electrical review not performed.",
        finding="Official Allwinner A20 datasheet (processor-datasheet): the chip-level reference for the A20 SoC that the maker schematics and platform labels show on PI0034 (BPI-M1), PI0035 (BPI-M1 Plus) and PI0067 (BPI-R1). Chip document only; it does not verify any board's population, orderable MPNs or revision."),
    "DOC-ALLWINNER-A31S-DS": dict(
        paper="PAPER-ALLWINNER-A31S-DS", rows=["PI0033"],
        title="Allwinner A31s datasheet V1.5",
        author="Allwinner Technology (document); mirrored in BPI-SINOVOIP repository",
        revision="V1.5 dated 2015-05-10 per filename and title page",
        scope="Title/overview pages text-extracted from the pinned PDF; full electrical review not performed.",
        finding="Official Allwinner A31s datasheet (processor-datasheet): chip-level reference for the A31s named in the BPI-M2 schematic page-5 checklist note (PI0033). Chip document only; the board's title block still does not name the SoC and population/orderable MPNs remain unresolved."),
    "DOC-ALLWINNER-A83T-DS": dict(
        paper="PAPER-ALLWINNER-A83T-DS", rows=["PI0045"],
        title="Allwinner A83T datasheet V1.3",
        author="Allwinner Technology (document); mirrored in BPI-SINOVOIP repository",
        revision="V1.3 dated 2015-05-10 per filename and title page",
        scope="Title/overview pages text-extracted from the pinned PDF; full electrical review not performed.",
        finding="Official Allwinner A83T datasheet (processor-datasheet): chip-level reference for the A83T platform label of the BPI-M3 (PI0045). Chip document only; the board itself still lacks maker schematic/BOM corroboration."),
}


def fetch():
    cobj = cs.github_json(f"repos/{REPO}/git/commits/{COMMIT}")
    if cobj.get("sha") != COMMIT or cobj.get("tree", {}).get("sha") != ROOT_TREE:
        raise ValueError("commit/root mismatch")
    if cobj["committer"]["date"] > "2026-11-17":
        raise ValueError("commit postdates the ledger reference date")
    tree = cs.github_json(f"repos/{REPO}/git/trees/{ROOT_TREE}?recursive=1")
    if tree.get("truncated") is not False:
        raise ValueError("truncated tree; cannot establish complete membership")
    index = {e["path"]: e for e in tree["tree"] if e["type"] == "blob"}
    entries = []
    for sid, path in FILES:
        node = index.get(path)
        if node is None or node.get("mode") not in {"100644", "100755"}:
            raise ValueError("missing blob node " + path)
        entries.append({"id": sid, "kind": "github-blob", "repository": REPO, "commit": COMMIT,
                        "tree_sha": ROOT_TREE, "path": path, "git_blob_sha1": node["sha"],
                        "bytes": node["size"], "document_kind": "processor-datasheet"})
    results = cs.acquire(entries, CACHE, fetch=True, verify_pins=True)
    sha = {r["id"]: r["sha256"] for r in results}
    extracts = {}
    sys.path.insert(0, str(ROOT / ".cache/pi-components/python"))
    from pypdf import PdfReader  # noqa: PLC0415
    for e in entries:
        path = CACHE / e["repository"] / e["path"]
        reader = PdfReader(str(path))
        text = "\n".join((reader.pages[i].extract_text() or "") for i in range(min(3, len(reader.pages))))
        extracts[e["id"]] = {"pdf_pages": len(reader.pages),
                             "selected_pages": [{"page": i + 1} for i in range(min(3, len(reader.pages)))],
                             "title_text": text[:2000]}
        out = ROOT / ".cache/pi-components/extracted" / (e["id"] + ".json")
        out.write_text(json.dumps(extracts[e["id"]], indent=1) + "\n")
    (ROOT / ".cache/pi-components/allwinner-docs-intake.json").write_text(json.dumps(
        {"entries": entries, "commit_date": cobj["committer"]["date"], "sha256": sha}, indent=1) + "\n")
    print(json.dumps({"acquired": len(results), "bytes": sum(r["bytes"] for r in results),
                      "commit_date": cobj["committer"]["date"],
                      "titles": {k: v["title_text"][:120].replace("\n", " | ")
                                 for k, v in extracts.items()}}, indent=1))


def append():
    intake = json.loads((ROOT / ".cache/pi-components/allwinner-docs-intake.json").read_text())
    ledger = json.loads(LEDGER.read_text())
    known = {s["id"] for s in ledger["sources"]}
    if known & {e["id"] for e in intake["entries"]}:
        raise ValueError("intake already applied; refusing duplicate append")
    for e in intake["entries"]:
        ext_file = ROOT / ".cache/pi-components/extracted" / (e["id"] + ".json")
        ext = json.loads(ext_file.read_text())
        digest = hashlib.sha256(ext_file.read_bytes()).hexdigest()
        ledger["sources"].append({
            "id": e["id"], "kind": "github-blob", "repository": REPO, "commit": COMMIT,
            "tree_sha": ROOT_TREE, "path": e["path"], "git_blob_sha1": e["git_blob_sha1"],
            "bytes": e["bytes"], "document_kind": e["document_kind"],
            "url": f"https://github.com/{REPO}/blob/{COMMIT}/{e['path']}",
            "review_status": "selected-content-reviewed", "executed": False,
            "sha256": intake["sha256"][e["id"]], "bytes_acquired_and_verified": True,
            "review_date": REVIEW_DATE, "review_date_basis": "recorded-source-review-date",
            "independent_retrieval_timestamp": None, "retrieval_timestamp_source": None,
            "source_authority": AUTHORITY,
            "pin_verification": {"method": cs.PIN_METHOD, "commit": COMMIT, "tree_sha": ROOT_TREE,
                                 "path": e["path"], "git_blob_sha1": e["git_blob_sha1"],
                                 "bytes": e["bytes"],
                                 "commit_date_as_reported": intake["commit_date"],
                                 "independent_retrieval_timestamp": None},
            "commit_date": intake["commit_date"],
            "extraction_status": "selected-text-extracted", "extraction_error": None,
            "extracted_pdf_pages": [p["page"] for p in ext["selected_pages"]],
            "pdf_page_count": ext["pdf_pages"], "extraction_sha256": digest})
        p = PAPERS[e["id"]]
        ledger["papers"].append({
            "id": p["paper"], "source_id": e["id"], "title": p["title"],
            "manufacturer_or_author": p["author"], "document_kind": "processor-datasheet",
            "revision_as_seen": p["revision"], "catalogue_row_ids": p["rows"],
            "review_scope": p["scope"], "finding": p["finding"],
            "rights_status": "no-blanket-document-or-circuit-republication-grant",
            "document_and_board_revision_matched": False, "complete_electrical_review": False,
            "review_status": "selected-content-reviewed"})
    platforms = {p["row_id"]: p for p in ledger["board_platforms"]}
    links = {"PI0034": "DOC-ALLWINNER-A20-DS", "PI0035": "DOC-ALLWINNER-A20-DS",
             "PI0067": "DOC-ALLWINNER-A20-DS", "PI0033": "DOC-ALLWINNER-A31S-DS",
             "PI0045": "DOC-ALLWINNER-A83T-DS"}
    for rid, sid in links.items():
        record = platforms[rid]
        if sid not in record["source_ids"]:
            record["source_ids"].append(sid)
    ledger["limitations"].append(
        "Official Allwinner A20/A31s/A83T datasheets were acquired from the board maker's "
        "Allwinner-Official-Documents mirror (commit 39682f48c77c, 2015-06-09). The sibling A80 "
        "datasheet maps to no catalogue row and all four user manuals (34MB) were identified but "
        "not acquired: adding them would breach the policy source-byte bound (96 MiB). Datasheets "
        "are chip documents, not whitepapers, and none verifies any board's population.")
    LEDGER.write_text(json.dumps(ledger, ensure_ascii=False, indent=1) + "\n")
    print(json.dumps({"sources_appended": len(intake["entries"]), "papers_appended": 3,
                      "platform_records_extended": sorted(links),
                      "ledger_sources": len(ledger["sources"])}, indent=1))


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("fetch", "append"):
        print("usage: record_allwinner_docs.py fetch|append", file=sys.stderr)
        sys.exit(2)
    try:
        fetch() if sys.argv[1] == "fetch" else append()
    except (ValueError, RuntimeError, FileNotFoundError) as error:
        print("intake incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
