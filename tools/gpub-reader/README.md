# gpub-reader — offline Gempub (gpub) ebook reader

A self-contained, offline, single-file browser reader for **Gempub** (`.gpub`)
ebooks — the Gemini-protocol ebook format (a ZIP of gemtext `.gmi` files with a
`metadata.txt`). Companion to the repo's `tools/epub2gpub.py` converter.

## What it does

- Opens a local `.gpub` file or a ZIP bundle containing one or more `.gpub`
  books via the file picker or drag-and-drop. It identifies a bundle from its
  ZIP members rather than trusting the selected filename. Bundles show a chooser
  so you can pick a book to read; every nested book is validated as its own
  Gempub ZIP.
- Parses the bounded ZIP container (Store method 0, DEFLATE method 8, and ZIP
  LZMA method 14; CRC-32 verified with size, dictionary, zip-bomb, and traversal
  guards) — data-only, nothing executed.
- Shows `metadata.txt` (title, author, language, Gempub version, license), the
  cover image (if present), and a table of contents built from the index
  gemtext.
- Renders chapters (gemtext → escaped, inert HTML) with prev/next buttons,
  TOC links, keyboard arrows, and `#c=<chapter>` hash routing. **Reading order
  follows the index link order** (per the Gempub layout), with unlisted
  chapters appended.
- **Images render inline**: gemtext links to image members (jpg/png/gif/webp/
  svg/avif) become `<figure><img>` served from caller-created blob URLs, so
  photo books (converted with `epub2gpub.py --images`) are fully readable.
- External (non-archive) gemtext links are rendered as inert text, never as
  live hyperlinks. Archive layouts resolve links relative to the index file
  (both `book/` and root-style layouts work).

## Safety posture

- **No network, no storage, no upload.** The file never leaves the device.
- Single HTML file with a hash-pinned Content-Security-Policy
  (`default-src 'none'`, `connect-src 'none'`, `worker-src 'none'`, etc.).
- All book content is treated as inert data and HTML-escaped; no scripts,
  event handlers, or external URLs from the book are ever emitted.
- Not affiliated with the Gempub project; the spec link in the UI is a
  user-initiated documentation reference only.

## Build and test

```bash
node tools/gpub-reader/build-gpub-reader.mjs   # writes build/gpub-reader/gpub-reader.html
node --test tests/gpub-reader.test.mjs tests/gpub-reader-ui.test.mjs
```

`gpub-core.mjs` is environment-agnostic (Node ≥18 and browsers), so the parser
is unit-tested in Node; `gpub-reader-ui.test.mjs` drives the built page in
jsdom. The build is deterministic across timezones. Bounds: 32 MiB per
container, 8192 members (omnibus editions have thousands of tiny chapters),
8 MiB per member, 64 MiB expanded per book, 200× ratio, 4096 images, and a
16 MiB maximum LZMA dictionary. ZIP bundles are limited to 64 nested books and
128 MiB total expanded book content.

An offline **Android APK** wrapping this page lives in
`apps/gpub-reader-android/` (CI-built; zero permissions). It also includes a
native EPUB → Gempub converter: root `metadata.txt` in an EPUB is optional, an
external sidecar may override it, and an in-app Gempub-syntax metadata editor
can create or replace fields before conversion. OPF metadata fills omissions.
The output Gempub always contains `metadata.txt`; the converter can emit
standard ZIP Store, Deflate, or LZMA (method 14) members. The browser reader
supports all three. LZMA may not be supported by every third-party ebook reader;
Store/Deflate remain available. Conversion and export are explicit and local
unless the user chooses a cloud-backed provider.

Produced reader verified against real converter output: a 32-book library
including the World English Bible (68 chapters), the Hardy Boys 58-book
omnibus (1,268 chapters), the Agatha Christie complete collection (2,078
chapters), and three Japanese photo books with 32–89 inline images each.

## Files

- `gpub-core.mjs` — bounded ZIP/gemtext/metadata parser + safe renderer.
- `gpub-reader-ui.js` — browser UI runtime (inlined at build time).
- `vendor/lzma-d.js` — bundled byte-preserving LZMA decoder for ZIP method 14
  (license and source attribution in `apps/gpub-reader-android/THIRD_PARTY_NOTICES.md`).
- `build-gpub-reader.mjs` — deterministic single-file builder + provenance.
