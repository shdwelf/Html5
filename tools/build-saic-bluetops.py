#!/usr/bin/env python3
"""build-saic-bluetops.py — derive KML + awards.csv + saic-bluetops.xdc from saic-bluetops.html.

Reads the SEED array between /*SEED-BEGIN*/ and /*SEED-END*/ markers in the
single-file app, then:
  1. writes saic-bluetops.kml  (Document, Folder per agency, ExtendedData per Placemark)
  2. writes saic-bluetops-awards.csv (bluetops schema register)
  3. zips saic-bluetops.xdc = manifest.toml + index.html + awards.csv (DEFLATE)
"""
import csv, json, re, sys, zipfile
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / "saic-bluetops.html"
KML = ROOT / "saic-bluetops.kml"
CSV_OUT = ROOT / "saic-bluetops-awards.csv"
SOURCES_CSV = ROOT / "saic-bluetops-sources.csv"
XDC = ROOT / "saic-bluetops.xdc"

CENT = {  # state centroids, kept in sync with the app's CENT table
    "AL": (32.8, -86.8), "AK": (64.0, -152.0), "AZ": (34.3, -111.7), "AR": (34.9, -92.4),
    "CA": (37.2, -119.5), "CO": (39.0, -105.5), "CT": (41.6, -72.7), "DE": (39.0, -75.5),
    "DC": (38.9, -77.03), "FL": (28.6, -82.4), "GA": (32.7, -83.4), "HI": (20.8, -156.3),
    "ID": (44.4, -114.6), "IL": (40.1, -89.2), "IN": (39.9, -86.3), "IA": (42.1, -93.5),
    "KS": (38.5, -98.4), "KY": (37.5, -85.3), "LA": (31.0, -92.0), "ME": (45.4, -69.2),
    "MD": (39.0, -76.7), "MA": (42.3, -72.0), "MI": (44.3, -85.4), "MN": (46.3, -94.3),
    "MS": (32.7, -89.7), "MO": (38.4, -92.5), "MT": (47.0, -110.0), "NE": (41.5, -99.8),
    "NV": (39.5, -117.0), "NH": (43.7, -71.6), "NJ": (40.1, -74.7), "NM": (34.4, -106.1),
    "NY": (42.9, -75.5), "NC": (35.5, -79.4), "ND": (47.5, -100.5), "OH": (40.3, -82.8),
    "OK": (35.6, -97.5), "OR": (44.1, -120.6), "PA": (40.9, -77.8), "RI": (41.7, -71.5),
    "SC": (33.9, -81.0), "SD": (44.4, -100.2), "TN": (35.9, -86.3), "TX": (31.4, -99.3),
    "UT": (39.3, -111.7), "VT": (44.1, -72.7), "VA": (37.5, -78.6), "WA": (47.4, -120.5),
    "WV": (38.6, -80.6), "WI": (44.6, -90.0), "WY": (43.0, -107.6),
}

def load_block(marker, name):
    text = HTML.read_text(encoding="utf-8")
    m = re.search(r"/\*" + marker + r"\*/\s*const \w+=(\[.*?\]);\s*/\*" + marker.replace("-BEGIN", "-END") + r"\*/", text, re.S)
    if not m:
        sys.exit(marker + " not found in " + str(HTML))
    # block is a JS literal (unquoted keys) — evaluate via node for fidelity
    import subprocess
    js = "const X=" + m.group(1) + ";console.log(JSON.stringify(X));"
    out = subprocess.run(["node", "-e", js], check=True, capture_output=True, text=True)
    return json.loads(out.stdout)

def load_seed():
    return load_block("SEED-BEGIN", "SEED")

def grade_of(r):
    has_piid = bool(r.get("piid"))
    has_amt = isinstance(r.get("amount"), (int, float)) and (r.get("amount") or 0) > 0
    has_date = bool(r.get("date"))
    has_feed = bool(r.get("source")) and (
        bool(r.get("evidence"))
        or re.search(r"fedbizopps|sam|war\.gov|defense|usaspending|bluetops", r["source"], re.I))
    if has_piid and has_amt and has_date and has_feed:
        return "A"
    if has_piid or r.get("evidence"):
        return "B"
    return "C"

def build_kml(rows):
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',
           '<name>SAIC Bluetops Atlas</name>',
           '<description>Award-level register (bluetops schema). Built by tools/build-saic-bluetops.py</description>']
    agencies = sorted({r.get("agency") or "(unknown)" for r in rows})
    for ag in agencies:
        out.append(f"<Folder><name>{escape(ag)}</name>")
        for r in rows:
            if (r.get("agency") or "(unknown)") != ag:
                continue
            lat, lon = r.get("lat"), r.get("lon")
            if (lat is None or lon is None) and r.get("state") in CENT:
                lat, lon = CENT[r["state"]]
            if lat is None or lon is None:
                continue
            data = "".join(
                f'<Data name="{k}"><value>{escape(str(v))}</value></Data>'
                for k, v in [("kind", r.get("kind")), ("fsc", r.get("fsc")),
                             ("contractor", r.get("contractor")), ("piid", r.get("piid")),
                             ("amount", r.get("amount")), ("date", r.get("date")),
                             ("pop", r.get("pop")), ("agency", r.get("agency")),
                             ("grade", r.get("grade") or grade_of(r)),
                             ("source", r.get("source")), ("evidence", r.get("evidence"))]
                if v not in (None, ""))
            out.append(
                f"<Placemark><name>{escape(r.get('title') or '(untitled)')}</name>"
                f"<description>{escape((r.get('contractor') or '') + ' — ' + (r.get('piid') or 'no PIID'))}</description>"
                f"<ExtendedData>{data}</ExtendedData>"
                f"<Point><coordinates>{lon},{lat},0</coordinates></Point></Placemark>")
        out.append("</Folder>")
    out.append("</Document></kml>")
    return "\n".join(out) + "\n"

def build_csv(rows):
    cols = ["key", "kind", "fsc", "contractor", "title", "piid", "amount", "date", "pop",
            "agency", "office", "source", "posted", "state", "grade", "evidence", "notes", "flags"]
    import io
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(cols)
    for r in rows:
        r = dict(r)
        r.setdefault("key", (r.get("piid") or r.get("title") or "?") + "|" + (r.get("date") or "nodate"))
        r.setdefault("grade", grade_of(r))
        w.writerow([r.get(c, "") if r.get(c) is not None else "" for c in cols])
    return buf.getvalue()

def main():
    rows = load_seed()
    sources = load_block("SOURCES-BEGIN", "SOURCES")
    KML.write_text(build_kml(rows), encoding="utf-8")
    CSV_OUT.write_text(build_csv(rows), encoding="utf-8")
    import io
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["name", "type", "idx", "url", "status", "note", "checked"])
    for s in sources:
        s = dict(s)
        s.setdefault("checked", "2026-11-17")
        w.writerow([s.get(c, "") for c in ["name", "type", "idx", "url", "status", "note", "checked"]])
    SOURCES_CSV.write_text(buf.getvalue(), encoding="utf-8")
    manifest = ('name = "SAIC Bluetops Atlas"\n'
                'source_code_url = "https://github.com/shdwelf/Html5"\n')
    with zipfile.ZipFile(XDC, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.toml", manifest)
        z.write(HTML, "index.html")
        z.write(CSV_OUT, "awards.csv")
        z.write(SOURCES_CSV, "sources.csv")
    print(f"rows={len(rows)} gradesA={sum(1 for r in rows if grade_of(r)=='A')} "
          f"B={sum(1 for r in rows if grade_of(r)=='B')} C={sum(1 for r in rows if grade_of(r)=='C')} "
          f"sources={len(sources)}")
    print(f"wrote {KML.name}, {CSV_OUT.name}, {SOURCES_CSV.name}, {XDC.name} ({XDC.stat().st_size} bytes)")

if __name__ == "__main__":
    main()
