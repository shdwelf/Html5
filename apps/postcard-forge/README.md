# Postcard Forge

A standalone HTML5 studio, not an enrollment in a mailing service. All runtime assets and corresponding DjVu source ship in `postcard-forge.xdc` (a ZIP). Open `index.html` through a static HTTP server for browser use. No runtime CDN, account, telemetry, background external requests, address persistence or postage purchase.

## Working surfaces

- Ten original illustrated SVG fronts, editable caption/context/color/type size, drag and keyboard placement, gallery filters and mobile template selector.
- Back: message, recipient/address/return fields, optional **NOT A STAMP** placement box. Local US state/ZIP **syntax only**, not USPS deliverability validation or a carrier response.
- PNG, JPEG and WebP import: content-sniffed, 10 MiB / 12 megapixel precheck, local re-encoding, no remote URLs or active SVG. Drops and file picker both work.
- Self-contained DjVu import: local **DjVu.js 0.5.4** worker, one-based page selection, 64-page / 12-megapixel limit, no indirect linked-file fetch. Scans become an image layer; no OCR or recovered vector/text layer is claimed.
- SVG export is the layered master, PNG is 300 DPI by pixel dimensions (no guaranteed PNG pHYs metadata), PDF is a real two-page flattened **RGB 300-DPI** file, and DjVu is a real two-page **lossy IW44** document with 300 DPI INFO metadata. Not JB2 encoding, PDF/X, CMYK, a lossless preservation master or an approved printer proof.
- Six new US Letter stationery sheets: V-mail-inspired personal letter, folding letter, four small notecards, correspondence log, cipher wheel and perpetual date keeper. These are original functional designs, **not reproductions of LWA artwork or official military forms**.
- Guide strokes do not export. Trim is **6 × 4 in**. Optional bleed adds **0.125 in outside** every edge: 6.25 × 4.25 in / 1875 × 1275 px, with a PDF TrimBox. The safety rectangle is 0.25 in inside trim. A 4.75 × 0.625 in bottom-right barcode zone is kept blank on the back. Physical stock, finish, flexibility, printer margins, color and duplex alignment still require a proof.
- Explicit project download/reopen, validation before replacement, cancellation and revision guards. Projects and print files are **plaintext**. Nothing is saved automatically. Clearing a session does not erase downloads or promise memory zeroization.

## References with their limits

`data/postal-reference.json` is a static, dated reading of USPS Notice 123, not a live rate API. Retail single-piece dimensions are not the commercial 9 × 6 in card class. An ordinary 6 × 4 card is too small for EDDM Retail flats. The EDDM calculator is only a dimensional/weight/quantity precheck, never full eligibility certification. No paid indicium, carrier barcode, fake stamp, discount entitlement or guaranteed trial credit is generated. Stamps.com controls its own terms and authorized stock workflow.

`data/letterwriters-downloads.json` indexes 20 PDF links and two PNGs found on LWA's public archival homepage; it does not mirror those files or establish their individual current availability, historical completeness, authorship licenses or reproduction permission. Archived V-mail evidence and retrieval failures are recorded separately in the repository research note. Member credentials are neither embedded nor needed for the public index.

`data/usgs-earth-sitemap.json` is a manually transcribed thematic projection of the 15 TNM top-level families read through the API, including child variants and proposed ingestion routes. It is not all USGS programs, an authenticated raw capture, a product-level nationwide inventory, a downloaded tile cache or an imported Earth Server database. Fusion/Earth Server was **not installed**; imported source bytes are **0**, built database bytes **unknown/not measured**. Source CRS, vertical datum, scale, rights and NoData must survive any conversion.

The **unbuilt** archival CentOS lab Dockerfile lives under `tools/earthenterprise/`; `node tools/usgs-storage-inventory.mjs` produces a deterministic, hash-recorded inventory of the actual retained Dalton evidence, separating USGS elevation from City trails and metadata. These are not browser backends. No map-art downloader, universal dataset planner, installed Fusion/Server or encrypted bootable QCOW2 is claimed. The VM/import/database acceptance work remains open.

`book-printing/index.html` adds four original downloadable/printable calibration sets (A4 / US Letter, 8 / 16 pages), with explicit sheet-side page order and 25 mm scale checks. Print at actual size and physically proof duplex/nesting. These are not copies of ClickBook/LWA artwork or an arbitrary PDF-imposition engine. A separate bounded Archive.org reference download is documented in `docs/document-workshop-research.md`.

## Build and tests

From repository root, with locked Node dependencies installed:

```sh
node scripts/build-postcard-forge.mjs
node scripts/build-postcard-forge.mjs --check
node --test tests/postcard-forge.test.mjs
node tests/postcard-forge-browser.mjs
node tools/serve-postcard-forge.mjs
```

The builder validates the unmodified upstream source lock, applies the exact-hash-locked unsigned ZP encoder carry correction documented in `vendor/djvujs/LOCAL_CHANGES.md`, includes that transformation with corresponding source/notices, and emits a deterministic root `postcard-forge.xdc`. For just the vendored library, in `vendor/djvujs/` install the pinned `esbuild@0.28.2` dev dependency with `npm install --ignore-scripts`, then `npm run build` (or `node build.mjs --check`). The pngjs 5.0.0 browser file, preferred `lib/` sources and MIT license are included. The root builder uses that same recipe. No upstream npm install scripts were executed to acquire DjVu.

**Licensing:** the Forge application and DjVu.js library are GPL-2.0-only; full license and source accompany the bundle. The upstream viewer's Unlicense does not remove GPL obligations for the embedded library. pngjs is MIT, with its notice retained. External LWA, map and imported artwork retain their own rights.

**Acceptance boundary:** real Chromium and extracted-package checks are not native Android, actual messenger/Webxdc-host, physical printer, postal, carrier-account, Earth Server installation or security-audit acceptance. This candidate is intentionally not added to the reviewed app catalog/APK or older JAR, and must not inherit those releases' native receipts.
