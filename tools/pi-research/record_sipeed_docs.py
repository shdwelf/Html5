#!/usr/bin/env python3
"""One-shot auditable intake: official Sipeed wiki hardware pages for 7 rows.

Markdown text pages only; no schematic/firmware download, no execution. The
policy validator enforces one source ID per (repository, path), and the
pre-existing DOC-LICHEE-* entries already pin exactly these blobs, so this
intake re-verifies the pins and upgrades the existing entries: adds the
reviewed paper records, extends platform configuration scope and records the
coverage limitation. Not a chip-manufacturer authentication, stock check or
BOM.
"""
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/pi-research"))
import component_sources as cs  # noqa: E402

LEDGER = ROOT / "docs/catalogues/pi-component-evidence.json"
CACHE = ROOT / ".cache/pi-components/sources"
REVIEW_DATE = "2026-12-09"
REPO = "sipeed/sipeed_wiki"
COMMIT = "70d8b083ca057c4d8c4f82350b49237333a68d88"
ROOT_TREE = "bec581136a57e9297915f7e3ffdc723b5806d88a"
AUTHORITY = "board-maker-repository-not-chip-manufacturer-authentication"

PAGES = [
    ("DOC-LICHEE-ZERO", "docs/hardware/en/lichee/Zero/Zero.md", "PI0274"),
    ("DOC-LICHEE-NANO", "docs/hardware/en/lichee/Nano/Nano.md", "PI0275"),
    ("DOC-LICHEE-RV-NANO", "docs/hardware/en/lichee/RV_Nano/1_intro.md", "PI0276"),
    ("DOC-LONGAN-3H", "docs/hardware/en/longan/h618/lpi3h/1_intro.md", "PI0277"),
    ("DOC-LICHEE-RV", "docs/hardware/en/lichee/RV/RV.md", "PI0278"),
    ("DOC-LICHEE-4A", "docs/hardware/en/lichee/th1520/lpi4a/1_intro.md", "PI0279"),
    ("DOC-LICHEE-ZEROPLUS", "docs/hardware/en/lichee/ZeroPlus/ZeroPlus.md", "PI0280"),
]


def fetch():
    cobj = cs.github_json(f"repos/{REPO}/git/commits/{COMMIT}")
    if cobj.get("sha") != COMMIT or cobj.get("tree", {}).get("sha") != ROOT_TREE:
        raise ValueError("commit/root mismatch")
    tree = cs.github_json(f"repos/{REPO}/git/trees/{ROOT_TREE}?recursive=1")
    if tree.get("truncated") is not False:
        raise ValueError("truncated tree; cannot establish complete membership")
    index = {c["path"]: c for c in tree["tree"] if c["type"] == "blob"}
    entries = []
    for sid, path, _ in PAGES:
        node = index.get(path)
        if node is None or node.get("mode") != "100644":
            raise ValueError("missing page node " + path)
        entries.append({"id": sid, "kind": "github-blob", "repository": REPO, "commit": COMMIT,
                        "tree_sha": ROOT_TREE, "path": path, "git_blob_sha1": node["sha"],
                        "bytes": node["size"], "document_kind": "board-documentation"})
    results = cs.acquire(entries, CACHE, fetch=True, verify_pins=True)
    sha = {r["id"]: r["sha256"] for r in results}
    (ROOT / ".cache/pi-components/sipeed-docs-intake.json").write_text(json.dumps(
        {"entries": entries, "commit_date": cobj["committer"]["date"], "sha256": sha}, indent=1) + "\n")
    print(json.dumps({"acquired": len(results), "bytes": sum(r["bytes"] for r in results),
                      "commit_date": cobj["committer"]["date"], "sha256": sha}, indent=1))


FINDINGS = {
    "DOC-LICHEE-ZERO": ("LicheePi Zero official hardware page", "Sipeed wiki (official maker documentation)",
        "Page as pinned 2026-11-17; Chinese/English mixed",
        "Full markdown page read.",
        "States the board is designed on Allwinner V3s (ARM Cortex-A7 up to1.2GHz) with integrated 64MB DRAM; board section lists 40P RGB LCD, SDIO x2, 100M Ethernet with EPHY, OTG USB and MIPI CSI. Exact orderable MPNs/board revision unresolved.",
        ["PI0274"]),
    "DOC-LICHEE-NANO": ("LicheePi Nano official hardware page", "Sipeed wiki (official maker documentation)",
        "Page as pinned 2026-11-17; Chinese/English mixed",
        "Full markdown page read.",
        "States the board is designed on Allwinner F1C100s (ARM926EJS, 408MHz nominal/600MHz overclock note) with SIP 32MB DDR1 and onboard 16MB NOR flash; TV-out, SDIO, 3xTWI/UART. Exact orderable MPNs/board revision unresolved.",
        ["PI0275"]),
    "DOC-LICHEE-RV-NANO": ("LicheeRV Nano official hardware page", "Sipeed wiki (official maker documentation)",
        "Page as pinned 2026-11-17",
        "Full markdown page read.",
        "Specifications table names SOPHGO SG2002: major core 1GHz RISC-V C906 or ARM A53 selectable, minor 700MHz C906, 8051 low-power core, 1TOPS INT8 NPU, integrated 256MB DDR3; E/W suffixes differ for RJ45/WiFi6+BLE5.4. Suffix/assembly of the catalogue entry unresolved.",
        ["PI0276"]),
    "DOC-LONGAN-3H": ("LonganPi 3H official board introduction", "Sipeed wiki (official maker documentation)",
        "Page v1.0 dated 2023-12-08 as shown",
        "Full markdown page read.",
        "States LonganPi 3H is based on the Longan Module 3H core board with Allwinner H618 (quad Cortex-A53 @1.5GHz) and up to 4GB 64-bit LPDDR4, HDMI 4K, GbE, onboard WiFi6/BT. Module-versus-board assembly and exact orderable MPNs unresolved.",
        ["PI0277"]),
    "DOC-LICHEE-RV": ("Lichee RV (Nezha CM) official hardware page", "Sipeed wiki (official maker documentation)",
        "Page as pinned 2026-11-17",
        "Full markdown page read.",
        "States Lichee RV / Nezha CM compute module uses Allwinner D1 (T-Head XuanTie C906) up to 1GHz with 512MB DDR3, two M.2 B-key 67-pin connectors, 4-layer PCB; Dock/Panel carriers list 1GB RAM variants. Catalogue entry's exact carrier/assembly unresolved.",
        ["PI0278"]),
    "DOC-LICHEE-4A": ("LicheePi 4A official board introduction", "Sipeed wiki (official maker documentation)",
        "Page v1.1 dated 2023-07-21 as shown",
        "Full markdown page read.",
        "States LicheePi 4A is built on the Lichee Module 4A with T-Head TH1520 (4xC910 @1.85GHz RV64GCV, 4TOPS NPU), up to 16GB LPDDR4X and 128GB eMMC. Module-mounted SoC consistent with the catalogue label; exact module/board revision and orderable MPNs unresolved.",
        ["PI0279"]),
    "DOC-LICHEE-ZEROPLUS": ("LicheePi Zero Plus official hardware page", "Sipeed wiki (official maker documentation)",
        "Page as pinned 2026-11-17; Chinese/English mixed",
        "Full markdown page read.",
        "States the core board is designed on Allwinner S3 (ARM Cortex-A7 1.2GHz, described as V3s upgrade) with SIP 128MB DDR3, dual NGFF M.2 B-key 134-pin routing and optional SPI NOR/SD NAND/eMMC storage. Exact orderable MPNs/population unresolved.",
        ["PI0280"]),
}


def append():
    intake = json.loads((ROOT / ".cache/pi-components/sipeed-docs-intake.json").read_text())
    ledger = json.loads(LEDGER.read_text())
    rows = {sid: row for sid, _, row in PAGES}
    sources = {s["id"]: s for s in ledger["sources"]}
    # Idempotence: this intake adds no new source IDs (policy enforces one ID
    # per repository+path); it fails only on pin drift, so the one-policy-path
    # check is the ledger re-validating on every build.
    for e in intake["entries"]:
        existing = sources.get(e["id"])
        if existing is None:
            raise ValueError("expected pre-existing source " + e["id"])
        for field in ("commit", "tree_sha", "path", "git_blob_sha1", "bytes"):
            if existing[field] != e[field]:
                raise ValueError("pin drift on " + e["id"] + "." + field)
        if existing.get("sha256") != intake["sha256"][e["id"]]:
            raise ValueError("sha256 drift on " + e["id"])
    known_papers = {p["id"] for p in ledger["papers"]}
    for e in intake["entries"]:
        title, author, revision, scope, finding, row_ids = FINDINGS[e["id"]]
        paper_id = "PAPER-SIPEED-" + e["id"][11:]
        if paper_id in known_papers:
            raise ValueError("intake already applied; refusing duplicate append")
        ledger["papers"].append({
            "id": paper_id, "source_id": e["id"], "title": title,
            "manufacturer_or_author": author, "document_kind": "board-documentation",
            "revision_as_seen": revision, "catalogue_row_ids": row_ids, "review_scope": scope,
            "finding": finding, "rights_status": "no-blanket-document-or-circuit-republication-grant",
            "document_and_board_revision_matched": False, "complete_electrical_review": False,
            "review_status": "selected-content-reviewed"})
    platforms = {p["row_id"]: p for p in ledger["board_platforms"]}
    for sid, _, rid in PAGES:
        record = platforms[rid]
        if sid not in record["source_ids"]:
            record["source_ids"].append(sid)
        record["configuration_scope"] = record["configuration_scope"].replace(
            "manufacturer model/platform description only;",
            "manufacturer model/platform description plus official Sipeed wiki hardware page corroboration;")
    note = ("Sipeed official wiki hardware pages corroborate the 7 Lichee/Longan platform "
            "labels (V3s, F1C100s, SG2002, H618, D1, TH1520, S3); schematic PDFs themselves are "
            "served from dl.sipeed.com outside the configured allowlist and remain unacquired. "
            "Wiki pages are maker documentation, not chip-manufacturer authentication.")
    if note not in ledger["limitations"]:
        ledger["limitations"].append(note)
    LEDGER.write_text(json.dumps(ledger, ensure_ascii=False, indent=1) + "\n")
    print(json.dumps({"sources_reverified": len(intake["entries"]), "papers_appended": 7,
                      "platform_records_extended": sorted(rows.values()),
                      "ledger_sources": len(ledger["sources"])}, indent=1))


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("fetch", "append"):
        print("usage: record_sipeed_docs.py fetch|append", file=sys.stderr)
        sys.exit(2)
    try:
        fetch() if sys.argv[1] == "fetch" else append()
    except (ValueError, RuntimeError, FileNotFoundError, subprocess.TimeoutExpired) as error:
        print("intake incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
