# Document workshop tools

Read `docs/document-workshop-research.md` and the existing Ghidra methodology before selecting an input. `rrr.zip` is not a trusted domain, game identity, license or proof of encryption. The canonical Ramrod **demo ZIP is restricted**; the separate `cdfwps` item is uploader-described as full. The user's later supplied RAR was acquired, hash-checked and inspected privately; its original DOS chain reached **initial graphics** in separate **js-dos/DOSBox-WASM**. That is not all-level/completeness/edition/safety acceptance. **Ghidra-WASM is static analysis, not gameplay**; no target decompiler import or encryption/decryption result is asserted. CASEFILES still refuses RAR and retains all existing small-input limits.

## Private supplied RAR → local DOSBox-WASM

The included `READ.ME` expressly says **do not distribute or copy the full version**. The uploader's public-domain label is not permission. Consequently the game, extracted files and generated player remain **ignored `.cache/` data**, never Git/public catalog assets or CI artifacts. The requested URL, `https://archive.org/download/cdfwps/cdfwps.rar`, is a source reference; these tools perform **no download**. The already user-supplied copy matches its published identity. No Drive IDs, credentials, magnet transfer or network acquisition is built in.

```sh
mkdir -p .cache/document-workshop
# Use only the already supplied local archive you are entitled to process.
# all-files is the DEFAULT; specify it explicitly for an auditable command.
node tools/document-workshop/build-ramrod-local.mjs \
  --authorized-local-rar /path/to/cdfwps.rar --private-copy --contents all-files \
  --output .cache/document-workshop/ramrod-all-files

# Optional PRIVATE adult-content initial-runtime probe (not run in CI).
# Operator must satisfy the original content warning; output must be NEW.
node tools/document-workshop/smoke-ramrod-local.mjs \
  --authorized-private-player .cache/document-workshop/ramrod-all-files/player \
  --allow-adult-test --output .cache/document-workshop/ramrod-smoke-all-files

# Public-safe controls use ORIGINAL synthetic bytes only, never the game.
node --test tests/ramrod-local.test.mjs
node tests/ramrod-player-browser.mjs
```

- **One pinned input only:** 78,051,394 bytes, SHA-256 `0b959dcae808bf04c1ea7486c553e1c214303c08f71336e676e931b55bfb3f9e`. MD5/SHA-1 also matched the published metadata locally. This identifies the supplied copy, not rights, malware safety or an authenticated complete edition.
- **All files, original tree:** **34 regular files + four explicit directories / 294,945,105 expanded bytes**. Pinned 7z-WASM 1.2.0 (7-Zip 24.09) lists and validates paths/types/sizes/CRCs/encryption/split/parent conflicts first, then extracts the complete tree into `archive-files/`. The outer `cdfwps/Rodger Ramrod [1997]/Rodger Ramrod.bat`, Windows DOSBox/SDL, source archive/log, original installer/configs and both PCX files are all included **as data, not automatically executed**. RAR and independently streamed ZIP CRCs must agree for **every** file. The old 23-file flat selection is available only with explicit `--contents dos-only`; it is **not** all-files preservation.
- **Integrity and delivery:** `player/roms/ramrod.jsdos` contains the 38 original records plus generated `.jsdos/` and `.jsdos/dosbox.conf` (40 entries). `provenance.json` records every original path, byte count, CRC, SHA-256 and original listing modification timestamp. ZIP timestamps are fixed to 2000-01-01 for reproducibility; file bytes/paths are preserved, **not** the original RAR container/ZIP timestamp metadata. The player can display that receipt before consent without loading the game; it labels it as a build inventory, not a new browser hash verification.
- Separate **private-builder** limits: 64 RAR entries / 320 MiB total expansion / 280 MiB per member / 128 MiB compressed output, a 768 MiB V8 old-heap setting and 180-second subprocess wall bound. These do **not** enlarge CASEFILES's **16 MiB archive / 64 MiB expansion / 8 MiB selected-or-raw member / 256-entry** limits, and are **not an OS memory ceiling or hostile-archive sandbox**.
- Outputs: `player/` (local HTML + seven **byte-identical Headline Harry js-dos 8.4.1 assets**), `ramrod-local-player.xdc` (private ZIP-shaped package, **112,363,850 bytes** in the measured all-files build), `conversion-receipt.json`, validated listing/log and `archive-files/`. Standalone js-dos users can use the inner `ramrod.jsdos`; for this local shell, extract the outer XDC into a new private folder and serve **only that folder** via static HTTP. Existing outputs/symlink inputs are refused; failed builds remove only their newly created directory. Two complete all-files builds, including a Europe/Berlin run, were **byte-identical**, inner and outer; Python `zipfile` independently decoded/CRC/SHA/size-checked every entry and compared every original file with extraction/listing records. This is not a second independent RAR decoder.
- **DOS startup only:** `mount c "./cdfwps/Rodger Ramrod [1997]/RRR"` → `c:` → original `RRR.BAT` → `STKRUN MAIN.EXE` with DOS/4GW, 16 MiB guest RAM and original SB16 settings. Directly quoting the host/VFS game path avoids guessing a DOS 8.3 alias while preserving the outer tree. No game file is patched. The outer Windows BAT, original installer and old Windows configs are never startup commands. The shell uses Headline Harry's local `Dos(container, options)`, no-cloud/auto-start and boot/ready/pointer/keyboard focus pattern, with a visible consent gate and Stop/reset. No durable-save, audible/physical-controller or real Webxdc-host guarantee is made.
- The **new all-files target probe** checks the local 34+4 inventory before execution, original **`RRR Ver:1.20 05/28/97`** banner, operator-paced keyboard responses, first composited graphics, zero external requests/browser errors and reset. It retains **hashes/counts, no target screenshot/audio/transcript**. Earlier selective capture/idle failures remain historical failures, not proven fixed or hidden; no fast-input/all-level acceptance is inferred. Passive `MAIN.EXE` is MZ + **LE at offset 11,408**; no target Ghidra import, validated static LE loader, encryption proof or decryption result is established.
- Public-safe regression: **17 Node groups** plus **three actual-WASM original-COM browser controls** (full-tree desktop, full-tree 390×740/DPR2 simulation, explicit legacy layout). These exercise spaced/bracketed mounts, inert-wrapper sentinels, pre-consent inventory, actual paint, trusted keyboard and reset. The original COM bytes and desktop >1,000-lit-pixel gate are unchanged. An initial DPR1 phone-size probe painted only 457 pixels, below that absolute gate; the declared DPR2 control painted 1,914. This is **not** DPR1 or physical-device acceptance. See `artifacts/document-workshop/ramrod-all-files-review.json` for current local hashes/results; the older `ramrod-private-review.json` remains the historical 23-file receipt. Exact-head remote PR checks are separate.

Keep original inputs and licensed personal copies privately backed up. Cache payloads are not Git or durable snapshot deliverables; reacquire from your own source if absent. Nothing in this process grants permission to publicly redistribute the game/package to others.

## Actual local PDF-content imposition

`impose-booklet.py` fits the **content of a supplied local static PDF**, preserving vector/text/image drawing commands where supported, into two-up saddle-stitch signatures with **left binding by default**, or explicit **right binding**. This is a POSIX host CLI, **not** an in-browser Postcard Forge feature, universal PDF converter, ClickBook driver or OCR engine. The four existing `apps/postcard-forge/book-printing/` sets remain separate **blank calibration forms**.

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
# For an already right-to-left/right-bound source: add --binding right
```

Outputs: **`booklet.pdf`**, **`page-order.json`** (each face's left/right source pages and fit coordinates), **`receipt.json`** (input/output hashes, sizes, dimensions and limitations). Source pages are numbered from 1; `null` means a padded blank. Complete signatures contain at most 8 or 16 source pages; the last is padded only to a multiple of four. Sheet 1 is outermost **within its own signature**. For seven pages, left binding gives **blank/1, 2/7, 6/3, 4/5**; `--binding right` gives **1/blank, 7/2, 3/6, 5/4**. Right binding swaps **whole page slots only**: it does not mirror drawing commands, reverse logical input page order, reshape text, add bidi layout or reflow a document. Supply a PDF already laid out in its intended reading order. Multiple signatures are separate nested sections, not all sheets nested as one enormous booklet.

- Landscape A4 or Letter; 18 pt outside margin and 12 pt fold gutter. Fit CropBox with uniform aspect ratio, normalize orthogonal page rotation, honor `/UserUnit` in physical scaling, and do **not** automatically enlarge a small source page. Mixed sizes are fitted independently.
- **Bounds:** 16 MiB input, 64 source pages, 8 MiB per decoded stream, 64 MiB decoded-stream total, 20,000 graph objects, 32 MiB output. Parser limits also bound page trees/xrefs/stream decoding. The CLI starts a worker with 1 GiB address-space, 50-second CPU (55 hard) and 60-second wall ceilings; optional native JBIG2 helpers are disabled. These practical bounds are **not a hostile-document sandbox/security review**. Use trusted authorized input and OS isolation for untrusted files.
- **Refuses** encrypted PDFs (including empty-password encryption), forms, annotations **including links**, actions, attachments, external streams, non-orthogonal rotation and unsupported/malformed boxes. It does not remove DRM or flatten interactive PDFs. Some ordinary PDFs are outside this deliberately conservative subset.
- Writes a **new static document**, not a faithful archival/accessibility copy: source metadata, outlines, document-level structure and signatures are not preserved. Keep the original. No guarantee for every font/color/transparency/PDF feature or print-driver behavior.
- Existing output directories/files and symlink/nonregular input are refused; worker failure/timeout removes only its newly created output directory. No source file is overwritten. Nothing is fetched, uploaded or executed from a PDF.
- Print already-imposed faces in order at **actual size**, landscape; try duplex **short edge** on a single sheet first. Disable a second booklet mode. Check orientation, scale, nesting, crop and page order on paper before a run. **Creep, trim/binding compensation, text/bidi shaping, physical duplex/printer and native-device acceptance remain open.** Right-bound slot ordering is digitally tested, not a physical binding proof.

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

The eight unit groups cover page order for every count 1–64 and both signature sizes, real content/physical boxes/determinism, rotated/cropped/user-unit pages, refusal paths and the actual bounded worker CLI. The separate **PyMuPDF 1.26.6** control checks hand-worked folding references, text in the intended left/right slot, actual painted pixels, physical bounds and white blanks for original 7-/19-page PDFs on both papers **and both bindings**: **eight cases / 56 output faces / 104 placed source pages / 69,368 pixel samples**. PNGs, PDFs and their receipt belong under `.cache/` and the workflow's retained artifact, not repeated large payloads in Git. Digital controls are not physical printing acceptance. Inspect an exact-head CI result before claiming the newly added `booklet-imposition` job passed remotely.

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
