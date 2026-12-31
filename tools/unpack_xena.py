#!/usr/bin/env python3
"""Unpack .xena: restore originals, emit PNG for raster, collate an index."""
import argparse, base64, csv, hashlib, pathlib, subprocess, xml.etree.ElementTree as ET

IMG = {".bmp", ".gif", ".jpg", ".jpeg", ".tif", ".tiff", ".webp", ".ico"}

def unpack(xena: pathlib.Path, out: pathlib.Path, rows: list, do_png: bool):
    for _, el in ET.iterparse(xena, events=("end",)):
        if el.tag.split("}")[-1] not in ("Original", "Normalised"):
            continue
        name = el.get("FileName") or f"{xena.stem}_{len(rows)}.bin"
        raw = base64.b64decode("".join((el.text or "").split()))
        if not raw:
            continue
        dest = out / pathlib.Path(name).name
        dest.write_bytes(raw)
        digest = hashlib.sha256(raw).hexdigest()
        row = {"xena": xena.name, "kind": el.tag.split("}")[-1], "file": dest.name,
               "bytes": len(raw), "sha256": digest, "png": ""}
        if do_png and dest.suffix.lower() in IMG:
            png = dest.with_suffix(".png")
            if subprocess.run(["magick", str(dest), str(png)], capture_output=True).returncode == 0:
                row["png"] = png.name
        rows.append(row)
        el.clear()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("indir"); ap.add_argument("outdir")
    ap.add_argument("--png", action="store_true", help="convert raster to PNG via ImageMagick")
    a = ap.parse_args()
    out = pathlib.Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
    rows = []
    for x in sorted(pathlib.Path(a.indir).rglob("*.xena")):
        try: unpack(x, out, rows, a.png)
        except ET.ParseError as e: print("skip", x, e)
    with (out / "INDEX.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["xena","kind","file","bytes","sha256","png"]); w.writeheader(); w.writerows(rows)
    text = [r for r in rows if r["kind"] == "Original" and pathlib.Path(r["file"]).suffix.lower() in {".txt",".md",".sh",".py",".bas",".bat",".c",".h"}]
    with (out / "COLLATED.md").open("w") as f:
        for r in text:
            f.write(f"\n\n## {r['file']}\n\n```\n{(out / r['file']).read_text(errors='replace')}\n```\n")
    print(f"{len(rows)} payloads, {sum(1 for r in rows if r['png'])} PNG, {len(text)} text/script files")

if __name__ == "__main__":
    main()