# Local ebook → DjVu conversion

This converter is built into the **existing DjVu Reader**, also staged into the classic wiki, Webxdc and focused `wiki.in.a.jar`. No account, native plugin, API key, upload service, external font or runtime CDN. Select a local ebook, convert, download, then **Open in reader** to inspect it with the independent MIT djvu-rs decoder.

## Implemented browser routes

- **UTF-8 TXT / Markdown**: plain text, Markdown syntax retained.
- **HTML / XHTML**: text-only extraction, never inserting imported markup into the live DOM. Scripts, head/style and embedded media are not retained; no document URLs are fetched.
- **Unencrypted EPUB 2/3**: ZIP mimetype/container/OPF checks; chapters follow the spine. **Text only**: no source CSS, pictures, footnote links, TOC, font shaping guarantees, fixed-layout semantics or original pagination. Encrypted resources, including obfuscated fonts, fail closed rather than masquerading as supported DRM.
- **FB2 / FB2.ZIP**: FictionBook body text; an archive must contain exactly one FB2. Embedded pictures are omitted.
- **PDF**: bundled **PDF.js 5.4.624**, including its local module worker, standard fonts, CMaps and image/color codec WASM. Unencrypted 1–64-page PDFs render locally and are fitted into the output raster pages. PDF actions/JavaScript, XFA and annotations are not executed/rendered; no text layer, hyperlinks, original DPI, accessibility structure or OCR is retained. The hash-locked, locally modified worker keeps a **6 MP decoded-image ceiling**: JPEG 2000 scans may use native codec reduction, and packed one-bit JBIG2 scans/masks may be coverage-reduced before gray/RGBA expansion, with an **80 MP / 16,384-pixel source-edge ceiling**. Other oversized, corrupt or unavailable image routes refuse the **whole conversion**, not silently save blank or partially omitted pages. Complex/unsupported PDFs can still fail; keep and compare the original. PDF parsing stops after 30 seconds. No password collection or DRM bypass.
- **DOCX / ODT**: bounded ZIP + UTF-8 body XML extraction; body text only, not a LibreOffice/Word layout engine. Encrypted packages fail closed. Tables flatten and images, styles, equations, tracked-change semantics, fields, macros and original pagination are not retained.
- **RTF**: bounded text parser with group-depth limits, skipped embedded-object/picture/field destinations, Unicode fallback handling and Windows-1252 byte escapes. Other codepages fail rather than being guessed. Not a complete RTF renderer.
- **MOBI6 / AZW / PRC / PalmDOC PDB**: record/container signatures, offsets, text lengths and encryption flags checked before decoding raw or PalmDOC-compressed text. MOBI text encoding is UTF-8/CP1252. **Not KF8/AZW3, KFX, HUFF/CDIC, trailing-record metadata or arbitrary PDB/PRC formats.** Those variants are refused, not silently misread as MOBI6.
- **HTMLZ / TXTZ**: ZIP containing exactly one HTML/XHTML or TXT/Markdown document. Multiple candidates are refused instead of inventing chapter order.
- **CBZ**: naturally sorted PNG/JPEG/WebP pages; no RAR/7z/ACE/TAR extraction or ComicInfo reordering.
- **PNG/JPEG/WebP**: a locally flattened page image, bounded by content-sniffed dimensions.

Output is an actual bundled multipage DjVu with **900×1350 pixels at 150 DPI (6×9 inches)** per page and real INFO DPI metadata. It is **lossy color IW44**, not JB2, OCR, selectable text, an accessible EPUB, a preservation master, a digital signature or a guarantee of smaller files. Keep the original and proof the converted text at normal reading size. Source images are fitted within a white page with margins and may be resampled.

Limits: **16 MiB input, 32 MiB declared ZIP expansion, 8 MiB per ZIP member, 256 entries, 300,000 text characters, 64 output pages, 6 MP ordinary image input/decoded PDF image (only the bounded PDF scan routes above accept larger source geometry), 32 MiB output, 180-second encoder deadline**. ZIP64, encrypted/split archives, symlinks, unsafe/duplicate paths and inconsistent directory sizes are refused before decompression. These are practical bounds, not a sandbox security proof. Cancel or opening another scan invalidates pending output. Closing clears the session, not prior plaintext downloads or physical RAM.

## Remaining unported families — external reference recipes, not fabricated browser support

There is no finite, authoritative “all ebook types” list. A suffix may be a container or license rather than a book. The in-app matrix covers Kindle MOBI/AZW/AZW3/PRC/KFX/AZW4; office DOC/DOCX/ODT/RTF/WPD/Pages; PDF/PS/EPS/XPS/OXPS; OEB/HTMLZ/TXTZ/PMLZ; FB3; CHM/LIT/PDB/RB/SNB/TCR/LRF/LRX; CBZ/CBR/CB7/CBT/CBA; DAISY/DTBook; ACSM/LCPL/iBooks and audiobooks, with conditional routes instead of fabricated universal support.

**DRM-free Calibre-supported ebook → PDF → DjVu** (external tools; not silently run by this app):

```sh
# Inspect actual installed plugin support and conversion options first.
ebook-convert --version
ebook-convert input.epub output.pdf --help
# Calibre's layout defaults are not guaranteed to match the browser's 6×9 layout.
ebook-convert input.epub output.pdf
pdf2djvu --dpi=300 --output=output.djvu output.pdf
djvudump output.djvu
djvused output.djvu -e 'n'
```

For higher-fidelity external PDF conversion (unlike the bundled raster-only PDF.js route), `pdf2djvu` can retain text/metadata/bookmarks/hyperlinks depending on input and options; independently inspect them. DjVuLibre's `djvudigital` is another PDF/PostScript route but requires a working Ghostscript/DjVu configuration. For a scan/image set, `c44` encodes IW44 color pages; `cjb2` encodes bitonal pages; `djvm -c` assembles them. Avoid lossy symbol substitution for evidence documents. Complex PDF tables, mathematics, RTL/CJK text, accessibility, embedded fonts, links and annotations require a real proof, not just an exit code.

Use LibreOffice's sandboxed headless PDF export for an authorized office format it actually supports; Calibre does not universally import old DOC, Pages or every PDB variant. KFX support is version/plugin-specific. **ACSM and LCPL are acquisition/license files, not ebook page payloads.** No DRM bypass, vendor fulfillment, cloud account access or private ebook download is implemented. Do not install abandoned conversion plugins simply because a search snippet promises DjVu output.

## Source and build

Browser codec: DjVu.js 0.5.4 GPL-2.0-only, pinned npm source hash and corresponding source in `djvu-corresponding-source.zip`. The runtime has a hash-locked local **unsigned ZP carry-byte correction**: `local-zp-fix.mjs` is applied at build time, with `LOCAL_CHANGES.md` inside that ZIP; the imported upstream `src/` bytes remain unchanged. The source archive includes the actual transformation, not just a pointer to the old upstream version. Decompression helper: fflate, MIT notice in `fflate-LICENSE`. Original authored converter code is GPL-2.0-only. PDF.js remains a separate Apache-2.0 distribution, not relabelled GPL. Its worker is rebuilt through the exact-source-hash-checked `scripts/lib/pdfjs-image-policy.mjs`; `pdf-image-policy.js` is Apache-2.0 and `pdfjs/LOCAL_CHANGES.md` identifies the local changes. The main module, fonts, CMaps and codec WASM remain upstream bytes; their notices travel under `pdfjs/standard_fonts/` and `pdfjs/wasm/`. This is not a blanket licensing/patent clearance or an independent distribution-law review. MIT djvu-rs remains the separate viewer decoder.

At repository root:

```sh
node scripts/build-postcard-forge.mjs
node scripts/build-ebook-converter.mjs
node scripts/build-ebook-converter.mjs --check
node --test tests/ebook-converter.test.mjs
node tests/ebook-converter-browser.mjs
node tests/ebook-converter-pdf-browser.mjs
```

The compressed corresponding-source archive includes the exact upstream `src/`, pngjs browser and preferred `lib/` sources, licenses, source lock, local package manifest and build recipe. Extract it, install pinned `esbuild@0.28.2` with `npm install --ignore-scripts`, then `npm run build`. The PDF.js runtime is generated from the exact npm lock into an ignored asset folder, not fetched at runtime. The worker transformation fails if the preferred upstream source hash or any exact-once patch anchor changes; dependency receipts include the local-change notice and generated worker hash. Fresh checkouts must run `node scripts/build-ebook-converter.mjs --prepare-dependencies` before `--check`; ordinary library/Cybervault preparation does this automatically. The root builder uses that same recipe and includes its output receipt. No native Calibre/pdf2djvu acceptance is implied by browser tests, and no physical device/messenger-host acceptance is claimed.


The mandatory scan regression uses **original** odd-width JPX/JBIG2 fixtures, not supplied documents. It downloads the real multipage DjVu, reopens those saved bytes with MIT djvu-rs, verifies all four corners, real soft-mask transparency, rotation and an actual exported PNG, and checks mobile panning plus whole-book refusal/cancellation/recovery. It also holds a codec request to prove that cancellation stops the owned PDF worker instead of waiting indefinitely for a graceful termination acknowledgement. See [encoding research and comparison method](../../../../docs/djvu-encoding-research.md) for the distinction between raster IW44 and a segmented JB2/IW44/OCR document.

## Completion boundaries

This is a browser converter with an explicit supported subset, **not a JavaScript port of Calibre, pdf2djvu, Ghostscript, LibreOffice or every legacy ebook codec**. Unsupported formats remain listed honestly. There is **no installed or boot-tested QCOW2/Open GEE guest**; `tools/earthenterprise/` is a separate unexecuted build/runbook. These changes do not turn that runbook into a VM or validate MrSID/Fusion import/publish. The current rebuilt wiki XDC and focused JAR each pass local PDF conversion and independent graphics readback from extracted/empty directories. Historical SITE-K snapshots and current Android builds remain separately scoped; canonical reader/browser success does not certify every old artifact.
