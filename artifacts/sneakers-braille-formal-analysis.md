# Sneakers press-kit screens → Braille: formal analysis and decryption attempt

**Date:** 2026-11-17

**Outcome:** A deterministic Braille-art rendering was generated for all 20 available screens. It is a visualization, **not a successful decryption**; no English or Braille-language message was confirmed.

## Scope and evidence

This checkout has no standalone `scrn*.png` files. It contains the existing 20-frame animation [`sneakers-light-sequence.gif`](sneakers-light-sequence.gif) (640×200, 20 frames, 400 ms/frame) and the corresponding 20 Xena-wrapped Pictor resources `docs/xena/sneakers-grasp/gl/scrn001.pic_Binary.xena` through `scrn020.pic_Binary.xena`. The wrapper data were checked statically: each decodes to a 2,024-byte Pictor record with header `34 12 50 00 19 00` and a 2,000-byte 80×25 body. No DOS executable, GRASP script, or embedded machine-code routine was run.

The prior steganalysis note documents a byte-for-byte relationship between the provided 80×25 PNG indices and the Pictor bodies after reversing row order, and relates the colored 640×200 animation to these screens. This pass uses the local GIF as the actual color image input. SHA-256: `e339e51a76c42e6031eb0ce9beaf620642976ec0415cc16a7d327486f33a3965`.

## Formal pipeline

```text
SNEAKERS.EXE (static source analysis only)
  └─ GRASP GL: seeded byte permutation π and inverse π⁻¹
       └─ decoded screen records: 80×25 Pictor byte matrix
            └─ existing rendered sequence: 20 RGB frames, 640×200
                 └─ resize + foreground decision + 2×4 pixel grouping
                      └─ 8-dot mask m ∈ {0,…,255}
                           └─ Unicode Braille U+2800 + m
```

### 1. GRASP GL substitution (upstream layer, already recovered in the repo)

The library's 16-bit key word is `k = 0xEC70`; the xorshift state is seeded with `s₀ = (k × 0x7CF7) mod 2³²`. For each random draw, the recovered state update is:

```text
x ← s & 0x7fffffff
x ← x XOR (x >> 13)
x ← x XOR ((x << 18) mod 2^32)
s ← x
return x & 0xffff
```

Starting with `π[i] = i`, the runtime applies `swap(π[i], π[rng() & 255])` for `i = 0…255`. It is a seeded swap-shuffle (not the unbiased Fisher–Yates variant). Library bytes are `c = π[p]`; recovery is `p = π⁻¹[c]`. The transform is a permutation of byte values, not a Braille cipher. The repo's [GRASP cipher analysis](../docs/sneakers-grasp-library-cipher-2026-11-13.md) records the disassembly, key, extraction checks and hashes.

### 2. Screen raster / coordinate transform

Each Pictor body is 25 rows × 80 bytes. The earlier source analysis identifies alternating character and attribute bytes: even `x` is the character lane; odd `x` is its attribute. The supplied PNG-index representation uses bottom-up Pictor row order; top-down image row `y` is sourced from Pictor row `24−y`. Do not treat a row-order reversal or a palette-to-RGB render as cryptographic decryption.

### 3. Pixel-to-Braille encoding used here

The procedure follows the common Unicode image-to-Braille mapping in [`Image-to-Braille/braille.js`](https://github.com/505e06b2/Image-to-Braille/blob/766b278091d9e45773737dfd97c930f7c903e100/braille.js), pinned at commit `766b278091d9e45773737dfd97c930f7c903e100`. That implementation groups a 2×4 pixel tile and uses dot shifts `[0,1,2,6,3,4,5,7]`.

```text
left pixel   right pixel
 dot 1         dot 4
 dot 2         dot 5
 dot 3         dot 6
 dot 7         dot 8
```

Let `B(x,y) ∈ {0,1}` be the foreground decision. For the 2×4 tile whose top-left is `(2c,4r)`, the Braille mask is

```text
m(c,r) = B(2c,4r)·2⁰ + B(2c,4r+1)·2¹ + B(2c,4r+2)·2² + B(2c,4r+3)·2⁶
       + B(2c+1,4r)·2³ + B(2c+1,4r+1)·2⁴ + B(2c+1,4r+2)·2⁵ + B(2c+1,4r+3)·2⁷
```

The output code point is `U+2800 + m`. Decoding that code point back to `m` is exact. But the color-to-binary threshold and resize are lossy relative to the original RGB frame, so the entire image pipeline is **not** an invertible cipher.

For this dark-background artwork, the saved Braille output uses nearest-neighbour resize `640×200 → 160×50`, pads two black rows to `160×52`, then emits 80 cells × 13 rows per frame. Foreground is `R>0 OR G>0 OR B>0`; black is background. Every produced Braille cell was decoded back to its 8 Boolean dots and checked against the thresholded resized tile.

### 4. Threshold and dithering alternatives

The pinned GitHub converter uses luminance `L = 0.2126R + 0.7152G + 0.0722B` (among its modes), threshold 128, and optional Floyd–Steinberg error diffusion:

```text
new = 255 if L > 128 else 0;  e = old − new
right += 7e/16; below-left += 3e/16; below += 5e/16; below-right += e/16
```

These screenshots use six very dark RGB colors: black `(0,0,0)` and five foreground colors whose maximum luminance is only 53.456. Consequently, the conventional black-as-dot decision `L≤128` marks **all 128,000 pixels per frame** as dots; the inverted bright-as-dot decision `L≥128` marks **zero**. Dithering at that same threshold cannot recover contrast the threshold discarded. The non-black-color predicate was used instead and no dithering was applied, to avoid inventing texture.

## Results

- All 20 frames were converted; output: [`sneakers-braille-frames.txt`](sneakers-braille-frames.txt).
- Per-frame measurements: [`sneakers-braille-stats.csv`](sneakers-braille-stats.csv).
- Before downscaling, non-black pixels occupy 11.4%–14.95% of each frame (mean 13.31%). The output dot density is 10.96%–14.38% (mean 12.80%).
- Every frame has the same four Braille masks: `U+2800` (blank), `U+281B` (`⠛`), `U+28E4` (`⣤`), and `U+28FF` (`⣿`). Of these, only `⠛` is a Grade-1 letter cell; `⣤` and `⣿` use dots 7/8 and are not ordinary six-dot letters. The spatial mosaic is therefore not a stream of ordinary English Braille cells.
- This produces a recognizable dot-art view of the colored screen pixels, but no plaintext. The direct reversible mapping `byte/pixel → Braille mask → same byte/pixel` is a representation change only. It does not decrypt anything.
- The existing [steganalysis](sneakers-steg-analysis.md) provides a source-grounded random-character generator in `asintro.txt` / `boxdrw.txt` and prior limited cipher probes. Those findings make generated filler a concrete explanation for the high-entropy lanes, but do **not** prove that every possible hidden encoding is absent.

## Decryption assessment

I tried the standard image-to-Braille interpretation, both common threshold polarities, and a foreground-aware threshold suitable for the actual palette. A normal Braille reader cannot turn these results into prose: most cells are blank or non-letter dot patterns, and the output patterns describe groups of image pixels, not characters intentionally written in Braille. The round-trip check establishes only that the visualization preserves its own thresholded sample exactly.

**Conclusion:** no Braille plaintext was recovered. This is a negative result for the specific conversion and reading hypotheses above, not proof that no steganographic message exists. A key, defined Braille encoding convention, better source PNG/palette, or intended bit/cell grouping would be needed to justify broader decryption searches.

## External-source scope

I used the GitHub REST API to search Braille image converters and inspected the pinned implementation above. I did not query Project Gutenberg, `searx.space`, `baresearch.org`, `libresearch.space`, `utilibre.org`, DuckDuckGo/SearXNG, or Gopher/Finger/Spartan/Gemini endpoints: this workspace's outbound network allowlist is limited to GitHub, codeload/API GitHub, npm registry, and PyPI. Those sites therefore cannot be honestly reported as searched in this run. “All known formal mathematical systems” is not a finite, testable scope; this note formalizes the source cipher, screen layout, threshold/dither, and Braille transformations relevant to the stated task.

## Reproduction

From the repository root, with Pillow installed:

```sh
python3 tools/sneakers_braille_analysis.py
```
