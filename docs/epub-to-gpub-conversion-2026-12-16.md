# EPUB → Gempub (gpub) conversion — 2026-12-16

Requested: convert all remaining EPUB files to gpub with
[epub2gpub](https://gitlab.com/mars2klb/epub2gpub) (v0.3), in the context of
the [greader](https://tildegit.org/sloum/greader) project.

## Tooling reality and the port

- The upstream converter is **Nim** source on gitlab.com; this sandbox has no
  Nim toolchain and gitlab.com is outside its egress allowlist, so the
  upstream binary could not be built or fetched here.
- `tools/epub2gpub.py` is a **faithful stdlib-Python port** of upstream v0.3,
  written from the fetched upstream sources (`epub2gpub.nim`,
  `html2gem.nim`). It reproduces the Gempub layout and conversion rules:
  - archive = zip with `metadata.txt` at root (`title`, `gpubVersion: 1.0.0`,
    `cover`, `index: book/index.gmi`, `author`, `language`, `charset: UTF-8`,
    `license`, `version`) and `book/index.gmi` + chapter `.gmi` files;
  - block rules: only `p / h1 / h2 / h3 / hr` emit output; `br` → space;
    `<a class="epub-type-noteref">` footnote markers stripped;
  - empty spine items become `### {title}` section headers in the index,
    non-empty ones become `=> {name}.gmi {title}` links;
  - default archive name `{author}_{title}.gpub` (lowercase, underscores).
- One deliberate relaxation, documented in the tool docstring: upstream
  hard-codes the Standard-Ebooks layout (`epub/text/<idref>`); the port
  resolves the OPF via `META-INF/container.xml` and the manifest, so ordinary
  epubs convert. Everything else matches upstream behavior.
- Gempub spec: <https://codeberg.org/oppenlab/gempub> — `.gpub` =
  `application/gpub+zip`, index file required, metadata keys as above.

## Conversion results (all local EPUBs)

| Source | Result | Notes |
| --- | --- | --- |
| `google_drive/epub/大空明日香《Asuka》 (z-library).epub` (6.6 MB) | `google_drive/gpub/… .gpub`, 46,855 B | **zh photo book**: 90 image plates + SVG title page, no text; per upstream rules both spine items became `###` headers and cover/metadata are preserved. Faithful but textless — that is what upstream produces for image books too. |
| `assets/greeran/world-english-bible.epub` | `google_drive/gpub/world-english-bible.gpub`, 1,330,761 B | 68 spine documents → 68 `.gmi` chapters + index TOC; lang `en`. Output parked in the drop zone (not `assets/`) so the public-app inventory hashes are untouched. |
| `.cache/ebook-converter/synthetic.epub` | 617 B gpub | smoke test: 2 chapters, footnote-marker stripping verified |
| `.cache/ebook-converter/unsafe.epub` | 617 B gpub | contains a `../escape.txt` zip-slip entry; never extracted (zip reads are name-keyed), output identical to synthetic |
| `.cache/ebook-converter/encrypted.epub` | 617 B gpub | carries `META-INF/encryption.xml` (fixture simulates DRM flag); content was plaintext so conversion succeeded — noted for honesty, fixture only |

Both book gpubs were zip-structure-verified and **uploaded to the shared
conversions folder** alongside the existing DjVu deliveries; identifiers are
recorded in the private `.cache/ebook-batch/ledger.md` (two new rows) and
deliberately kept out of this public doc per the wiki privacy preflight.

## Not convertible here (egress-honest)

Two further EPUBs exist only on the cloud drive — *Hardy Boys complete series*
(12.1 MB) and *The Complete Miss Marple Collection* (7.5 MB). The connector's
text extraction does not support `application/epub+zip`, and download URLs
resolve to hosts outside this sandbox's egress allowlist, so neither can be
pulled local for conversion. If either is dropped into `google_drive/epub/`
(or any workspace path), `python3 tools/epub2gpub.py <file>` converts it in
seconds. This also means the Prairie-Texas full-text grep of the Hardy Boys
corpus stays Drive-bound (see
[franklin-dixon-prairie-texas-quote-2026-11-17.md](franklin-dixon-prairie-texas-quote-2026-11-17.md)).

## greader status (ENS-10 context)

tildegit release probe: **greader v0.7 (2026-05-05)** is the first tagged
release — opens/parses gpub, TOC navigation, metadata + cover display,
chapter reading. Only prebuilt artifact is `greader_linux_x86_64.tar.xz`
(8.6 MiB); **no Android APK exists upstream**, so the gpub-on-Android path
(ENS-10) remains build-from-source with a Go toolchain — unchanged from the
2026-12-16 re-check posted on the Linear issue.
