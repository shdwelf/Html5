# DjVu, MrSID and browser conversion: source review and boundaries

This is an implementation/licensing research note, **not a legal opinion, a patent search or certification of a deployed Fusion installation**. Product history, codec ownership, software licenses and a passing local conversion are different questions.

## 1. LizardTech / Extensis is not one unchanged present-day owner

- [LizardTech's company history](https://www.lizardtech.com/our-story) describes its 1992 origin, the October 2018 combination with Extensis, Monotype's 2024 acquisition of Extensis, and a 2025 GeoWGS84 acquisition of the LizardTech business. That is the company's account, not an independently audited assignment record for every asset/patent.
- [Monotype's November 18, 2024 acquisition announcement](https://www.monotype.com/company/press-release/monotype-announces-acquisition-extensis) supports the Extensis transaction. An older Volaris/Extensis ownership description should not be repeated as the unconditional current answer. [GeoWGS84's partner page](https://www.geowgs84.com/partners) provides a corroborating business lead, not the full legal transaction documents.
- None of those transactions changes the license of a particular archived software release by implication. Nor does a current MrSID product page establish that its vendor owns every historical DjVu implementation.

## 2. MrSID and DjVu are different formats and SDKs

MrSID is a geospatial raster technology associated with LizardTech. DjVu is a document-image format with AT&T origins; DjVuLibre and DjVu.js are separate software implementations. A `.sid` file is not a DjVu page, a DjVu viewer does not supply a MrSID decoder, and a proprietary MrSID SDK does not automatically become redistributable because GDAL can call it.

[DjVu's project credits](https://djvu.sourceforge.net/credits.html) give the AT&T/LizardTech development history, including the 2000 acquisition and GPL release. The credits and [licensing page](https://djvu.sourceforge.net/licensing.html) are appropriate sources for that specific history, not grounds for assuming that every current browser library is written or licensed by LizardTech.

## 3. A limited patent statement is not blanket immunity

The DjVu licensing page includes a **July 19, 2002** clarification concerning patent claims embodied in the original released code. Its scope matters. It is not a warranty covering every later implementation, extension, jurisdiction, third-party patent, proprietary codec, font or SDK. Open source, elapsed time and personal/noncommercial use do not establish universal freedom from patent claims. No exhaustive patent/ownership/expiry investigation or indemnity is represented here.

## 4. Pin the library, viewer and license independently

| Component | What this repository actually uses | Distribution boundary |
| --- | --- | --- |
| DjVu.js encoder | `djvujs-dist@0.5.4`, upstream tag `L.0.5.4_V.0.10.1`, commit `b41bd0557bd5b0376b56c8bd0bd0ffde6104405f` | **GPL-2.0-only** for this pinned library; do not infer a newer license from today's main branch. |
| DjVu.js newer source | [license-changing commit `eca3e69c966f3b7fcf0453f39029bc1e409fea8a`](https://github.com/RussCoder/djvujs/commit/eca3e69c966f3b7fcf0453f39029bc1e409fea8a), August 10, 2026 | The newer library notice is GPLv2-or-later and its viewer notice is Unlicense. That does **not** make the codec Unlicense or retroactively relicense the bundled 0.5.4 bytes. |
| djvu-rs 0.42.0 | The separate MIT WebAssembly **decoder/viewer** used to inspect output | Does not replace the GPL encoder or grant a license for its source. Notices/provenance remain with the decoder. |
| PDF.js 5.4.624 | Separate locked distribution; **locally modified worker** built from exact preferred-source SHA-256 through `scripts/lib/pdfjs-image-policy.mjs`. Main module, CMaps, fonts and codec WASM remain upstream bytes. | Apache-2.0 worker/policy and `pdfjs/LOCAL_CHANGES.md`, plus the actual font/PDFium/codec notices under `pdfjs/standard_fonts/` and `pdfjs/wasm/`; not silently relicensed. |
| fflate / authored converter | MIT ZIP helper; authored browser conversion modules marked GPL-2.0-only | Original notices and corresponding preferred source/build recipe travel with the work. |

The pinned npm tarball SHA-256 is `e30e6d5dec3c50b817713a69cd98a70d3c80ee3722b8d4b431a392a8fd737431`. See `apps/postcard-forge/vendor/djvujs/source-lock.json` for **per-source-file** digests and `public/apps/djvu-reader/ebook/library-receipt.json` for distributed runtime digests. The pinned upstream license was independently compared during review (SHA-256 `4d961a048c81e69c1d229661f31c9e2d9cbcb13739a53bd3c283991511b41368`).

Every current converter package must carry the license plus `djvu-corresponding-source.zip`, containing the unchanged pinned preferred sources, pngjs preferred/browser source, dependency locks, build recipe, **`local-zp-fix.mjs` and `LOCAL_CHANGES.md`**—not just a minified bundle or an upstream home-page link. The exact-hash-locked build transformation corrects the ZP encoder's signed carry-byte shift to the unsigned C++ behavior, and preserves a standard `Error` for invalid encoder state. The runtime is therefore explicitly locally modified even though the imported `src/` bytes and their upstream lock remain unchanged; `library-receipt.json` records both policies. Rebuild/check commands are in [the converter README](../public/apps/djvu-reader/ebook/README.md). Existing historical receipts describe their recorded artifacts, not later regenerated packages.

**Combination caveat:** distributing PDF.js as separately noticed Apache-2.0 files does not by itself resolve whether a particular integration is mere aggregation or a combined/derivative work. Apache-2.0/GPLv2-only compatibility and the complete application's obligations need competent distribution review. This implementation does not claim that a directory boundary supplies legal clearance, that a GPL license is a CMVP/security certificate, or that arbitrary upstream assets may be copied. No restricted MonKey artwork is included either.

## 5. Use the API of the pinned source, not a guessed current example

The actual `convert.js` path creates a `DjVu.Worker` with an explicit local `djvu.js` URL, calls `startMultiPageDocument(100, 0, false)`, supplies page `ImageData` through `addPageToDocument`, then awaits `endMultiPageDocument` and terminates the worker. It does not assume a correctly spelled `createMultiPageDocument` helper: the pinned source contains the historical `createMultyPageDocument` spelling, and copying a current README example is not version acceptance.

Output is independently checked for DjVu container bounds and INFO DPI, and opened with a **different decoder**. Real browser controls exercise graphics/text pixels, actual saved downloads, cancellation, rejected inputs and action nonexecution. A rendered first page or the presence of an encoder class alone would not establish working multipage conversion, quality, safety or fidelity.

The local PDF image policy specifically avoids upstream's tolerant oversized-image omission. The normal 6 MP decoded ceiling remains; only native JPX reduction and packed one-bit JBIG2 coverage reduction may accept at most 80 MP / 16,384 per source edge. Nested masks are checked, image decoding is serialized, and an explicit fixed worker-failure channel makes a missing/corrupt/unsupported image fail the whole book, including after an earlier page has encoded. Cancellation owns and terminates the actual PDF worker port, including when a codec request prevents PDF.js's graceful termination acknowledgement. `tests/ebook-converter-pdf-browser.mjs` is mandatory in both the browser runner and document/Android review workflows and verifies saved/reopened DjVu and PNG pixels, rotated corners, soft-mask transparency, mobile pan, partial-output refusal, missing large-mask WASM and cancellation/recovery. This is a specific regression proof, not a general hostile-PDF resource or memory-safety certification.

## 6. What is now local, and what is still an external recipe

The canonical reader and Cybervault's full local reader companion perform bounded offline conversion of:

- plain text/Markdown/HTML, EPUB spine/FB2 body text, and raster/CBZ;
- PDF pages rendered through the bundled PDF.js worker/fonts/codecs, without executing document actions or constructing an interactive PDF viewer;
- **body text only** from DOCX/ODT/RTF;
- supported raw/PalmDOC-compressed PalmDOC and MOBI6 containers, plus one-document HTMLZ/TXTZ archives.

These become 900×1350, 150-DPI **lossy raster IW44** pages. DRM, KF8/AZW3, KFX, HUFF/CDIC, unsupported Palm variants, old Office/PostScript and other unported inputs remain refused. Office layout, original PDF resolution, hyperlinks, OCR/text/accessibility, annotations and archival fidelity are not preserved. Parser/worker bounds and synthetic controls are not a malicious-document audit.

[Calibre](https://github.com/kovidgoyal/calibre) and [DjVuLibre](https://djvu.sourceforge.net/) remain useful **external** tools. [pdf2djvu](https://github.com/jwilk-archive/pdf2djvu) is archived, and the historical [Calibre DjVuMaker plugin](https://github.com/kfix/calibre_plugin_djvumaker/tree/364fffd0aeb8d82ce8d4d11cbaf399b505b7e2dc) delegates PDF/PostScript raster conversion to installed tools such as `djvudigital`/`pdf2djvu`. It is not proof of a universal ebook-to-DjVu browser port or a maintained Calibre plugin. `djvudigital` also needs a working compatible Ghostscript/DjVu installation; merely naming it does not inline that dependency. The browser improvements do **not** port Calibre, Ghostscript, LibreOffice or native pdf2djvu wholesale.

See [DjVu encoding research](djvu-encoding-research.md) for reproducible external profiles, settings that are and are not inferable from chunk headers, the requested search/archive coverage and the private-document comparison protocol. The reference recipes do not execute in the browser or certify a source/converted pair whose original is unavailable.

## 7. Open GEE / Fusion: optional SDK support is not installed acceptance

The [Open GEE GDAL MrSID README at `893f6b470673e2bad4cacdd8eec5ad1f179b6249`](https://github.com/google/earthenterprise/blob/893f6b470673e2bad4cacdd8eec5ad1f179b6249/earth_enterprise/src/third_party/gdal/README.md) requires an installed suitable MrSID SDK and discoverable `libltidsdk.so`/loader configuration. The inspected README SHA-256 is `a895811fb50af035c17dc8572d7d693aaf7fdfb8ffea1bc43569f5a8d3a03a9d`. [GEE 5.2.1 release notes](https://www.opengee.org/geedocs/5.3.5/answer/releaseNotes/relNotesGEE5_2_1.html) describe conditional Fusion support/library checks, not acceptance of this environment or of every SDK version.

Required evidence remains: authorized compatible SDK acquisition/license, exact GDAL/Fusion build and loader version, an actual source-file import, successful resource/database build, publish/serve, independent client readback and measured sizes. **No installed/encrypted/boot-tested QCOW2 or GEE guest exists here.** The CentOS Dockerfile/runbook is not a VM image, and an encrypted empty disk would not fulfill the request. Retained USGS source bytes are distinct from Fusion-imported bytes (still zero) and built-database size (unknown).

See [the document-workshop research register](document-workshop-research.md) and [Open GEE acceptance runbook](../tools/earthenterprise/README.md) for the remaining work. No source review or local browser result substitutes for native/device, real Webxdc-host, physical-printing, legal or independent security acceptance.
