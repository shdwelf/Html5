#!/usr/bin/env python3
"""Render the Sneakers press-kit screen animation as Unicode Braille art.

Static only: reads the repository's 20-frame GIF and Xena-wrapped screen
resources, never executes the DOS binaries or GRASP scripts. Requires Pillow.
"""
from __future__ import annotations

import csv
import math
import sys
from collections import Counter
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "artifacts"
GIF = ART / "sneakers-light-sequence.gif"
XENA = ROOT / "docs/xena/sneakers-grasp/gl"
OUT = ART / "sneakers-braille-frames.txt"
CSV = ART / "sneakers-braille-stats.csv"

# Same Unicode Braille dot shifts as Image-to-Braille/braille.js, pinned at
# https://github.com/505e06b2/Image-to-Braille/commit/766b278091d9e45773737dfd97c930f7c903e100
# The source's traversal is left column top-to-bottom, then right column.
SHIFTS = (0, 1, 2, 6, 3, 4, 5, 7)


def source_resources() -> None:
    sys.path.insert(0, str(ROOT / "tools"))
    from xena_binary_archive import unwrap_text

    for i in range(1, 21):
        path = XENA / f"scrn{i:03d}.pic_Binary.xena"
        if not path.is_file():
            raise FileNotFoundError(path)
        meta, data = unwrap_text(path.read_text(encoding="utf-8"))
        if len(data) != 2024 or data[:6] != b"\x34\x12\x50\x00\x19\x00":
            raise ValueError(f"unexpected Pictor screen structure: {path.name}")
        if not meta.get("input_source_uri", "").endswith(f"scrn{i:03d}.pic"):
            raise ValueError(f"wrapper source mismatch: {path.name}")


def luminance(rgb: tuple[int, int, int]) -> float:
    r, g, b = rgb
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def braille_cells(image: Image.Image) -> tuple[list[str], list[list[bool]]]:
    """Scale to 160x50, bottom-pad black to 160x52, then 2x4 -> U+2800+mask.

    On this black-background artwork, a visible color pixel (any RGB channel
    nonzero) is a Braille dot. The output is 80 columns by 13 rows.
    """
    rgb = image.convert("RGB").resize((160, 50), Image.Resampling.NEAREST)
    padded = Image.new("RGB", (160, 52), (0, 0, 0))
    padded.paste(rgb, (0, 0))
    pix = padded.load()
    rows: list[str] = []
    binary: list[list[bool]] = []
    for top in range(0, 52, 4):
        row: list[str] = []
        bitrow: list[bool] = []
        for left in range(0, 160, 2):
            dots = [any(pix[left + dx, top + dy])
                    for dx in (0, 1) for dy in range(4)]
            mask = sum(int(on) << shift for on, shift in zip(dots, SHIFTS))
            row.append(chr(0x2800 + mask))
            bitrow.extend(dots)
        rows.append("".join(row))
        binary.append(bitrow)
    return rows, binary


def entropy(counts: Counter) -> float:
    total = sum(counts.values())
    if not total:
        return 0.0
    return -sum((n / total) * math.log2(n / total) for n in counts.values())


def check_round_trip(binary_rows: list[list[bool]], rows: list[str]) -> None:
    for y, row in enumerate(rows):
        if len(row) != 80:
            raise AssertionError("Braille row width is not 80")
        for x, ch in enumerate(row):
            mask = ord(ch) - 0x2800
            recovered = [bool(mask & (1 << shift)) for shift in SHIFTS]
            original = binary_rows[y][x * 8:(x + 1) * 8]
            if recovered != original:
                raise AssertionError(f"Braille round-trip mismatch at cell {x},{y}")


def main() -> None:
    source_resources()
    gif = Image.open(GIF)
    if gif.n_frames != 20 or gif.size != (640, 200):
        raise ValueError(f"expected 20 frames at 640x200; got {gif.n_frames} at {gif.size}")

    frames_text: list[str] = [
        "Sneakers press-kit screens as Unicode Braille — exploratory rendering, NOT decryption",
        "Input: repository's 20-frame 640x200 RGB GIF; source Xena wrappers checked: scrn001–scrn020.",
        "Each output frame is 80x13 Braille cells. Resize is nearest-neighbour to 160x50 pixels;",
        "the final 2 rows are black-padded. Any non-black RGB pixel maps to a raised Braille dot.",
        "Dot shifts / Unicode: U+2800 + mask; left column top-to-bottom = dots 1,2,3,7;",
        "right column top-to-bottom = dots 4,5,6,8. Dot-layout details in the companion report.",
        "",
    ]
    rows_csv: list[dict] = []
    for i in range(gif.n_frames):
        gif.seek(i)
        frame = gif.convert("RGB")
        data = [frame.getpixel((x, y)) for y in range(frame.height) for x in range(frame.width)]
        n = len(data)
        nonblack = sum(any(px) for px in data)
        lum = [luminance(px) for px in data]
        std_black_dot = sum(v <= 128 for v in lum)  # common white-background default
        std_inverted = sum(v >= 128 for v in lum)
        value128 = sum(max(px) >= 128 for px in data)

        art, binary = braille_cells(frame)
        check_round_trip(binary, art)
        masks = Counter(ord(ch) - 0x2800 for line in art for ch in line)
        dot_total = sum(mask.bit_count() * count for mask, count in masks.items())
        dot_capacity = 80 * 13 * 8
        frames_text.extend([f"FRAME {i+1:02d} (source scrn{i+1:03d}.pic)", *art, ""])
        rows_csv.append({
            "frame": i + 1,
            "source_pic": f"scrn{i+1:03d}.pic",
            "input_width": frame.width,
            "input_height": frame.height,
            "unique_rgb_colors": len(set(data)),
            "nonblack_input_pixels": nonblack,
            "nonblack_input_fraction": f"{nonblack/n:.6f}",
            "luminance_ge_128_pixels": std_inverted,
            "max_channel_ge_128_pixels": value128,
            "luminance_le_128_pixels": std_black_dot,
            "braille_cells": 80 * 13,
            "raised_dots": dot_total,
            "dot_fraction": f"{dot_total/dot_capacity:.6f}",
            "braille_mask_entropy_bits_per_cell": f"{entropy(masks):.6f}",
            "distinct_braille_masks": len(masks),
            "dither": "not applied",
        })
    OUT.write_text("\n".join(frames_text) + "\n", encoding="utf-8")
    with CSV.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows_csv[0]))
        writer.writeheader()
        writer.writerows(rows_csv)
    print(f"frames={gif.n_frames} output={OUT.relative_to(ROOT)} stats={CSV.relative_to(ROOT)}")
    print(f"default black-as-dot luminance <=128: {rows_csv[0]['luminance_le_128_pixels']} / 128000")
    print(f"inverted bright-as-dot luminance >=128: {rows_csv[0]['luminance_ge_128_pixels']} / 128000")
    print(f"adapted non-black-as-dot fraction frame01: {rows_csv[0]['nonblack_input_fraction']}")
    print("Braille mask round-trip: exact for every thresholded/resized output cell")


if __name__ == "__main__":
    main()
