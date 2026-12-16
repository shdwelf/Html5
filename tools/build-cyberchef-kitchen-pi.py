#!/usr/bin/env python3
"""Regenerate CyberChef Kitchen Pi-sourcing artifacts (BOM CSV + .xdc webxdc bundle)
from the PARTS/CONNECTIONS blocks embedded in cyberchef-kitchen-pi.html. Requires node."""
import csv, json, re, subprocess, sys, zipfile, io
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / "cyberchef-kitchen-pi.html"
CSV_OUT = ROOT / "docs" / "catalogues" / "cyberchef-kitchen-pi-bom.csv"
XDC = ROOT / "cyberchef-kitchen-pi.xdc"


def load_block(begin, end):
    text = HTML.read_text(encoding="utf-8")
    m = re.search(r"/\*" + begin + r"\*/\s*const \w+=(\[.*?\]);\s*/\*" + end + r"\*/", text, re.S)
    if not m:
        sys.exit(begin + " markers not found in " + str(HTML))
    out = subprocess.run(
        ["node", "-e", "const X=" + m.group(1) + ";console.log(JSON.stringify(X));"],
        check=True, capture_output=True, text=True)
    return json.loads(out.stdout)


def build_csv(rows):
    buf = io.StringIO()
    w = csv.writer(buf)
    cols = ["ref", "tier", "cat", "item", "qty", "spec", "ev", "src", "note", "checked"]
    w.writerow(cols)
    for r in rows:
        r = dict(r)
        r.setdefault("checked", "2026-11-17")
        w.writerow([r.get(c, "") for c in cols])
    return buf.getvalue()


def main():
    parts = load_block("PARTS-BEGIN", "PARTS-END")
    conns = load_block("CONNS-BEGIN", "CONNS-END")
    CSV_OUT.parent.mkdir(parents=True, exist_ok=True)
    CSV_OUT.write_text(build_csv(parts), encoding="utf-8")
    manifest = ('name = "CyberChef Kitchen — Pi sourcing"\n'
                'source_code_url = "https://github.com/shdwelf/Html5"\n')
    with zipfile.ZipFile(XDC, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.toml", manifest)
        z.write(HTML, "index.html")
        z.write(CSV_OUT, "bom.csv")
    by_ev = {}
    for p in parts:
        by_ev[p["ev"]] = by_ev.get(p["ev"], 0) + 1
    print(f"parts={len(parts)} connections={len(conns)} evidence={by_ev}")
    print(f"wrote {CSV_OUT}, {XDC.name} ({XDC.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
