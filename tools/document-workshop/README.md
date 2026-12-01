# Document workshop tools

Read `docs/document-workshop-research.md` and the existing Ghidra methodology before selecting an input. `rrr.zip` is not a trusted domain, game identity, license or proof of encryption. The canonical Ramrod **demo ZIP is restricted**; the separate `cdfwps` item is uploader-described as full. The user's later supplied RAR was acquired, hash-checked and inspected privately; its original DOS chain reached **initial graphics** in separate **js-dos/DOSBox-WASM**. That is not all-level/completeness/edition/safety acceptance. **Ghidra-WASM is static analysis, not gameplay**; no target decompiler import or encryption/decryption result is asserted. CASEFILES still refuses RAR and retains all existing small-input limits.

## Private supplied RAR → local DOSBox-WASM

The included `READ.ME` expressly says **do not distribute or copy the full version**. The uploader's public-domain label is not permission. Consequently the game, extracted files and generated player remain **ignored `.cache/` data**, never Git/public catalog assets or CI artifacts. No Drive IDs, account credentials, magnet transfer or automatic download is built into these tools.

```sh
mkdir -p .cache/document-workshop
# Use only the already supplied local archive you are entitled to process.
node tools/document-workshop/build-ramrod-local.mjs \
  --authorized-local-rar /path/to/cdfwps.rar --private-copy \
  --output .cache/document-workshop/ramrod-local

# Optional PRIVATE adult-content initial-runtime probe (not run in CI).
# Operator must satisfy the original content warning; output must be NEW.
node tools/document-workshop/smoke-ramrod-local.mjs \
  --authorized-private-player .cache/document-workshop/ramrod-local/player \
  --allow-adult-test --output .cache/document-workshop/ramrod-smoke

# Public-safe controls use ORIGINAL synthetic bytes only, never the game.
node --test tests/ramrod-local.test.mjs
node tests/ramrod-player-browser.mjs
```

- **One pinned input only:** 78,051,394 bytes, SHA-256 `0b959dcae808bf04c1ea7486c553e1c214303c08f71336e676e931b55bfb3f9e`. MD5/SHA-1 also matched the published metadata locally. This identifies the supplied copy, not rights, malware safety or a complete edition.
- Actual listing: **34 regular files + four directories / 294,945,105 declared expanded bytes**. Pinned 7z-WASM 1.2.0 (7-Zip 24.09) lists first, validates paths/types/sizes/encryption/split flags, then flat-extracts **23 exact DOS/music files** into a new private folder. The Windows DOSBox/SDL wrapper, installer/configs/source/log and old PCX screenshots are excluded. No bundled host executable runs. RAR CRCs and independently streamed ZIP CRCs must agree.
- Separate **private-builder** limits: 64 entries / 320 MiB total expansion / 280 MiB per member / 128 MiB compressed output, a 768 MiB V8 old-heap setting and 180-second subprocess wall bound. These do **not** enlarge CASEFILES's **16 MiB archive / 64 MiB expansion / 8 MiB selected-or-raw member / 256-entry** limits, and are **not an OS memory ceiling or hostile-archive sandbox**.
- Outputs: `player/` (local HTML + existing seven-file js-dos 8.4.1 runtime), `ramrod-local-player.xdc` (a private ZIP-shaped package, roughly **109 MB**), `conversion-receipt.json`, validated listing/log and selected `dos-files/`. Existing paths/symlink inputs are refused; failed builds remove only their newly created output directory. Streaming ZIP metadata is deterministic across UTC/Berlin. A package manifest is **not** real Webxdc-host acceptance; large-file host/device compatibility remains open.
- Startup: `mount c .` → `c:` → `cd RRR` → original `RRR.BAT` → `STKRUN MAIN.EXE` with DOS/4GW, 16 MiB guest RAM and SB16 settings from the supplied config. No game file is patched. The local player requires a visible adult-content/local-execution choice, disables cloud use, keeps browser URLs relative and provides Stop/reset. No durable-save, backup or audible/physical-controller guarantee is made.
- The measured banner is **`RRR Ver:1.20 05/28/97`**; passive headers identify `MAIN.EXE` as MZ + **LE at offset 11,408**, not a flat real-mode image. No LE/LX/NE static loader has been validated by this work. RAR entries have no encryption flags; neither that nor headers/entropy establishes game-data encryption or successful decryption.
- The target probe checks banner/keyboard responses, first composited graphics, no external requests/browser exceptions and reset. It retains **hashes/counts, no target screenshot/audio/transcript**. Earlier capture/idle probes failed; the final operator-paced sequence passed without lowering its painted-pixel gate. Their root cause and fast-input compatibility are **not established**. This is not full-level playthrough. `artifacts/document-workshop/ramrod-private-review.json` records the exact local results separately from later exact-head CI.

Keep original inputs and licensed personal copies privately backed up. Cache payloads are not Git or durable snapshot deliverables; reacquire from your own source if absent. Nothing in this process grants permission to send the generated game package to a public repository or chat.

## Actual local PDF-content imposition

`impose-booklet.py` fits the **content of a supplied local static PDF**, preserving vector/text/image drawing commands where supported, into left-to-right two-up saddle-stitch signatures. This is a POSIX host CLI, **not** an in-browser Postcard Forge feature, universal PDF converter, ClickBook driver or OCR engine. The four existing `apps/postcard-forge/book-printing/` sets remain separate **blank calibration forms**.

```sh
# Python >=3.10 on a POSIX host. Install only the integrity-pinned pure-Python parser.
python3 -m venv .cache/document-workshop/booklet-venv
.cache/document-workshop/booklet-venv/bin/python -m pip install \
  --disable-pip-version-check --only-binary=:all: --no-deps --require-hashes \
  -r tools/document-workshop/requirements.txt

# Use a PDF you are entitled to process. Parent folder must exist; output must be NEW.
.cache/document-workshop/booklet-venv/bin/python \
  tools/document-workshop/impose-booklet.py /path/to/authorized.pdf \
  --paper a4 --signature 16 --output .cache/document-workshop/my-booklet
# For US Letter / shorter signatures: --paper letter --signature 8
```

Outputs: **`booklet.pdf`**, **`page-order.json`** (each face's left/right source pages and fit coordinates), **`receipt.json`** (input/output hashes, sizes, dimensions and limitations). Source pages are numbered from 1; `null` means a padded blank. Complete signatures contain at most 8 or 16 source pages; the last is padded only to a multiple of four. Sheet 1 is outermost **within its own signature**. For seven pages the face pairs are **blank/1, 2/7, 6/3, 4/5**. Multiple signatures are separate nested sections, not all sheets nested as one enormous booklet.

- Landscape A4 or Letter; 18 pt outside margin and 12 pt fold gutter. Fit CropBox with uniform aspect ratio, normalize orthogonal page rotation, honor `/UserUnit` in physical scaling, and do **not** automatically enlarge a small source page. Mixed sizes are fitted independently.
- **Bounds:** 16 MiB input, 64 source pages, 8 MiB per decoded stream, 64 MiB decoded-stream total, 20,000 graph objects, 32 MiB output. Parser limits also bound page trees/xrefs/stream decoding. The CLI starts a worker with 1 GiB address-space, 50-second CPU (55 hard) and 60-second wall ceilings; optional native JBIG2 helpers are disabled. These practical bounds are **not a hostile-document sandbox/security review**. Use trusted authorized input and OS isolation for untrusted files.
- **Refuses** encrypted PDFs (including empty-password encryption), forms, annotations **including links**, actions, attachments, external streams, non-orthogonal rotation and unsupported/malformed boxes. It does not remove DRM or flatten interactive PDFs. Some ordinary PDFs are outside this deliberately conservative subset.
- Writes a **new static document**, not a faithful archival/accessibility copy: source metadata, outlines, document-level structure and signatures are not preserved. Keep the original. No guarantee for every font/color/transparency/PDF feature or print-driver behavior.
- Existing output directories/files and symlink/nonregular input are refused; worker failure/timeout removes only its newly created output directory. No source file is overwritten. Nothing is fetched, uploaded or executed from a PDF.
- Print already-imposed faces in order at **actual size**, landscape; try duplex **short edge** on a single sheet first. Disable a second booklet mode. Check orientation, scale, nesting, crop and page order on paper before a run. **Creep, trim/binding compensation, right-to-left books, physical duplex/printer and native-device acceptance remain open.**

### Reproducible digital controls

```sh
# Test-only independent renderer: hash-pinned Linux x86-64 / CPython >=3.10 wheel.
# It is never bundled into browser/XDC/JAR deliverables.
.cache/document-workshop/booklet-venv/bin/python -m pip install \
  --disable-pip-version-check --only-binary=:all: --no-deps --require-hashes \
  -r tools/document-workshop/requirements-test.txt
.cache/document-workshop/booklet-venv/bin/python -m unittest discover \
  -s tests -p test_booklet_imposition.py -v
.cache/document-workshop/booklet-venv/bin/python tests/booklet-imposition-render.py \
  --output .cache/document-workshop/booklet-proof
```

The six unit groups cover page order for every count 1–64 and both signature sizes, real content/physical boxes/determinism, rotated/cropped/user-unit pages, refusal paths and the actual bounded worker CLI. The separate **PyMuPDF 1.26.6** control checks text, actual painted pixels, physical bounds and blank slots for original 7-/19-page PDFs on both papers: **four cases / 28 output faces / 52 placed source pages**. PNGs, PDFs and their receipt belong under `.cache/` and the workflow's retained artifact, not repeated large payloads in Git. Digital controls are not physical printing acceptance. Inspect an exact-head CI result before claiming the newly added `booklet-imposition` job passed remotely.

## Passive archives / native Ghidra

```sh
# Metadata only for ordinary members; bounded unencrypted EXE header reads:
python3 tools/document-workshop/inspect-dos-archive.py /path/to/authorized/local.zip \
  --output .cache/document-workshop/archive-report.json

# Original synthetic MZ control, NOT the game and never executed:
python3 tools/document-workshop/make-ghidra-control.py \
  --output .cache/document-workshop/control.exe
GHIDRA_HOME=/path/to/integrity-verified/ghidra_12.1.4_PUBLIC \
JAVA_HOME=/path/to/temurin-jdk21 \
  bash tools/document-workshop/run-ghidra.sh --authorized-local-file \
  .cache/document-workshop/control.exe \
  35ff0d98f100f951e95b5a4961426f1d7bec7e97504efa28198d6bbd74ae4fcb \
  .cache/document-workshop/ghidra-control

# Ordinary-network runner, one fixed historical PDF; no software installers:
python3 tools/document-workshop/fetch-print-reference.py
python3 -m unittest discover -s tests -p test_document_workshop.py -v
```

The reports directory must be **new or empty** on each invocation; stale reports are refused, not reused as evidence. Ghidra rejects dot-prefixed components anywhere in a project path, so the wrapper creates a private disposable project under `/tmp/html5-ghidra-*` and removes it even on failure. Only text reports go into `.cache/`; no native project/database is retained there.

The GitHub `Document workshop review` workflow runs the synthetic control and the fixed historical-reference acquisition for PR review; manual dispatch retains explicit `ghidra_control` and `fetch_print_reference` opt-ins. Check the exact-head job and retained artifact before claiming either ran successfully. It uses Temurin JDK 21 and the official pinned Ghidra release, downloads only the historical printing guide, uploads report/reference artifacts, and never commits executables or Ghidra databases. A parser/decompiler result on the synthetic control is not a Ramrod result. Neither static analysis nor hash matches establish that unknown bytes are safe to execute.
