# Local ebook → DjVu conversion

This converter is built into the **existing DjVu Reader**, also staged into the classic wiki, Webxdc and focused `wiki.in.a.jar`. No account, native plugin, API key, upload service, external font or runtime CDN. Select a local ebook, convert, download, then **Open in reader** to inspect it with the independent MIT djvu-rs decoder.

## Implemented browser routes

- **UTF-8 TXT / Markdown**: plain text, Markdown syntax retained.
- **HTML / XHTML**: text-only extraction, never inserting imported markup into the live DOM. Scripts, head/style and embedded media are not retained; no document URLs are fetched.
- **Unencrypted EPUB 2/3**: ZIP mimetype/container/OPF checks; chapters follow the spine. **Text only**: no source CSS, pictures, footnote links, TOC, font shaping guarantees, fixed-layout semantics or original pagination. Encrypted resources, including obfuscated fonts, fail closed rather than masquerading as supported DRM.
- **FB2 / FB2.ZIP**: FictionBook body text; an archive must contain exactly one FB2. Embedded pictures are omitted.
- **CBZ**: naturally sorted PNG/JPEG/WebP pages; no RAR/7z/ACE/TAR extraction or ComicInfo reordering.
- **PNG/JPEG/WebP**: a locally flattened page image, bounded by content-sniffed dimensions.

Output is an actual bundled multipage DjVu with **900×1350 pixels at 150 DPI (6×9 inches)** per page and real INFO DPI metadata. It is **lossy color IW44**, not JB2, OCR, selectable text, an accessible EPUB, a preservation master, a digital signature or a guarantee of smaller files. Keep the original and proof the converted text at normal reading size. Source images are fitted within a white page with margins and may be resampled.

Limits: **16 MiB input, 32 MiB declared ZIP expansion, 8 MiB per ZIP member, 256 entries, 300,000 text characters, 64 output pages, 6 MP image input, 32 MiB output, 180-second encoder deadline**. ZIP64, encrypted/split archives, symlinks, unsafe/duplicate paths and inconsistent directory sizes are refused before decompression. These are practical bounds, not a sandbox security proof. Cancel or opening another scan invalidates pending output. Closing clears the session, not prior plaintext downloads or physical RAM.

## Other ebook families — external recipes, not browser support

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

For PDF, `pdf2djvu` can retain text/metadata/bookmarks/hyperlinks depending on input and options; independently inspect them. DjVuLibre's `djvudigital` is another PDF/PostScript route but requires a working Ghostscript/DjVu configuration. For a scan/image set, `c44` encodes IW44 color pages; `cjb2` encodes bitonal pages; `djvm -c` assembles them. Avoid lossy symbol substitution for evidence documents. Complex PDF tables, mathematics, RTL/CJK text, accessibility, embedded fonts, links and annotations require a real proof, not just an exit code.

Use LibreOffice's sandboxed headless PDF export for an authorized office format it actually supports; Calibre does not universally import old DOC, Pages or every PDB variant. KFX support is version/plugin-specific. **ACSM and LCPL are acquisition/license files, not ebook page payloads.** No DRM bypass, vendor fulfillment, cloud account access or private ebook download is implemented. Do not install abandoned conversion plugins simply because a search snippet promises DjVu output.

## Source and build

Browser codec: DjVu.js 0.5.4 GPL-2.0-only, pinned npm source hash and corresponding source in `djvu-corresponding-source.zip`. Decompression helper: fflate, MIT notice in `fflate-LICENSE`. Original authored converter code is GPL-2.0-only. MIT djvu-rs remains the separate viewer decoder.

At repository root:

```sh
node scripts/build-postcard-forge.mjs
node scripts/build-ebook-converter.mjs
node scripts/build-ebook-converter.mjs --check
node --test tests/ebook-converter.test.mjs
node tests/ebook-converter-browser.mjs
```

The compressed corresponding-source archive includes the exact upstream `src/`, pngjs browser and preferred `lib/` sources, licenses, source lock, local package manifest and build recipe. Extract it, install pinned `esbuild@0.28.2` with `npm install --ignore-scripts`, then `npm run build`. The root builder uses that same recipe and includes its output receipt. No native Calibre/pdf2djvu acceptance is implied by browser tests, and no physical device/messenger-host acceptance is claimed.
