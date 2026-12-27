# Sneakers opening-screen noise and the Rand(20) hypothesis

**Date:** 2026-11-17  
**Scope:** Investigate whether the supplied `wrand.py`-style moving-probe model decrypts the opening “gibberish” from the Sneakers computer press kit.

## Naming and target

The user clarified the names: **Dr. Gunter Janek** is the film's fictional mathematician; **Janice's black box** means the decoder being built. This report treats the target as the apparent gibberish in the press-kit startup/screen material, not as a separate fictional device.

## Finding

The archive's own decoded GRASP scripts explain the visible noise as authored/generated display filler. The attached Rand(20) model is a possible cryptanalysis experiment, but it is not the transformation shown in those scripts. I found no evidence that the opening screen's changing glyphs are ciphertext that should become English under that model.

This does **not** prove no other, separately supplied pin-trace or ciphertext exists. It does mean the current evidence does not justify adding a Rand(20) “decrypt” mode that would label guessed text as recovered plaintext.

## Primary-source inspection

I extracted the exact `SNEAKERS.EXE` from the repository-pinned promotional diskette ZIP and parsed its GRASP GL member bytes with `tools/grasp_gl_cipher.py`. The source records inspected were `asintro.txt`, `boxdrw.txt`, and `movie2.txt`; no presentation code was executed.

### `asintro.txt`

The startup code creates screens and writes random characters:

```text
text 0,24,"Setting up random screen #"$@loop$"... "
...
mark 1000
    color random(1,15)
    text chr(random(33,240))
loop
color 4,15
text 13,13,"  Working... "
psave scrn...pic
```

A later screen-fill loop again draws `chr(random(33,240))`. This is a direct source-level explanation for changing high-entropy glyphs in those startup frames; the runtime is rendering noise, not transforming an English message byte-by-byte.

### `boxdrw.txt`

The print/screen helper `putline2` preserves spaces and narrow characters, but substitutes random printable characters for wider glyphs:

```text
if mid(@3,@loop,1)!=" "
    if width(mid(@3,@loop,1))<=4
        local str @str$mid(@3,@loop,1)
    else
        local str @str$chr(random(33,126))
    endif
else
    local str @str$" "
endif
```

That is an explicit glyph-obfuscation/display effect. It explains why some visual strings can look like encrypted text without being ciphertext.

### `movie2.txt`

The relevant source comment is literal:

```text
; Set-up portion - fill left side with gibberish
```

The following code assigns `goo` using `random(10,21)`, passes `goo-10` to `dataskip`, and uses `mark random(2,5)` to control a small loop that calls `doline`. The subsequent `gibberish`, `gibberish2`, and `debg` blocks are named display data. The random results select/shape what gets drawn; there is no per-byte XOR, moving probe, or output-to-plaintext operation in this source path.

The exact semantics of GRASP's `random(min,max)` bounds were not needed for this conclusion: the source dataflow shows the values control visual layout/selection, not a keystream XOR. One other possible source of the remembered “Rand 20” is in `doss.txt`: `note (random(20,200)/10)*10,30,5` is called while the word `CLASSIFIED` flashes, selecting rounded note pitches for the sound effect. That is also not a byte-probe schedule.

### Raster corroboration

`artifacts/sneakers-steg-analysis.md` records a byte-for-byte comparison: all 20 supplied PNG frames match the payloads of their corresponding `scrnNNN.pic` files after correcting Pictor's bottom-up row order. The startup program itself saves random-screen `.pic` files. The character lane in the later frames has near-uniform printable-symbol statistics, which is compatible with generated noise but does not alone prove a decode. Together with the source code, the displayed noise is well explained as presentation filler.

## What the uploaded analysis scripts do—and do not do

- The uploaded `wrand.py` (`file-est.py`) proposes `probe = (probe + Random(20)) & 0xff` and `cipher[i] = plain[i] XOR TABLE[probe]`. It guesses LCG constants, signs, and mappings; its CLI requires a known plaintext/ciphertext pair plus a separate target. This is a model to test, not a recovered GRASP routine.
- The uploaded `cribrank.py` (`file-ryk.py`) has “too many secrets” and “setec astronomy” in its default crib list. A crib is a preselected phrase used to rank a candidate; a hit on a phrase supplied in advance is not independent proof of decryption.
- The uploaded `sbox.py` (`file-5ud.py`) checks whether a supplied known pair fits position-periodic XOR or a static byte substitution. The existing audit in `artifacts/black-box-firmware-lead.md` reports that the real `asintro.txt` pair is inconsistent with its position-XOR model and consistent with substitution, as expected for the already verified GRASP layer.
- The uploaded `carve.py` (`file-6cp.py`) finds high-entropy regions; it does not decrypt them. The ARJ utilities target a different archive format and are not evidence about this GRASP presentation.

The true protected-library decoder is independently established by the runtime disassembly: the first GL-directory entry carries key word `0xEC70`; the runtime seeds its xorshift generator with `key * 0x7CF7`, builds a 256-byte permutation, then reads member bytes through the inverse substitution table. That layer is implemented and tested in the standalone Black Box page. It decodes the member files, including the script whose screen strings are then rendered; it is not the same as the later decorative character noise.

## GitHub and network scope

I searched GitHub's API for `asintro.txt`, the Rand(20)/probe wording, and related Sneakers/GRASP material. `asintro.txt` results point back to this repository's own source/evidence; the Rand(20) searches did not surface an independent Sneakers implementation. A GitHub-hosted screenplay transcript corroborates Janek's role and the “little black box” naming, but supplies no technical Rand(20) algorithm: [MICA transcript, *Sneakers* (1992)](https://github.com/usc-sail/mica-scriptsonscreen-scripts/blob/b67da7c3456efb8f241796aff337f5e332af4d5c/scripts/0105435/script.txt).

The sandbox's outbound allowlist permits GitHub/API and package hosts, not Archive.org or the listed metasearch, Gemini, Finger, Gopher, Archie, NZB, or Usenet services. I did not query those hosts. Existing repository notes identify the Internet Archive record as `Sneakers_Film_Promotional_Diskette`; that is prior local documentation, not a fresh Archive.org check in this pass.

## Next evidence needed for a separate Rand(20) decoder

If the intended input is a different pin/logic-probe dump, provide the exact raw bytes (not a screenshot transcription), its frame/pin order, and at least one aligned known-plaintext/ciphertext pair plus a separate target region from the same stream. Those are the inputs the supplied solver needs to distinguish a genuine Rand(20) schedule from a language-model coincidence. Until then, the source-grounded decoder should remain limited to GRASP GL bytes.
