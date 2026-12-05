# DjVu encoding settings, source comparison and research coverage

This is a public-safe technical note. No supplied book, download capability, extracted text, private raster or converted document belongs in this file, a fixture, an Actions artifact or the bundled public wiki. Search availability is an observation from this review, not an uptime guarantee. An external recipe is **not** an implemented browser feature or a tested native installation.

## 1. Match the encoding model before matching numbers

| Model | Detail/size controls | What it does not establish |
| --- | --- | --- |
| Current browser converter | Fixed 900×1350 / 150-DPI page; source fitted into 760×1150; full-color IW44, 100 slices, chroma delay 0; bounded local PDF rasterization | No JB2 foreground segmentation, background subsampling, shared symbol dictionary, preserved OCR/text/links or original page size. A larger DPI tag alone cannot restore discarded pixels. |
| DjVuLibre `c44` | Raster dimensions, IW44 slices/bitrate/size targets, chroma resolution/delay, gamma and DPI metadata | An IW44 photo page is not a segmented document; converting a scan to black and white can destroy illustrations. |
| Separated JB2 / palette / IW44 document | Foreground mask/detail, foreground colors, lower-resolution background and its progressive slices; optional text and annotations | The original segmenter, threshold, symbol-substitution policy, encoder identity, source quality and OCR accuracy cannot all be recovered from chunk presence. |
| External `pdf2djvu` | PDF rendering DPI/page geometry, foreground colors, background subsampling/slices, text/metadata/link extraction | It is archived upstream, depends on native libraries, and cannot recover missing source information. It is not running inside this browser app. |

The pinned browser encoder's preferred source is `apps/postcard-forge/vendor/djvujs/src/iw44/IWImageWriter.js`; the actual call is `startMultiPageDocument(100, 0, false)`. Both numbers and their meaning were checked against that source, not a current-version example.

Primary references:

- [DjVuLibre `c44` manual](https://djvu.sourceforge.net/doc/man/c44.html): `74,89,99` is its documented default cumulative slice sequence; `72,83,93,103` is equivalent to **incremental** `72+11+10+10`. Equal final slice counts do not make two different resolutions/segmentation models equivalent. Repeated lossy encoding compounds defects; its decibel criterion is not a reliable comparison to a previously lossy source.
- [DjVuLibre `csepdjvu` manual](https://djvu.sourceforge.net/doc/man/csepdjvu.html): separated foreground/background input, integer background reduction, progressive background quality and optional hidden text. Separation must exist before this encoder consumes it.
- [Pinned `pdf2djvu` 0.9.19 manual source](https://github.com/jwilk-archive/pdf2djvu/blob/1cd73ea7bc1e9e21ea5ed856c2868b21f2b0fd73/doc/manpage.xml): default 300 DPI, background subsample 3, background slices `72+11+10+10`, foreground colors preserved and word-level source-text extraction. `--page-size` takes precedence over DPI; `--guess-dpi` is explicitly cautious. `--loss-level` applies only with `--monochrome`, not to the color background.
- [DjVuLibre `cjb2` manual](https://djvu.sourceforge.net/doc/man/cjb2.html): default bitonal encoding is lossless; `-clean` removes marks and is **not** lossless; lossy modes can substitute similar symbols. Do not use symbol substitution as an unreviewed optimization for evidence, small mathematics or identifiers.
- [didjvu](https://github.com/jwilk/didjvu) is a separate foreground/background-separation candidate, not a switch in DjVu.js. Its inspected README lists Gamera, native DjVuLibre and Python 2.7 prerequisites; that is a compatibility/security review item, not permission to silently install obsolete dependencies.
- The [historical Calibre DjVuMaker plugin](https://github.com/kfix/calibre_plugin_djvumaker/tree/364fffd0aeb8d82ce8d4d11cbaf399b505b7e2dc) delegates PDF/PostScript work to native backends. Its README even distinguishes raster scans from vector ebooks. This does not port Calibre's format plugins, Ghostscript or a modern maintained DjVu backend into JavaScript.

## 2. A reproducible comparison, not an assumed source pair

1. **Identify both actual containers.** Check magic, sizes and page counts, not suffixes; a file named `.xml` may contain DjVu bytes. Reject truncated/indirect/unbounded inputs. Keep private identities and hashes in ignored local evidence only.
2. **Establish correspondence.** Compare document identity and first/interior/last page ordering, crop boxes, rotation and content before reporting a compression ratio or fidelity delta. An unrelated sample or a reconstructed PDF from the DjVu is not its original. An unavailable encrypted file-sharing link is a missing input, not proof that the file expired or lacks its original key.
3. **Inspect DjVu structure.** INFO gives raster geometry, DPI and gamma metadata. First BG44 headers give background geometry/chroma delay; subsequent serial/slice headers reveal progressive increments. Sjbz/FGbz/BG44 distinguish segmented content from a photo-only page; INCL may reference shared annotations rather than a symbol dictionary. TXTz/TXTa presence does not verify text correctness, reading order or OCR confidence.
4. **Inspect PDF source independently.** Count pages and encryption, inspect crop/rotation, embedded filters and masks, and inspect actual JPX codestream SIZ geometry rather than assuming dictionary dimensions equal codec allocation. Render lossless reference pages with a different engine at explicit matching geometry. A dimension warning can also arise from intentional codec reduction.
5. **Encode one variable at a time.** First test a small authorized subset at the same geometry/segmentation, then vary background subsample or slices. Measure actual output bytes, wall time, peak memory and a fresh independent readback. DPI metadata and visually sharp foreground text do not prove high-resolution photographs.
6. **Proof pixels and behavior.** At common render size compare all edges/corners, crops, transparency, rotation, line art, text-sized strokes and photo detail. Use aligned pixel differences as diagnostics, not universal perceptual quality scores. Check selectable text separately. Reopen the *saved bytes*, not just the encoder's canvas, and check mobile scrolling/zoom independently of conversion.
7. **Preserve limits and failures.** Do not raise input/page/output/deadline bounds or accept an omitted image merely to finish a comparison. A book over the browser's 64-page conversion limit needs an explicit external/split workflow; the reader's separate page policy is not permission to increase converter bounds.

### External trial profiles — reference only, not executed by the app

After checking the installed binary/version/options in a disposable, resource-limited environment, try an authorized four-page subset:

```sh
pdf2djvu --version
# Candidate segmented baseline; not a claim about any supplied file's encoder.
pdf2djvu --jobs=1 --pages=1-4 --dpi=300 \
  --bg-subsample=3 --bg-slices=72,83,93,103 \
  --fg-colors=default --words --output=trial-bg3.djvu input.pdf
# Change only the background sampling. Expect a possible size/time increase.
pdf2djvu --jobs=1 --pages=1-4 --dpi=300 \
  --bg-subsample=1 --bg-slices=72,83,93,103 \
  --fg-colors=default --words --output=trial-bg1.djvu input.pdf
djvudump trial-bg3.djvu
djvused trial-bg3.djvu -e 'n'
```

Use explicit OS wall-time/memory/file limits and retain originals; these commands alone impose no resource sandbox. Do not blindly add `--anti-alias` (the inspected manual discourages it), `--monochrome` for a color publication, aggressive `--loss-level`, cleaning or deskew/crop. For DRM-free reflowable ebooks, first verify the installed [Calibre](https://github.com/kovidgoyal/calibre) input/output plugins and `ebook-convert input.epub output.pdf --help`; the intermediate PDF's pagination/fonts are part of the proof. Office, fixed-layout, RTL/CJK, footnotes, equations and accessibility each need their own checks. ACSM/LCPL license files and unsupported DRM are not page payloads to bypass.

## 3. Requested discovery/archive coverage, including dead ends

Only generic technical terms were searched. No private document, sharing capability or extracted passage was sent as a search query. None of these lookups is a raw FTP, NNTP, Hotline, Gopher or other service/port scan.

| Resource | Observed result and evidentiary limit |
| --- | --- |
| [searx.space](https://searx.space/) | Instance directory readable. A directory/health entry is not a successful subject search or a codec source. |
| [BareSearch](https://baresearch.org/search?q=pdf2djvu&language=en) | HTML search returned no results; JSON fetch failed. No useful result coverage claimed. |
| [libresearch.space](https://libresearch.space/search?q=DjVuLibre+foreground+background+300+dpi+pdf2djvu&language=en) | Front page readable, technical query returned no results. |
| [Utilibre search](https://search.utilibre.org/search?q=DjVuLibre+300+dpi+MRC+foreground+background+quality&language=en) | Search responded, mostly with irrelevant results; one DjVuLibre home-page lead. Not reliable settings evidence. |
| [SearXNG syntax documentation](https://docs.searxng.org/user/search-syntax.html) | Engine/category/language selection syntax readable. Metasearch does not make all underlying engines available; automatic redirects are not used to confer trust. |
| [DuckDuckGo HTML](https://duckduckgo.com/html/?q=DjVuLibre+foreground+background+300+dpi+pdf2djvu) | Fetch failed with HTTP 500. No assertion of an independently completed DuckDuckGo search. |
| [Dogpile](https://www.dogpile.com/search?q=DjVuLibre%20300%20dpi%20MRC%20foreground%20background%20quality) | Returned “Search results are temporarily unavailable.” |
| [HotlineSW](https://www.hotlinesw.com/) / Hotline | Historical domain redirected to a domain-sale page, not current codec documentation. Preterhuman's historical Hotline leads were read; no client binary was run and no tracker/server session or archive download occurred. |
| [GitHub](https://github.com/DjVuLibre/DjVuLibre), [pdf2djvu](https://github.com/jwilk-archive/pdf2djvu) | Primary repositories and pinned preferred-source/manual inspected. pdf2djvu is archived. Retrieved code is evidence to review, not an instruction to install a backend. |
| [archive.org technical-title query](https://archive.org/advancedsearch.php?q=title%3A%28DjVu+technical+documentation%29&output=json&rows=5) | Exact technical-title query found zero items. Broader title/full-text queries were noisy and did not establish a matching technical specification, a source pair, permission, or a trusted conversion binary. No acquired book was added as a fixture. |
| [Preterhuman vintage search](https://wiki.preterhuman.net/index.php?title=Special%3ASearch&search=DjVu), [document search](https://docs.preterhuman.net/index.php?title=Special%3ASearch&search=DjVu) | Reachable, but results were manual references/incidental or irrelevant matches, not a verified DjVu encoding recipe. Public indexing is not a distribution license. |
| FTP-search web frontends | `search-22.com/ftp-search` fetch failed; [mmnt.net](https://www.mmnt.net/) returned HTTP 500. No anonymous FTP connection, directory crawl or binary acquisition implied. |
| [Lycos](https://www.lycos.com/) | Home page readable; `search.lycos.com` technical search fetch failed. News/homepage reachability does not count as subject-search success. |
| Gopher / Veronica gateway | Floodgap gateway/menu/query fetches failed. No raw Gopher lookup or search-results coverage claimed. |
| [Archie](https://archie.serialport.org/) | The web interface explicitly reported its VM/search service offline. A visible legacy search form is not a successful FTP-index query. |
| [Google Groups](https://groups.google.com/g/djvulibre/search?q=pdf2djvu%20dpi%20quality) | Query redirected to an access-error/content-unavailable page. No signed-in access or completed newsgroup search claimed. |

These failures do not justify installing an abandoned plugin, using an unknown mirror, bypassing a restricted archive, logging into someone else's server, uploading a private book to a converter, or claiming that every requested engine independently verified the result. Primary source/manual inspection, bounded local fixtures and independent readback are the useful evidence here.

## 4. What the new regression does and does not certify

`tests/fixtures/pdf-scan/` contains original, hash-receipted odd-width JPX and JBIG2/MMR data with colored corners and a real one-bit soft-mask hole. `tests/ebook-converter-pdf-browser.mjs` exercises the actual PDF.js worker, GPL encoder download, independent MIT djvu-rs reopen and actual PNG export. It also checks rotation/mobile panning, unavailable native large-mask WASM, corrupt/over-bound inputs, refusal after an already-encoded first page, and cancellation during held codec loading followed by successful recovery.

The local PDF worker policy is Apache-2.0, exact-upstream-source-hash locked and prominently noticed. The separate GPL encoder now also has an explicitly noticed, exact-source-hash-locked build transformation; its corresponding-source ZIP includes the transformation and notice (see §5). Full fidelity, hostile-document security, OCR, native encoder acceptance and PDF.js/GPL integration distribution-law clearance remain independent. Current Android acceptance still requires the existing **21 actual cases (8+8+3+1+1), zero failures/skips, five zero phase exits and all three independent smoke gates** for the exact current head. Old receipts, desktop browser success and a package build do not certify a new head, a physical device, a messenger host or printing.

## 5. A real encoder carry failure, not a PDF-rendering or CSS failure

The matching-source trial initially failed **before saving** with “Exception is
not defined”. Changing slice counts or CSS could not repair that failure.
Inspection traced it to `ZPEncoder.zemit()` in the pinned GPL library:

- The pending buffer is intended to be an unsigned integer, as in
  [DjVuLibre's pinned C++ reference](https://github.com/DjVuLibre/DjVuLibre/tree/3341545edba359b292a8ef6db1b7d342caf3dcf1/libdjvu).
  Its transient `-1` becomes a high carry byte of `0xff` in unsigned arithmetic.
- Upstream JavaScript used `>> 24`, producing signed `-1` instead of `0xff`.
  That misses the valid lower-renormalization switch arm and reaches an
  undefined `Exception` constructor. Defining `Exception` alone would only
  rename the error, not fix the encoder.
- The build-time `local-zp-fix.mjs` uses `>>> 24` and a standard `Error` for
  genuinely invalid states. It rejects any source hash other than the exact
  imported file. `src/` and `source-lock.json` retain the original upstream
  bytes. The transformation, notice and recipe travel in the GPL source ZIP
  and Forge package; the distributed runtime is explicitly locally modified.
- A **600-bit original synthetic adaptive stream** now reproduces the old
  error naturally at zero-based bit 492, without injecting encoder state or
  including a user's document. The fixed encoder emits 25 deterministic bytes
  and round-trips every bit. A second test checks the unsigned carry branch
  and ensures invalid states still throw, rather than being silently ignored.

After the correction, the bounded private four-page PDF trial saved a real
DjVu download and independently reopened all four saved pages with MIT djvu-rs.
Three additional experimental unframed raster profiles (100/0, 103/10, 110/10)
were separately saved/reopened at common reference geometry. These are **whole-
page IW44** experiments, not a reconstruction of segmented JB2 foreground plus
subsampled background or preserved OCR. Higher slices gave only a modest pixel-
error reduction in this small trial at a substantial size cost. This is not a
universal fidelity score or reason to change the production 100/0 setting.
The full source exceeds the unchanged browser input/page limits; it was not
converted as a full book. Private sources, images, output hashes and detailed
per-page metrics remain ignored local evidence, never public fixtures.

The ordering matters: **PDF.js raster → encoder → saved bytes → independent
decoder → CSS display**. A new encoder fix or package rebuild still needs fresh
exact-head native acceptance; the successful older-head run is historical once
these source changes are committed. No native pdf2djvu/didjvu/Calibre backend,
physical device, messenger-host or printing acceptance is implied.
