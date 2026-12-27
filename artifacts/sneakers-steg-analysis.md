# Sneakers frames: steganalysis status

## Bottom line

The GRASP/Pictor mapping is now **validated exactly**: all 20 supplied PNGs match the payloads of the corresponding `scrnNNN.pic` resources byte-for-byte after reversing the PNG row order. That fixes the earlier comparison error, which tested the payload in the wrong orientation. It validates the extraction and source-file relationship, **not** a decryption.

I still have **not decoded an encrypted message**, and I cannot conclude that none exists. The strongest unclassified material remains the character lane in `scrn011`–`scrn020`: a high-entropy printable stream that could be ciphertext, generated filler, or a carrier. No candidate plaintext has passed a structural or checksum validation.

The animated GIF is [`sneakers-light-sequence.gif`](sneakers-light-sequence.gif): 20 frames, 640×200, 400 ms per frame, looping.

## Format mapping: validated

Each extracted `scrnNNN.pic` is 2,024 bytes. Its 24-byte header begins `34 12 50 00 19 00`, consistent with the Pictor magic and dimensions 80×25. The following 2,000 bytes are the raster body for these files.

For every frame, I compared that body with the PNG pixel indices read bottom-up:

```python
pic_payload == bytes(png.getpixel((x, 24-y))
                     for y in range(25) for x in range(80))
```

**All 20 comparisons had zero differing bytes.** Thus each raster row is represented by 80 values; within each 40-cell text row, even x positions are character bytes and odd x positions are small color/attribute bytes. The `.pic` payload row 0 corresponds to supplied PNG row 24. Aggregate SHA-256 of the 20 concatenated payloads (in frame order) is `88bccf8321b1c59dd2ba575df9a9d4747ba68af42193c83e1761f81a8b726be4`; CRC-32 is `0xB20DDEA8`.

This also explains the screen overlays in the two coordinate systems: `Working...` is at PNG row 11 / Pictor row 13 in frames 1–10; `Installing...` is at PNG row 10 / Pictor row 14 in frames 11–20; the repeated CPU/memory/drive footer is PNG row 23 / Pictor row 1 in frames 11–20. The full dump remains [`sneakers-screen-dump.txt`](sneakers-screen-dump.txt), explicitly in PNG display order. A corrected, canonical Pictor-order character stream is [`sneakers-background-candidate.txt`](sneakers-background-candidate.txt); it is still only a candidate extraction, not confirmed ciphertext.

## What is in the data

- Frames 1–10 contain character values spanning 32–240 and the visible `Working...` overlay.
- Frames 11–20 use printable ASCII for the character lane. Excluding the visible footer and `Installing...` text leaves 9,440 characters. All 94 printable non-space ASCII symbols occur; the measured entropy is about 6.549 bits/symbol (maximum for 94 equally likely symbols is about 6.555). This distribution alone cannot distinguish ciphertext from generated noise.
- The GRASP source `asintro.txt` has a routine that creates ten random screens using `random(33,240)` and overlays `Working...`. Separately, `boxdrw.txt`'s `putline2` substitutes `random(33,126)` for text glyphs wider than four pixels while preserving spaces and narrower characters. These are concrete noise-generation mechanisms in the source, but I have not tied every value in frames 11–20 to a specific call or ruled out another encoded layer.
- The source resources and PNGs match exactly as raster data; the mismatch reported in an earlier direct comparison was caused by not reversing row order. No compression/decryption step was needed to establish this mapping.

## GRASP `.set` font format and the random-text hypothesis

I decoded the GRASP font assets referenced by `boxdrw.txt` as a separate, source-grounded check on the noisy character lanes. This is an interpretation of the font files, not a decryption of the Pictor frames.

`wlmain2.set` and `wlanti2.set` are each 3,047 bytes. Their 7-byte headers read as: little-endian total file length (`3047`), the shared two-byte marker `5f 20` (`"_ "`), then a 12-pixel cell width, 16-pixel height, and 32 bytes per glyph. The remaining 3,040 bytes divide exactly into 95 records of 32 bytes. Reading each record as a 12×16, one-bit bitmap (two bytes per scanline, rows top-to-bottom, most-significant bit at the left) produces a coherent glyph atlas for code points 32 through 126. `titles.set` independently fits the same layout: 7,607-byte total; 25×20 cells; 80 bytes per glyph (four bytes per scanline); 95 glyphs. These size/layout checks and the recognizable sequential glyphs support this format interpretation.

The fixed cell width is not the same as a glyph's ink width. In `wlmain2.set`, counting the horizontal span of set pixels yields 14 non-space glyphs at four pixels or narrower: `! ' , . 1 : ; I [ ] i l t |` (15 including the blank space). `boxdrw.txt`'s `putline2` selects font 100, preserves spaces, retains characters when GRASP `width(char) <= 4`, and substitutes `random(33,126)` otherwise. The raster measurements are consistent with this threshold being designed to leave only narrow marks intact, but I have not independently confirmed that GRASP's `width()` reports exactly this bitmap ink span.

As another consistency check, the 9,440 non-space printable symbols in the corrected frames 11–20 candidate stream cover all 94 ASCII values from 33 through 126. Their counts range from 80 to 125, versus 100.43 per value under a uniform model; the Pearson chi-square is 69.45 for 93 degrees of freedom. That distribution is compatible with many uniform random substitutions and is not evidence of a decoded message. The documented random-substitution routine therefore gives a concrete alternative explanation for at least some of the high-entropy text-like lane. I have not shown that every candidate cell came from `putline2`, and this does not rule out a separate encoded payload.

## Supplied clue and tests

Clue as supplied: `SETEC ASTRONOMY Too many secrets - Werner Brandes - Verify me - 0xDEADBEEF`.

Using the corrected Pictor-order data, I rechecked plausible interpretations on the raw frame bodies and character/attribute lanes, including repeated-key XOR and RC4 with the clue phrases and common digest-derived keys, Vigenère-style printable/alphabetic shifts, and AES-256-CBC/PBKDF2 with the clue phrases and `DEADBEEF`-related salt/IV variants. None produced readable, corroborated plaintext. In one earlier AES-CBC sweep, 14 of 504 trials had valid PKCS#7 padding but none yielded coherent text or a recognized file marker; a separate follow-up sweep found no valid-padding result. Broad bytewise scans produced isolated two-byte gzip signatures in some wrong-key outputs, but no valid gzip stream; those coincidences are not evidence of a decode.

The direct CRC-32 values of the individual raw frame bodies and the concatenated raw bodies do not equal `0xDEADBEEF` (the aggregate is `0xB20DDEA8`). This only rules out that simple checksum interpretation over those exact raw byte ranges; it does not establish what `Verify me` means.

## Limits and next useful lead

There is a validated carrier layout and a plausible source-level explanation for random-looking characters, but still no proven ciphertext boundary, cipher, key schedule, or decrypted message. I have not exhaustively searched all transpositions, PRNGs, encodings, or cryptographic constructions. A specific intended cipher/PRNG or a definition of what `0xDEADBEEF` is supposed to verify would sharply constrain the remaining search. I will not present incidental magic-byte matches or the absence of a hit in these limited probes as proof that no message exists.
