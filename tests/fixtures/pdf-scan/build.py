#!/usr/bin/env python3
"""ORIGINAL synthetic pixels, never an acquired book. Dev-only Pillow 11.3.0.

JPEG 2000 >6 MP plus a real MMR/JBIG2 one-bit soft mask. No native encoder
executable or input download. Checked-in compressed fixtures keep CI local.
"""
from io import BytesIO
from pathlib import Path
import hashlib
import json
import struct
from PIL import Image, ImageDraw, features

ROOT = Path(__file__).resolve().parent
WIDTH, HEIGHT = 3073, 2305  # Odd row width exercises packed-mask byte padding.
image = Image.new("RGB", (WIDTH, HEIGHT), (235, 235, 225))
draw = ImageDraw.Draw(image)
draw.rectangle((20, 20, WIDTH - 21, HEIGHT - 21), outline=(15, 15, 15), width=20)
for box, color in [
    ((80, 80, 600, 600), (210, 30, 40)),
    ((WIDTH - 601, 80, WIDTH - 81, 600), (25, 150, 50)),
    ((80, HEIGHT - 601, 600, HEIGHT - 81), (25, 70, 210)),
    ((WIDTH - 601, HEIGHT - 601, WIDTH - 81, HEIGHT - 81), (170, 40, 180)),
]:
    draw.rectangle(box, fill=color)
image.save(ROOT / "corners.jp2", format="JPEG2000", irreversible=False, num_resolutions=6)
mask = Image.new("1", (WIDTH, HEIGHT), 255)
ImageDraw.Draw(mask).rectangle((WIDTH * 2 // 5, HEIGHT * 2 // 5, WIDTH * 3 // 5, HEIGHT * 3 // 5), fill=0)
buffer = BytesIO()
# TIFF black-is-zero polarity is not carried by the raw MMR strip. Invert the
# authored alpha map before wrapping that strip as a PDF/JBIG2 gray soft mask.
mask = Image.eval(mask, lambda value: 255 - value)
mask.save(buffer, format="TIFF", compression="group4", strip_size=((WIDTH + 7) // 8) * HEIGHT)
with Image.open(BytesIO(buffer.getvalue())) as tiff:
    offsets, counts = tiff.tag_v2[273], tiff.tag_v2[279]
    if len(offsets) != 1:
        raise ValueError("Expected exactly one original MMR strip")
    mmr = buffer.getvalue()[offsets[0]:offsets[0] + counts[0]]

def segment(number, kind, page, data):
    return struct.pack(">IBBBI", number, kind, 0, page, len(data)) + data

page_info = struct.pack(">IIIIBH", WIDTH, HEIGHT, 150, 150, 0, 0)
region = struct.pack(">IIIIBB", WIDTH, HEIGHT, 0, 0, 0, 1) + mmr
jbig2 = segment(1, 48, 1, page_info) + segment(2, 38, 1, region) + segment(3, 49, 1, b"") + segment(4, 51, 0, b"")
(ROOT / "window-mask.jb2").write_bytes(jbig2)
receipt = {"scope": "Original synthetic border/corners and central transparent mask, not an acquired document", "width": WIDTH, "height": HEIGHT, "pillow": Image.__version__, "openjpeg": features.version_codec("jpg_2000"), "files": {}}
for name in ("corners.jp2", "window-mask.jb2"):
    data = (ROOT / name).read_bytes()
    receipt["files"][name] = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
(ROOT / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
print(json.dumps(receipt, indent=2))
