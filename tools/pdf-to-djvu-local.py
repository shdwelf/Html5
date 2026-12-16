#!/usr/bin/env python3
"""pdf-to-djvu-local.py — local PDF -> DjVu converter for the sandbox batch loop.

Renders each page with PyMuPDF (MuPDF; no 6-MP decoded-image cap like the
bundled PDF.js policy), fits it onto a white 900x1350 DjVu page, classifies
text vs photo from sampled saturation/ink, encodes cjb2 (bitonal) or c44
(IW44 photo) per page, and bundles with djvm in 500-page chunks.

usage: pdf-to-djvu-local.py <input.pdf> <out.djvu>
env: CJB2/C44/DJVM encoder paths (default /tmp/djvbuild/*), PDF_DPI (default 150)
"""
import os, subprocess, sys, tempfile, shutil

sys.path.insert(0, "/tmp/pylibs")
import numpy as np
import pymupdf

CJB2 = os.environ.get("CJB2", "/tmp/djvbuild/cjb2")
C44 = os.environ.get("C44", "/tmp/djvbuild/c44")
DJVM = os.environ.get("DJVM", "/tmp/djvbuild/djvm")
DPI = int(os.environ.get("PDF_DPI", "150"))
PAGE_W, PAGE_H = 900, 1350
BOX_W, BOX_H = 760, 1150


def render_page(page):
    r = page.rect
    if r.width <= 0 or r.height <= 0:
        raise ValueError("bad page rect")
    zoom = min(BOX_W / r.width, BOX_H / r.height)
    zoom = max(0.5, min(zoom, 4.2))
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    if pix.n == 1:
        arr = np.repeat(arr, 3, axis=2)
    elif pix.n > 3:
        arr = arr[:, :, :3]
    canvas = np.full((PAGE_H, PAGE_W, 3), 255, dtype=np.uint8)
    y = (PAGE_H - pix.height) // 2
    x = (PAGE_W - pix.width) // 2
    canvas[y:y + pix.height, x:x + pix.width] = arr
    return canvas


def classify(canvas):
    s = canvas[::8, ::8].astype(np.uint16)
    mx = s.max(axis=2)
    mn = s.min(axis=2)
    sat = float((mx - mn).mean()) / 255.0
    gray = (s[:, :, 0] * 77 + s[:, :, 1] * 151 + s[:, :, 2] * 28) >> 8
    ink = 1.0 - float(gray.mean()) / 255.0
    return (sat < 0.02) and (ink < 0.20), sat, ink


def write_ppm(path, canvas):
    with open(path, "wb") as f:
        f.write(f"P6\n{PAGE_W} {PAGE_H}\n255\n".encode())
        f.write(canvas.tobytes())


def write_pbm(path, canvas):
    gray = ((canvas[:, :, 0].astype(np.uint16) * 77 +
             canvas[:, :, 1].astype(np.uint16) * 151 +
             canvas[:, :, 2].astype(np.uint16) * 28) >> 8).astype(np.uint8)
    bits = gray < 200  # ~78% threshold; True = black pixel
    packed = np.packbits(bits, axis=1)
    with open(path, "wb") as f:
        f.write(f"P4\n{PAGE_W} {PAGE_H}\n".encode())
        f.write(packed.tobytes())


def main():
    src, out = sys.argv[1], sys.argv[2]
    in_bytes = os.path.getsize(src)
    doc = pymupdf.open(src)
    if doc.needs_pass:
        print("FAIL encrypted/password PDF — skipped")
        return 5
    count = doc.page_count
    if count < 1 or count > 20000:
        print(f"FAIL page count {count} out of range")
        return 5
    tmp = tempfile.mkdtemp(prefix="pdf2djvu-")
    djv = os.path.join(tmp, "pages")
    os.makedirs(djv)
    text_pages = photo_pages = 0
    try:
        for i in range(count):
            canvas = render_page(doc.load_page(i))
            is_text, sat, ink = classify(canvas)
            dst = os.path.join(djv, f"page_{i + 1:05d}.djvu")
            if is_text:
                pbm = os.path.join(tmp, f"cur_{i}.pbm")
                write_pbm(pbm, canvas)
                subprocess.run([CJB2, "-lossy", pbm, dst], check=True, capture_output=True)
                os.unlink(pbm)
                text_pages += 1
            else:
                ppm = os.path.join(tmp, f"cur_{i}.ppm")
                write_ppm(ppm, canvas)
                subprocess.run([C44, "-slice", "74+11", "-dpi", str(DPI), ppm, dst],
                               check=True, capture_output=True)
                os.unlink(ppm)
                photo_pages += 1
            if (i + 1) % 50 == 0:
                print(f"[enc] page {i + 1}/{count}", flush=True)
        seq = [os.path.join(djv, f"page_{i:05d}.djvu") for i in range(1, count + 1)]
        parts = []
        for off in range(0, len(seq), 500):
            part = os.path.join(tmp, f"part_{len(parts):03d}.djvu")
            subprocess.run([DJVM, "-c", part, *seq[off:off + 500]], check=True, capture_output=True)
            parts.append(part)
        if len(parts) == 1:
            shutil.copy(parts[0], out)
        else:
            subprocess.run([DJVM, "-c", out, *parts], check=True, capture_output=True)
    finally:
        doc.close()
        shutil.rmtree(tmp, ignore_errors=True)
    sz = os.path.getsize(out)
    print(f"RESULT pages={count} text={text_pages} photo={photo_pages} "
          f"outBytes={sz} ratio={in_bytes / sz:.2f}x")
    return 0


if __name__ == "__main__":
    sys.exit(main())
