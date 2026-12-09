#!/usr/bin/env python3
"""One-shot auditable intake: official Banana Pi schematics + Radxa N10 design set.

Phase "fetch": resolve exact tree membership, fetch bytes, verify Git blob and
SHA-256 identities, and write the ignored source cache. Phase "append": add the
reviewed entries to the component-evidence ledger. No CAD/PDF parsing, no
execution of any fetched content, no schematic/ERC/procurement approval.
"""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/pi-research"))
import component_sources as cs  # noqa: E402

LEDGER = ROOT / "docs/catalogues/pi-component-evidence.json"
CACHE = ROOT / ".cache/pi-components/sources"
REVIEW_DATE = "2026-12-09"
BPI_COMMIT = "452a0bd6d31ad8114cbf78d4771155576e9190c9"
RADXA_COMMIT = "d1fdb2be2045bdc7488c0989382c62b63100fad6"
AUTHORITY = "board-maker-repository-not-chip-manufacturer-authentication"

FILES = [
    # id, repository, commit, path, document_kind
    ("DOC-BPI-SCHEMATICS-README", "BPI-SINOVOIP/BPI-Schematics", BPI_COMMIT, "README.md", "board-documentation"),
    ("DOC-BPI-M1-SCH", "BPI-SINOVOIP/BPI-Schematics", BPI_COMMIT, "M1/M1-Schematic.pdf", "board-documentation"),
    ("DOC-BPI-M1P-SCH", "BPI-SINOVOIP/BPI-Schematics", BPI_COMMIT, "M1_Plus/M1_Plus-Schematic.pdf", "board-documentation"),
    ("DOC-BPI-M2-SCH", "BPI-SINOVOIP/BPI-Schematics", BPI_COMMIT, "M2/M2-Schematic.pdf", "board-documentation"),
    ("DOC-RADXA-HWDESIGN-README", "radxa/hw-design", RADXA_COMMIT, "README.md", "board-documentation"),
    ("DOC-RADXA-HWDESIGN-LICENSE", "radxa/hw-design", RADXA_COMMIT, "LICENSE", "license-notice"),
    ("DOC-RADXA-N10-PADS-DSN", "radxa/hw-design", RADXA_COMMIT, "rockpi_n10/PADS/ROCK-PI-N10-V1.3.DSN", "board-documentation"),
    ("DOC-RADXA-N10-PADS-PCB", "radxa/hw-design", RADXA_COMMIT, "rockpi_n10/PADS/ROCK-PI-N10-V1.3.pcb", "board-documentation"),
    ("DOC-RADXA-N10-AD-PCBDOC", "radxa/hw-design", RADXA_COMMIT, "rockpi_n10/AD/ROCK-PI-N10-PCB-V1.3.PrjPcb/dalang-v1.3_20211125.PcbDoc", "board-documentation"),
    ("DOC-RADXA-N10-AD-PCBPRJ", "radxa/hw-design", RADXA_COMMIT, "rockpi_n10/AD/ROCK-PI-N10-PCB-V1.3.PrjPcb/dalang-v1.3_20211125.PrjPcb", "board-documentation"),
    *[("DOC-RADXA-N10-AD-SCH" + n, "radxa/hw-design", RADXA_COMMIT,
       f"rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/{n}.SchDoc", "board-documentation")
      for n in ("01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12")],
    ("DOC-RADXA-N10-AD-SCHPRJ", "radxa/hw-design", RADXA_COMMIT, "rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/VC099_V13_20211125.PrjPcb", "board-documentation"),
    ("DOC-RADXA-N10-AD-PRJSTRUCT", "radxa/hw-design", RADXA_COMMIT, "rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/VC099_V13_20211125.PrjPcbStructure", "board-documentation"),
    ("DOC-RADXA-N10-AD-SCHLIB", "radxa/hw-design", RADXA_COMMIT, "rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/VC099_V13_20211125_Library.SchLib", "board-documentation"),
]


def tree_index(repo, commit, root_sha):
    """Complete recursive tree; refuse truncation rather than guess paths."""
    out = cs.github_json(f"repos/{repo}/git/trees/{root_sha}?recursive=1")
    if out.get("sha") != root_sha or out.get("truncated") is not False:
        raise ValueError("root/truncated tree response; cannot establish complete membership index: " + repo)
    index = {e["path"]: e for e in out["tree"]}
    if len(index) != len(out["tree"]):
        raise ValueError("duplicate paths in tree: " + repo)
    return index


def fetch():
    entries, meta = [], {}
    indexes = {}
    for repo, commit in {(r, c) for _, r, c, _, _ in FILES}:
        cobj = cs.github_json(f"repos/{repo}/git/commits/{commit}")
        if cobj.get("sha") != commit or not isinstance(cobj.get("tree", {}).get("sha"), str):
            raise ValueError("commit response mismatch for " + repo)
        root_sha = cobj["tree"]["sha"]
        indexes[repo] = tree_index(repo, commit, root_sha)
        meta[repo] = {"root_tree": root_sha, "commit_date": cobj["committer"]["date"], "entries": len(indexes[repo])}
    for sid, repo, commit, path, kind in FILES:
        node = indexes[repo].get(path)
        if node is None or node.get("type") != "blob" or node.get("mode") not in {"100644", "100755"}:
            raise ValueError("missing/unsafe blob node: " + path)
        entries.append({"id": sid, "kind": "github-blob", "repository": repo, "commit": commit,
                        "tree_sha": meta[repo]["root_tree"], "path": path,
                        "git_blob_sha1": node["sha"], "bytes": node["size"], "document_kind": kind})
    results = cs.acquire(entries, CACHE, fetch=True, verify_pins=True)
    sha_by_id = {r["id"]: r["sha256"] for r in results}
    print(json.dumps({"repos": meta, "acquired": len(results),
                      "bytes": sum(r["bytes"] for r in results),
                      "sha256": sha_by_id}, indent=1))
    (ROOT / ".cache/pi-components/maker-hardware-intake.json").write_text(json.dumps(
        {"entries": entries, "repos": meta, "sha256": sha_by_id}, indent=1) + "\n")


def pin(entry, meta):
    repo = entry["repository"]
    return {"method": cs.PIN_METHOD, "commit": entry["commit"], "tree_sha": entry["tree_sha"],
            "path": entry["path"], "git_blob_sha1": entry["git_blob_sha1"], "bytes": entry["bytes"],
            "commit_date_as_reported": meta[repo]["commit_date"], "independent_retrieval_timestamp": None}


def source_entry(entry, meta, sha256, review_status, extra=None):
    repo = entry["repository"]
    value = {"id": entry["id"], "kind": "github-blob", "repository": repo, "commit": entry["commit"],
             "tree_sha": entry["tree_sha"], "path": entry["path"], "git_blob_sha1": entry["git_blob_sha1"],
             "bytes": entry["bytes"], "document_kind": entry["document_kind"],
             "url": f"https://github.com/{repo}/blob/{entry['commit']}/{entry['path']}",
             "review_status": review_status, "executed": False, "sha256": sha256,
             "bytes_acquired_and_verified": True, "review_date": REVIEW_DATE,
             "review_date_basis": "recorded-source-review-date",
             "independent_retrieval_timestamp": None, "retrieval_timestamp_source": None,
             "source_authority": AUTHORITY, "pin_verification": pin(entry, meta),
             "commit_date": meta[repo]["commit_date"]}
    value.update(extra or {})
    return value


def pdf_extra(sid):
    ext = json.loads((ROOT / ".cache/pi-components/extracted" / (sid + ".json")).read_text())
    import hashlib
    digest = hashlib.sha256((ROOT / ".cache/pi-components/extracted" / (sid + ".json")).read_bytes()).hexdigest()
    return {"extraction_status": "selected-text-extracted", "extraction_error": None,
            "extracted_pdf_pages": [p["page"] for p in ext["selected_pages"]],
            "pdf_page_count": ext["pdf_pages"], "extraction_sha256": digest}


def append():
    intake = json.loads((ROOT / ".cache/pi-components/maker-hardware-intake.json").read_text())
    entries, meta, hashes = intake["entries"], intake["repos"], intake["sha256"]
    ledger = json.loads(LEDGER.read_text())
    known = {s["id"] for s in ledger["sources"]}
    if known & {e["id"] for e in entries}:
        raise ValueError("intake already applied; refusing duplicate append")

    pdf_ids = {"DOC-BPI-M1-SCH", "DOC-BPI-M1P-SCH", "DOC-BPI-M2-SCH"}
    text_reviewed = {"DOC-BPI-SCHEMATICS-README", "DOC-RADXA-HWDESIGN-README",
                     "DOC-RADXA-HWDESIGN-LICENSE", "DOC-RADXA-N10-AD-SCHPRJ",
                     "DOC-RADXA-N10-AD-PRJSTRUCT", "DOC-RADXA-N10-AD-PCBPRJ"}
    for e in entries:
        if e["id"] in pdf_ids:
            status, extra = "bytes-verified-content-scope-below", pdf_extra(e["id"])
        elif e["id"] in text_reviewed:
            status, extra = "selected-content-reviewed", {}
        else:
            status, extra = "bytes-verified-native-cad-binary-not-parsed", {}
        ledger["sources"].append(source_entry(e, meta, hashes[e["id"]], status, extra))

    def paper(pid, sid, rows, title, author, revision, scope, finding, rights):
        return {"id": pid, "source_id": sid, "title": title, "manufacturer_or_author": author,
                "document_kind": "board-documentation", "revision_as_seen": revision,
                "catalogue_row_ids": rows, "review_scope": scope, "finding": finding,
                "rights_status": rights, "document_and_board_revision_matched": False,
                "complete_electrical_review": False, "review_status": "selected-content-reviewed"}

    ledger["papers"] += [
        paper("PAPER-BPI-M1-SCH", "DOC-BPI-M1-SCH", ["PI0034"],
              "Banana Pi BPI-M1 schematic set (design title A20_Banana_Pi)",
              "Xlongtech Co.Ltd via BPI-SINOVOIP repository",
              "Design Rev1.4; title-block date Monday December16 2013; 13 PDF pages",
              "All13 pages extracted; title block, page1 block diagram and page13 revision history read; not a complete electrical review.",
              "Page1 block diagram names MAIN CHIP A20 BGA-441PIN with PMU AXP209, DDR3 2x16, SATA, HDMI and Ethernet 1000/100/10M. Page13 revision history V1.00..V1.2 (Chinese) records power/EMI/OTG changes. Exact orderable SoC/PMU MPNs, board revision and population unresolved.",
              "no-blanket-document-or-circuit-republication-grant"),
        paper("PAPER-BPI-M1P-SCH", "DOC-BPI-M1P-SCH", ["PI0035"],
              "Banana Pi BPI-M1+ schematic set (title block reads BPi-M1-PRO)",
              "Xlongtech Co.Ltd via BPI-SINOVOIP repository",
              "Title block Revision1.0 BPi-M1-PRO; date Monday February02 2015; 14 PDF pages",
              "All14 pages extracted; title block and page14 notes read; not a complete electrical review.",
              "File lives in maker repository directory M1_Plus while its title block reads BPi-M1-PRO; page14 explicitly documents BPi M1 versus BPi M1+ software identification via LRADC1 voltage and an A20 use/not-use pin table, corroborating an Allwinner A20 design. Board identity relies on repository path plus that in-document note; exact MPNs/revision/population unresolved.",
              "no-blanket-document-or-circuit-republication-grant"),
        paper("PAPER-BPI-M2-SCH", "DOC-BPI-M2-SCH", ["PI0033"],
              "Banana Pi BPI-M2 schematic set",
              "Xlongtech Co.Ltd via BPI-SINOVOIP repository",
              "Title block BPI-M2; WiFi sheet Rev1.1 dated Friday January23 2015; 11 PDF pages",
              "All11 pages extracted; title blocks, page2 boot-strap options, page5 PMIC notes and page11 WiFi sheet read; not a complete electrical review.",
              "Page5 PMIC/layout notes reference the 'A31s hardware design checklist', indicating an Allwinner A31s design, but no title block names the SoC. Page2 documents raw-NAND/eMMC/TF boot strap options; page11 lists U6 NC\\RTL8188EUS WiFi. PDF page count11 while sheet title blocks reference higher sheet numbers; completeness of sheet set unverified. Exact orderable MPNs unresolved.",
              "no-blanket-document-or-circuit-republication-grant"),
        paper("PAPER-RADXA-N10-DESIGN", "DOC-RADXA-N10-AD-SCHPRJ", ["PI0270"],
              "Radxa ROCK Pi N10 V1.3 native design set (Altium VC099/dalang plus PADS)",
              "Radxa Limited (radxa/hw-design repository)",
              "File names VC099_V13_20211125 and dalang-v1.3_20211125; commit 2022-06-19",
              "Altium .PrjPcb/.PrjPcbStructure text read: project lists 12 schematic sheets 01.SchDoc..12.SchDoc plus VC099_V13_20211125_Library.SchLib with 01.SchDoc as top document. The 12 SchDoc sheets, SchLib, PcbDoc and PADS .DSN/.pcb are byte-verified native binaries and were NOT parsed (no Altium/PADS toolchain here).",
              "Official maker native schematic/PCB set for ROCK Pi N10 V1.3 acquired and hash-verified; repository root carries MIT license (Radxa Limited 2022). No text layer of the binary sheets reviewed, no chip label, BOM, ERC/DRC or schematic-phase credit derived.",
              "Repository-root MIT license for these design files; no chip-manufacturer document grant"),
    ]

    platforms = {p["row_id"]: p for p in ledger["board_platforms"]}
    ledger["board_platforms"].append({
        "row_id": "PI0033", "family": "Banana Pi", "model": "BPI-M2",
        "primary_chip": "A31s", "chip_manufacturer": "Allwinner",
        "source_ids": ["DOC-BPI-M2-SCH"],
        "configuration_scope": "board-maker schematic PDF: page5 PMIC notes reference the A31s hardware design checklist; SoC not named in any title block; exact PCB revision, full ordercode, chip BOM and population unresolved",
        "exact_orderable_mpn_verified": False, "complete_chip_sourcing": False})
    for rid, sid, note in (
            ("PI0034", "DOC-BPI-M1-SCH",
             " maker schematic A20_Banana_Pi Rev1.4 corroborates Allwinner A20 with AXP209 PMU;"),
            ("PI0035", "DOC-BPI-M1P-SCH",
             " maker schematic (title BPi-M1-PRO, M1/M1+ LRADC1 identification note) corroborates Allwinner A20;")):
        record = platforms[rid]
        record["source_ids"].append(sid)
        record["configuration_scope"] = record["configuration_scope"].replace(
            "manufacturer model/platform description only;",
            "manufacturer model/platform description plus" + note)

    ledger["limitations"] += [
        "BPI-SINOVOIP/BPI-Schematics covers only BPI-M1/M1+/M2 of the92 Banana Pi catalogue entries; no other Banana model gained documentation from this intake.",
        "Orange Pi(67 entries) and FriendlyELEC NanoPi/ZeroPi(57) official hardware sources were not located on GitHub; those vendors distribute documents via their own sites/wikis outside the configured allowlist. No absence claim beyond GitHub search.",
        "radxa/hw-design contains ROCK Pi N10 design files only among the25 catalogue Radxa boards; native Altium/PADS binaries are byte-verified but unparsed, so no schematic-phase/ERC/DRC/BOM credit is derived.",
        "BPI-M2 SoC evidence is an in-document A31s checklist reference, not a title-block main-chip label; BPI-M1+ schematic title block reads BPi-M1-PRO and its model mapping relies on the repository path plus the in-document M1/M1+ identification note.",
    ]
    LEDGER.write_text(json.dumps(ledger, ensure_ascii=False, indent=1) + "\n")
    print(json.dumps({"sources_appended": len(entries), "papers_appended": 4,
                      "platform_records_added": ["PI0033"], "platform_records_extended": ["PI0034", "PI0035"],
                      "ledger_sources": len(ledger["sources"])}, indent=1))


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("fetch", "append"):
        print("usage: record_maker_hardware.py fetch|append", file=sys.stderr)
        sys.exit(2)
    try:
        fetch() if sys.argv[1] == "fetch" else append()
    except (ValueError, RuntimeError, FileNotFoundError, subprocess.TimeoutExpired) as error:
        print("intake incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
