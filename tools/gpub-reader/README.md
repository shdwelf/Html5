# gpub-reader — offline Gempub (gpub) ebook reader

A self-contained, offline, single-file browser reader for **Gempub** (`.gpub`)
ebooks — the Gemini-protocol ebook format (a ZIP of gemtext `.gmi` files with a
`metadata.txt`). Companion to the repo's `tools/epub2gpub.py` converter.

## What it does

- Opens a local `.gpub` file via a file picker or drag-and-drop.
- Parses the bounded ZIP container (stored + DEFLATE members, CRC-32 verified,
  zip-bomb/traversal guards) — data-only, nothing executed.
- Shows `metadata.txt` (title, author, language, Gempub version, license), the
  cover image (if present), and a table of contents built from the index
  gemtext.
- Renders chapters (gemtext → escaped, inert HTML) with prev/next buttons,
  TOC links, keyboard arrows, and `#c=<chapter>` hash routing.
- External (non-chapter) gemtext links are rendered as inert text, never as
  live hyperlinks.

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
jsdom. The build is deterministic across timezones.

Produced reader verified against real converter output (`world-english-bible.gpub`,
68 chapters; the Asuka photo book with its cover image).

## Files

- `gpub-core.mjs` — bounded ZIP/gemtext/metadata parser + safe renderer.
- `gpub-reader-ui.js` — browser UI runtime (inlined at build time).
- `build-gpub-reader.mjs` — deterministic single-file builder + provenance.
