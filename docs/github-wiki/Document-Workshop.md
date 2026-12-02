# Document Workshop

The maintained instructions also live in `.github/copilot-instructions.md`; this page is a **selected, public-safe wiki draft**, not evidence that GitHub Wiki has been published.

## Local books and printing

- `public/apps/djvu-reader/` is the canonical reader. Its ebook desk converts bounded local TXT/Markdown/HTML, unencrypted EPUB/FB2 and PNG/JPEG/WebP/CBZ into real lossy IW44 DjVu. It also bundles the locked PDF.js runtime/fonts/codecs, body-text DOCX/ODT/RTF, bounded raw/PalmDOC MOBI6/PalmDOC and single-document HTMLZ/TXTZ routes. Unsupported KF8/KFX/HUFF, DRM and older Office/PostScript are not silently converted. Keep the original accessible ebook. It does not add OCR, preserve complex layout or remove DRM.
- The pinned GPL-2.0-only DjVu.js encoder and exact corresponding source accompany current rebuilt converter deliveries; MIT djvu-rs is the separate viewer. See `docs/djvu-source-review.md` for version/API, patent and distribution caveats, including PDF.js license compatibility review. Prepare the ignored PDF.js assets first with `node scripts/build-ebook-converter.mjs --prepare-dependencies`. Run `scripts/build-ebook-converter.mjs --check`, the Node converter suite and `tests/ebook-converter-browser.mjs` after changes.
- `apps/postcard-forge/` supplies original 6×4-inch postcard masters, local image/DjVu import and PDF/PNG/SVG/DjVu output. It is a candidate, not an accepted native printer/Android/Webxdc-host release.
- Booklet calibration forms under `apps/postcard-forge/book-printing/` are original, not copies of commercial ClickBook layouts. Print at 100%, proof duplex orientation, fold and verify every page before printing a book.
- ClickBook is proprietary software still advertised commercially by Blue Squirrel. An archived demo or the term “abandonware” does not authorize copying its driver or templates. Bookbinder-JS is a separately licensed open-source PDF-imposition lead, not a bundled dependency.

## Rebuild and delivery

```sh
node scripts/build-postcard-forge.mjs
node scripts/build-ebook-converter.mjs
node scripts/build-backlog-apps.mjs
node scripts/build-html5-browser-catalog.mjs
node scripts/build-wikiinajar-xdc.mjs
JAVA_HOME=/path/to/jdk node scripts/build-sgv-delivery.mjs
node scripts/build-html5-browser-catalog.mjs
SGV_JAR_INTEGRATION=1 node --test tests/sgv-jar.test.mjs
```

The focused executable JAR is generated under `artifacts/sgv/` (ignored binary, retained locally and as the successful SGV review workflow artifact, not a second committed source archive). Browser wiki and JAR share one hash-verified atlas payload in `media/`, with all runtime assets local. Public corpus exclusions must remain in force; never publish the whole docs directory as a wiki.

## Evidence, not implied execution

Network Bench's source desk keeps dated UCSB/UUCP/NNTP source claims separate from imported port observations. Historical news reports are not current service checks. Ghidra needs a supported **JDK** (the headless control uses Temurin/OpenJDK 21), not a JRE alone. Archive names, hashes, entropy and DOS extenders do not prove encryption; use only authorized local files and never run unknown executables.

CASEFILES requests only the restricted canonical Ramrod ZIP, with no mirror/session bypass. Streamed byte count and SHA-1 must match **before** unpacking; mismatch/refusal clears recovered member actions. A measured SHA-256 accompanies a successful identity check, not a safety or licensing certification. The unrelated Railroad Runner `rrr.ZIP` and the repository's HTML-wrapper ZIP are not acquired Ramrod executables. Native Ghidra PR controls use original synthetic bytes only; inspect exact-head CI reports, not the existence of a workflow file, for success.

Earth Enterprise's legacy CentOS Dockerfile is an unexecuted archival build candidate. No installed encrypted bootable QCOW2, Fusion import, published globe or measured database is supplied by an empty disk or by these instructions.

## Remote wiki status

`hasWikiEnabled` was true, but probing `https://github.com/shdwelf/Html5.wiki.git` returned “Repository not found.” GitHub's documentation says to create an initial wiki page before cloning. Initialize/access the wiki through the normal repository UI, then review and publish **this page only** under the repository's publication rules. `tools/wikiinajar/sync-docs.mjs` updates the bundled wiki, not GitHub Wiki. No remote wiki edit has been claimed.

References: [GitHub wiki editing](https://docs.github.com/en/communities/documenting-your-project-with-wikis/adding-or-editing-wiki-pages), [Blue Squirrel ClickBook](https://www.bluesquirrel.com/products/clickbook/), [Bookbinder-JS](https://github.com/momijizukamori/bookbinder-js).
