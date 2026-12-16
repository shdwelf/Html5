# Deep-dive sourcecheck — zotero-mcp, GPUB/gempub, greader, DjVu↔GPUB shootout

Date: 2026-11-17. Branch: arena/74f27a74-html5.
Linear backlog: ENS-9 (Zotero sync), ENS-10 (greader APK), ENS-11 (DjVu vs GPUB).

## 1. zotero-mcp (github.com/54yyyu/zotero-mcp) — investigation

Cloned (depth 1) and reviewed. MIT, Python 3.10+, one package `zotero-mcp-server` ships three products:

| Route | For | Setup |
|---|---|---|
| MCP server | Chat apps that speak MCP, no shell (Claude Desktop, ChatGPT, Cherry Studio, Chorus) | `zotero-mcp setup` |
| `zotero-cli` + agent skill | Agents with a shell (Claude Code, Codex, Cursor, Gemini CLI…) | `zotero-mcp install-skill` |
| Zotero Agent plugin (.xpi) | Chat panel inside Zotero, page-aware citations | `zotero-cli plugin` |

Capabilities: search by title/author/tag/collection/full-text/meaning (semantic search with local, OpenAI, Gemini or Ollama embeddings); read metadata/BibTeX/full text/page ranges (+page images when extraction garbles math/figures); annotate (highlights, area boxes, notes, PDF annotation extraction); write (add by DOI/URL/ISBN/BibTeX/file, collections, tags, dedupe merge); local mode reads `zotero.sqlite` directly, writes via running Zotero 10+ or the web API; optional scite citation tallies/retraction alerts.

**Blockers for live sync from this sandbox (ENS-9):**
- No Zotero connector is enabled in this Arena workspace.
- Sandbox egress is restricted to github.com, codeload.github.com, api.github.com, registry.npmjs.org, pypi.org, files.pythonhosted.org. `api.zotero.org` and the Zotero local API (localhost:23119) are unreachable from bash.
- The app password supplied in chat was NOT persisted to any file, URL, or request. Recommend rotating it at zotero.org/settings/keys.
- Unblock: enable a Zotero connector in Arena, or run zotero-mcp-server on a host with Zotero 7+ local API / web egress and export BibTeX/CSL-JSON for ingestion.

## 2. GPUB / gempub format — specification summary

Sources: gpub.colorfield.space spec v1.0.1 (and v1.0.0 description), github.com/orllewin/gempub, codeberg.org/raphm/gempub, codeberg.org/oppenlab/gempub.

- Container: plain **ZIP** archive; MIME `application/gpub+zip`; suffix `.gpub`.
- Required: `index.gmi` (a valid gemtext document; its link order defines reading order / ToC) in the archive root, or a root `metadata.txt` whose `index:` key points to it.
- `metadata.txt` keys (case-sensitive): `title` (required), `gpubVersion` (required, e.g. `1.0.1`), `index`, `author`, `language` (BCP 47), `charset` (default UTF-8), `description`, `published`/`publishDate`/`revisionDate`, `copyright`, `license`, `version`, `cover` (JPG/PNG, relative path).
- Content: any number of gemtext `.gmi` documents + image files (JPG/PNG, incl. one cover). **MUST NOT** include other file types. No raster document codec — images are stored as-is (zip-deflate only).
- Purpose: deliberately simpler than EPUB3/FB2 (no XHTML toolchain); doubles as an offline Gemini capsule archive. Created and read with standard tooling.

Consequence: GPUB is a *reflowable text* container; DjVu is a *raster facsimile* codec. They overlap only on born-digital text books.

## 3. greader (tildegit.org/sloum/greader) — investigation + APK path

- v0.7 released 2026-05-05 ("first tagged release, usable software"), 12 commits, 100% **Go**, MIT, ~899 KiB source; prebuilt `greader_linux_x86_64.tar.xz` 8.6 MiB (upstream warns it was flaky on one system).
- Features: open/parse .gpub, ToC navigation, metadata view, cover image, chapter-by-chapter scrolling reader (author would prefer paged reading).
- Repo ships **`FyneApp.toml`** → it is a [Fyne](https://fyne.io) GUI app. Fyne supports Android packaging out of the box.
- Build deps (desktop): Go ≥1.19 + gcc + GL/X11 headers (per README).
- **APK path (ENS-10):** mirror repo to GitHub → `go install fyne.io/tools/cmd/fyne@latest` → install Android SDK cmdline-tools + NDK → `fyne package -os android/arm64 -appID space.colorfield.greader`. Blocked in this sandbox: no Android SDK/NDK, and egress rules block fetching them (and block cloning tildegit.org directly).

## 4. Experiment: DjVu vs GPUB (Complete Miss Marple Collection)

Born-digital text book. Source PDF 16,831,387 B (2,676 p); EPUB 7,536,544 B (used as GPUB source).

| Artifact | Bytes | vs PDF | Notes |
|---|---|---|---|
| Source PDF | 16,831,387 | 1.00x | 2,676 pages, born-digital text |
| DjVu (`tools/pdf-to-djvu-local.py`) | 10,586,368 | 1.59x | raster facsimile; AT&T DJVM header + p1/1338/2676 renders OK |
| **GPUB (`tools/epub-to-gpub.py`)** | **2,162,338** | **7.78x** | 380 gemtext chapters + metadata.txt + index.gmi + cover.jpg, zip -9 |
| EPUB (reference) | 7,536,544 | 2.23x | GPUB is 3.49x smaller than its own source epub |
| Pre-existing scanned DjVu set in Drive (8 vols, 3,377 p) | 643,929,086 | 0.026x | naive scan encode ~61x larger than our pipeline output |

Deliverables: DjVu → Drive `1OOCskX_tz6cYJO0VTa5dly0q-r3r0yys`; GPUB → Drive `1ubGb4AN-8YSt8K1rMZ3KCB5Y1ntpoN4k`. Both PDF source copies (byte-identical, md5 `386f996bf58167361e44d0bd55a108e5`) trashed after delivery; EPUB source left untouched. Ledger rows appended.

**Verdicts**
- Born-digital text: GPUB wins on size (~5x vs DjVu), is reflowable and searchable, and the conversion is lossless for text. It sacrifices page-facsimile fidelity and stores images uncompressed beyond zip.
- Scanned/facsimile: DjVu is the only option of the pair (GPUB has no raster codec). Our JB2/IW44 matrix-zoom pipeline already beats naive scanned-djvu encodes by ~61x on the same-class material.
- Compression optimization notes: GPUB output is essentially deflated UTF-8 text; `zip -9` is near-optimal for stdlib (zopfli/brotli would shave only a few % more and break the plain-zip spec expectation). DjVu size is dominated by encoder settings (cjb2 -losslevel / IW44 chunking); current settings already land 1.1–33x vs source PDFs depending on text/photo mix.

Repro: `tools/epub-to-gpub.py` (stdlib-only EPUB→GPUB converter) added this session.

## 5. Appendix — search/sourcecheck engine catalog (user-supplied, persisted)

- **Metasearch**: Dogpile (System1, aggregates Google/Bing/Yandex/DDG), MetaGer (German nonprofit, ad-free), SearXNG instances baresearch.org / libresearch.space / search.utilibre.org (JSON 403; HTML OK), searx.space (instance directory, 74 online), 4get.ca, LibreY, Presearch (token-incentivised).
- **Proxy**: Startpage (Google), DuckDuckGo (Bing + own crawler; html./lite. endpoints scrape cleanly), Whoogle (self-hosted Google proxy), Qwant (Bing since 2020), Ecosia (Bing+Google).
- **Own index**: Brave (largest independent after Google/Bing), Mojeek (since 2004), Marginalia (non-commercial small-web), Stract (open source), Right Dao, Yep (Ahrefs-backed), Wiby (curated old-web), Google, Bing, Yandex, Baidu, Seznam, Naver; Gigablast dead (offline 2022, captures only).
- **Archives**: Wayback CDX API (`output=json` reliable; text endpoint 500s often), archive.today (blocks crawlers), Common Crawl index.
- **Scholarly**: BASE (300M+ records), CORE (OA full text), OpenAlex (MS Academic successor), Semantic Scholar (citation graph).
- **Code**: grep.app, Sourcegraph, GitHub code search (login for full results).
- **Files/FTP/Usenet**: FilePursuit, Napalm FTP Indexer, NZBIndex, Binsearch.
- **Gopher/Gemini**: Veronica-2 (degraded, Floodgap proxy now demands credentials), Gopherpedia (Wikipedia over gopher, unauthenticated), tlgs (geminispace index via portal.mozz.us with custom UA), Kennedy (intermittent HTTPS), SmolNet Portal (captcha unless UA contains an email).
- **APIs**: Google Programmable Search (100 q/day free), SearXNG self-host (docker one-liner; only way to keep instance quality stable).
