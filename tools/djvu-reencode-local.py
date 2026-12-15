#!/usr/bin/env python3
"""djvu-reencode-local.py — shrink an existing (naive/large) DjVu via the
sandbox matrix-zoom pipeline: decode each page with ddjvu, fit onto the same
white 900x1350 canvas used by tools/pdf-to-djvu-local.py, classify text vs
photo, re-encode cjb2 (bitonal) or c44 (IW44) per page, bundle with djvm in
500-page chunks.

NOTE: this drops any OCR text layer in the source (output is image-only).

usage: djvu-reencode-local.py <input.djvu> <out.djvu>
env: DDJVU/CJB2/C44/DJVM paths (default /tmp/djvbuild/*), PDF_DPI (default 150)
"""
import os, re, subprocess, sys, tempfile, shutil

sys.path.insert(0, "/tmp/pylibs")
import numpy as np

DDJVU = os.environ.get("DDJVU", "/tmp/djvbuild/ddjvu")
CJB2 = os.environ.get("CJB2", "/tmp/djvbuild/cjb2")
C44 = os.environ.get("C44", "/tmp/djvbuild/c44")
DJVM = os.environ.get("DJVM", "/tmp/djvbuild/djvm")
DPI = int(os.environ.get("PDF_DPI", "150"))
PAGE_W, PAGE_H = 900, 1350
BOX_W, BOX_H = 760, 1150


def page_count(src):
    out = subprocess.run([DJVM, "-l", src], capture_output=True, text=True)
    # lines look like: "169393   PAGE #1     p0"
    ids = re.findall(r"(?im)^\s*\d+\s+PAGE\s+#\d+", out.stdout)
    if not ids:
        raise RuntimeError("cannot list pages: " + out.stdout[:400] + out.stderr[:400])
    return len(ids)


def read_ppm(path):
    with open(path, "rb") as f:
        magic = f.readline().strip()
        if magic not in (b"P6", b"P5"):
            raise ValueError("unexpected raster " + magic.decode())
        dims = f.readline()
        while dims.startswith(b"#"):
            dims = f.readline()
        w, h = map(int, dims.split())
        maxv = int(f.readline())
        data = np.frombuffer(f.read(), dtype=np.uint8)
    if magic == b"P6":
        arr = data.reshape(h, w, 3)
    else:
        arr = np.repeat(data.reshape(h, w, 1), 3, axis=2)
    return arr, w, h


def decode_page(src, page_no, tmp, tag):
    ppm = os.path.join(tmp, f"dec_{tag}.ppm")
    # cap decoded raster at 1800x2700 (aspect preserved) to bound memory/time
    subprocess.run([DDJVU, "-format=ppm", f"-size=1800x2700",
                    f"-page={page_no}", src, ppm],
                   check=True, capture_output=True)
    arr, w, h = read_ppm(ppm)
    os.unlink(ppm)
    zoom = min(BOX_W / w, BOX_H / h)
    zoom = max(0.25, min(zoom, 4.2))
    if abs(zoom - 1.0) > 1e-3:
        # nearest-neighbour via numpy indexing (avoids cv2/PIL dependency)
        nw, nh = max(1, int(round(w * zoom))), max(1, int(round(h * zoom)))
        ys = (np.arange(nh) / zoom).astype(np.int64).clip(0, h - 1)
        xs = (np.arange(nw) / zoom).astype(np.int64).clip(0, w - 1)
        arr = arr[ys][:, xs]
        h, w = nh, nw
    canvas = np.full((PAGE_H, PAGE_W, 3), 255, dtype=np.uint8)
    y = max(0, (PAGE_H - h) // 2)
    x = max(0, (PAGE_W - w) // 2)
    canvas[y:y + h, x:x + w] = arr[:PAGE_H, :PAGE_W]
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
    bits = gray < 200
    packed = np.packbits(bits, axis=1)
    with open(path, "wb") as f:
        f.write(f"P4\n{PAGE_W} {PAGE_H}\n".encode())
        f.write(packed.tobytes())


def main():
    src, out = sys.argv[1], sys.argv[2]
    in_bytes = os.path.getsize(src)
    count = page_count(src)
    if count < 1 or count > 20000:
        print(f"FAIL page count {count} out of range")
        return 5
    tmp = tempfile.mkdtemp(prefix="djvu-reenc-")
    djv = os.path.join(tmp, "pages")
    os.makedirs(djv)
    text_pages = photo_pages = 0
    try:
        for i in range(count):
            canvas = decode_page(src, i + 1, tmp, str(i))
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
        shutil.rmtree(tmp, ignore_errors=True)
    sz = os.path.getsize(out)
    print(f"RESULT pages={count} text={text_pages} photo={photo_pages} "
          f"outBytes={sz} ratio={in_bytes / sz:.2f}x")
    return 0


if __name__ == "__main__":
    sys.exit(main())
