# gpub library conversion — 2026-12-17

Batch conversion of the EPUB collection on Google Drive to Gempub (`.gpub`),
plus the reader-side and converter-side changes the batch exposed. 32 `.gpub`
files, all validated against the reader's own parser (`parseGpub`), uploaded
to the owner's Drive **`gpub`** folder (folder link/ID withheld in the public
copy, per the private-cloud-identifier policy).
Original EPUB bytes were never modified; they stay in Drive and in the
git-ignored `google_drive/epub/` staging area.

## Tooling

- Primary converter: `tools/epub2gpub.py` (Python port of upstream epub2gpub
  v0.3; mirrors its p/h1–h3 extraction rules).
- `tools/epub-to-gpub.py` (richer extractor) used for one book whose source is
  a calibre table-layout epub (see *Anomalies*).
- Reader: `tools/gpub-reader/` (single-file offline HTML, CSP-pinned) and the
  new Android shell `apps/gpub-reader-android/` (CI-built debug APK).

## Bugs found and fixed during the batch

| Bug | Symptom | Fix |
| --- | --- | --- |
| Reader 512-member ZIP bound | *Agatha Christie COMPLETE* (2,078 chapters) and *Hardy Boys* (1,268) failed to open | bounds raised to 8,192 members / 8,192 ToC entries |
| Converter: chapter named `index.xhtml` | photo books' content chapter clobbered the archive `book/index.gmi` ToC (duplicate ZIP members) | reserved-name dedupe (`index-2.gmi`, …) |
| Converter: duplicate basenames across dirs | *Hardy Boys* (58 books, per-book folders) produced ~250 duplicate members | deterministic stem dedupe (`-2`, `-3`, …) |
| Converter: upstream drops all images | 3 Japanese photo books converted to cover-only | new opt-in `--images` mode: copies images to `book/images/` with in-position gemtext links (default unchanged) |
| Reader: links assumed `book/` layout | root-layout archives (`index.gmi` at root, `chapters/…`) rendered inert | link resolution is now index-relative with archive-root/`book/` fallbacks |
| Reader: lexicographic chapter order | prev/next ignored the Gempub reading order | prev/next now follow the index link order; unlisted chapters appended |
| CI: missing `npm ci` | jsdom absent on the runner | workflow installs pinned deps first |

## Library (32 books, 4,950 chapters, 192 inline images, 49.2 MB)

All books parse cleanly. Notables:

- **Hardy Boys, 58-book omnibus** — 1,268 chapters, 5.9 MB.
- **Agatha Christie COMPLETE** — 2,078 chapters, 12.8 MB.
- **Miss Marple Collection** — 363 chapters.
- **World English Bible** — 68 chapters.
- **【Urabon】山本順子《舞姫》 / 相原由美《体験gal》 / 大空明日香《Asuka》** —
  photo books, 32 / 45 / 89 inline images each (converted with `--images`).
- Tassajara series (6), Zen/mindfulness titles (10), reference and fiction
  singles.

## Anomalies (kept honest, not papered over)

- **Zen Mind, Beginner's Mind** — source is a calibre *table-layout* epub
  (prose lives in `<table>` cells, no `<p>` structure). The upstream-mirror
  extractor could only see 2 chapters; converted instead with
  `tools/epub-to-gpub.py` (27 chapters, full prose). Root-layout archive.
- **Mountain Record of Zen Talks** — source epub is a genuine stub: zero
  content documents over 2 KB, metadata title literally "test". Converted as
  found (1 chapter, <1 KB); nothing to recover. Likely a bad upload at the
  source.
- Everything else converted cleanly with the upstream-mirroring rules.

## Where things live

| What | Where |
| --- | --- |
| Converted library (Drive) | folder `gpub` (owner's Drive; link withheld in the public copy) |
| Local staging (git-ignored) | `google_drive/epub/` (sources), `google_drive/gpub/` (outputs) |
| Reader (single HTML file) | `build/gpub-reader/gpub-reader.html` via `node tools/gpub-reader/build-gpub-reader.mjs` |
| Android APK | `apps/gpub-reader-android/` + workflow `gpub-reader-apk.yml` (debug APK as CI artifact) |
| Tests | `tests/gpub-reader*.mjs`, `tests/epub2gpub_test.py`, `tests/gpub_reader_android_source_test.py` |

## Phone workflow

1. Grab the debug APK from the `gpub-reader-apk` workflow artifacts and
   sideload it (review build, debug-signed).
2. Download any `.gpub` from the Drive `gpub` folder to the device.
3. Open in the app — fully offline; no permissions requested.

The APK deliberately does **not** embed the library: the books are private
user content kept out of git, and bundling 49 MB would also sit against the
repo's 100 MB APK ceiling. Books open from device storage instead.
