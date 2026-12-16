#!/usr/bin/env python3
"""Regenerate inteldesk artifacts (captures CSV + inteldesk.xdc webxdc bundle)
from the CAPTURES block embedded in inteldesk.html. Requires node (block is a JS literal)."""
import csv, json, re, subprocess, sys, zipfile, io
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / "inteldesk.html"
CSV_OUT = ROOT / "inteldesk-captures.csv"
XDC = ROOT / "inteldesk.xdc"


def load_captures():
    text = HTML.read_text(encoding="utf-8")
    m = re.search(r"/\*CAPTURES-BEGIN\*/\s*const \w+=(\[.*?\]);\s*/\*CAPTURES-END\*/", text, re.S)
    if not m:
        sys.exit("CAPTURES markers not found in " + str(HTML))
    out = subprocess.run(
        ["node", "-e", "const X=" + m.group(1) + ";console.log(JSON.stringify(X));"],
        check=True, capture_output=True, text=True)
    return json.loads(out.stdout)


def build_csv(rows):
    buf = io.StringIO()
    w = csv.writer(buf)
    cols = ["path", "ts", "code", "mime", "bytes", "url", "note", "checked"]
    w.writerow(cols)
    for r in rows:
        r = dict(r)
        r.setdefault("checked", "2026-11-17")
        w.writerow([r.get(c, "") for c in cols])
    return buf.getvalue()


def main():
    rows = load_captures()
    CSV_OUT.write_text(build_csv(rows), encoding="utf-8")
    manifest = ('name = "Inteldesk Archive Register"\n'
                'source_code_url = "https://github.com/shdwelf/Html5"\n')
    with zipfile.ZipFile(XDC, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.toml", manifest)
        z.write(HTML, "index.html")
        z.write(CSV_OUT, "captures.csv")
    ok200 = sum(1 for r in rows if r["code"] == 200)
    ok301 = sum(1 for r in rows if r["code"] == 301)
    ok404 = sum(1 for r in rows if r["code"] == 404)
    print(f"captures={len(rows)} http200={ok200} 301={ok301} 404={ok404}")
    print(f"wrote {CSV_OUT.name}, {XDC.name} ({XDC.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
