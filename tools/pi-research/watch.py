#!/usr/bin/env python3
"""Local ledger projection watcher for an existing reconnectable Screen session.

No web searches, sellers, orders, uploads, connected apps or Git writes. A change
in source bytes only recomputes honest local coverage; it is not new research.
"""
import argparse
import hashlib
import json
from pathlib import Path
import time

from core import load_inputs, project

ROOT = Path(__file__).resolve().parents[2]
INPUTS = ("pi-hardware-catalogue.csv", "pi-price-evidence.json", "pi-design-evidence.json")


def progress(root):
    rows, ledger, design = load_inputs(root)
    x = project(rows, ledger, design)
    row_coverage = [{k: r[k] for k in ("row_id", "family", "model", "offer_or_lead_count", "check_count",
                    "new_research_status", "used_refurbished_research_status", "new_independent_queries",
                    "used_refurbished_independent_queries", "new_primary_product_checks", "used_refurbished_primary_product_checks",
                    "new_eligible_offer_count", "used_refurbished_eligible_offer_count", "design_status")}
                    for r in x["comparison"]]
    return {"watcher_kind": "local-ledger-projection-only-not-autonomous-web-research",
            "reference_date": ledger["reference_date"], "counts": x["counts"], "row_coverage": row_coverage}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--interval", type=float, default=3)
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args()
    if args.interval < 1:
        parser.error("minimum interval is1 second")
    out = args.out or args.root / ".cache/pi-prices/progress.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    last = None
    try:
        while True:
            try:
                fingerprint = hashlib.sha256(b"".join((args.root / "docs/catalogues" / p).read_bytes() for p in INPUTS)).hexdigest()
                if fingerprint != last:
                    result = progress(args.root)
                    result["input_fingerprint_sha256"] = fingerprint
                    temp = out.with_name(out.name + ".tmp")
                    temp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
                    temp.replace(out)
                    print(json.dumps(result["counts"]), flush=True)
                    last = fingerprint
            except (OSError, ValueError) as error:
                if args.once:
                    raise
                print(type(error).__name__, str(error), flush=True)
            if args.once:
                return
            time.sleep(args.interval)
    except KeyboardInterrupt:
        print("Local ledger watcher stopped; no network worker was running.", flush=True)


if __name__ == "__main__":
    main()
