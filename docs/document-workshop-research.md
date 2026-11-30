# Document workshop: ebooks, imposition, DOS archives and Ghidra

Reference date: **2026-11-17**. This is an implementation/research log, not a license opinion, native-device receipt, recovery-key store or claim that every requested environment was installed.

## Search actually attempted

1. SearXNG queries at `search.utilibre.org`: Blue Squirrel ClickBook booklet templates, EPUB/DjVu/GitHub, and quoted `"rrr.zip" "ramrod"`. Responses were received, but results included unrelated “Blue”, EPUB and RRR-film hits. A metasearch result needs primary-source verification; an empty/noisy query does not prove absence. `searx.space` is the instance registry, not itself the search engine. No separate product called “Nx search” or “ngsearx” was established.
2. Dogpile was tried after SearXNG. `/serp?q=…` redirected to `/search` and returned **“Search results are temporarily unavailable.”** This is a failed search response, not corroborating results.
3. GitHub repository/code search found this repository's existing Ramrod casefile, `rtts/ialauncher` metadata and emulator configuration lists. No reviewed Ramrod source-code repository, established encryption algorithm or native decryption result was found. Search-index coverage is not exhaustive.

Queries: [SearXNG printing](https://search.utilibre.org/search?q=Blue+Squirrel+ClickBook+booklet+templates&categories=general&language=en), [SearXNG ebook](https://search.utilibre.org/search?q=%22epub%22+%22djvu%22+github&categories=general&language=en), [SearXNG archive name](https://search.utilibre.org/search?q=%22rrr.zip%22+%22ramrod%22&categories=general&language=en), [Dogpile](https://www.dogpile.com/serp?q=%22Rodger+Ramrod%22+%22rrr.zip%22).

## Blue Squirrel / ClickBook is not established abandonware

The [official ClickBook page](https://www.bluesquirrel.com/products/clickbook/) advertises ClickBook 15, a $49.95 purchase, free trial, 170+ layouts and Windows 11 support. These are **vendor claims**, not independently tested modern-driver compatibility. Its [ClickBook 8 manual](https://www.bluesquirrel.com/products/clickbook/ClickBook8Manual.pdf) describes virtual-printer interception, page rotation/scaling/reordering and manual duplex reinsertion; it is proprietary/all rights reserved, not an open layout library.

Archive.org's [old ClickBook metadata](https://archive.org/metadata/tucows_199012_ClickBook) labels it **Demo** and lists legacy Windows installers. No installer/driver was downloaded, run, republished or license-unlocked. “Abandonware”, age and archive availability do not grant redistribution rights or make a kernel/print driver safe. Keep ClickBook templates with their rightsholder unless an applicable license is verified.

An independently inspected open-source alternative lead is [momijizukamori/bookbinder-js](https://github.com/momijizukamori/bookbinder-js), **MPL-2.0**, a JavaScript PDF-imposition application. It is not integrated, downloaded or claimed tested here. The earlier guessed `Bookbinder-JS/Bookbinder-JS` URL was not the verified repository.

## Printing downloads and original templates

The fixed reference is Tom Burton Williams's **1895 _Hints on imposition_**, an illustrated book-form construction guide, [Archive metadata](https://archive.org/metadata/hintsonimpositio00will). Reviewed PDF metadata: **3,988,335 bytes**, SHA-1 **`fda3e089a8b3200fcea4ae13f6e10fb106f4d498`**. This is a historical reference with imposition diagrams, **not a modern ready-to-use printer-driver layout pack**. The age supports a historical/public-domain assessment in many jurisdictions, not a blanket worldwide legal guarantee.

`tools/document-workshop/fetch-print-reference.py` is restricted to that one PDF: metadata identity/date/access gate, 8 MiB response bound, exact length/header/SHA-1 check and a computed SHA-256 receipt. The opt-in `Document workshop review` workflow can download it, independently parse it with pinned pypdf and render page 17. PDF/PNG downloads belong in `.cache/document-workshop/print-reference/` and a retained Actions artifact, **not duplicated into Git/JAR**. A successful run and artifact receipt, not merely this script, establish actual download completion.

`apps/postcard-forge/book-printing/` supplies **four original printable calibration sets**: A4 and US Letter, 8- and 16-page two-up saddle-stitch signatures. Each face is downloadable SVG; print the complete HTML at 100% or save to PDF. The 8-page outer front is 8/1, back 2/7; the inner front is 6/3, back 4/5. These are original mathematical calibration diagrams, not recovered ClickBook/LWA artwork or a general content-imposition engine. Verify the 25 mm rule, duplex feed, orientation, margins, nesting and page order on paper. No physical printer/binding acceptance is claimed.

## `rrr.zip` / Roger versus Rodger Ramrod

Treat the user's `rrr.zip` as a **filename**, not an instruction to trust or visit the `.zip` top-level domain.

- Archive.org's [Rodger Ramrod metadata](https://archive.org/metadata/msdos_Rodger_Ramrod_1996) spells the title **Rodger**, dates it 1996 and sets `access-restricted-item:true` / `stream_only`. It lists `Rodger_Ramrod_1996.zip`, **8,433,873 bytes**, 16 members, MD5 `d09be88736b388ea4dbb0887db8adfec`, SHA-1 `40154b55114302155ea19ffeb63102e7959ed98f`, and launcher `rodger/RRR.BAT`. These are **metadata observations**, not hashes of bytes downloaded in this run. The directory fetch failed. No account/player-session trick or mirror was used to evade the access restriction.
- Archive's [exact-name search](https://archive.org/advancedsearch.php?q=%22rrr.zip%22&output=json) returned **Railroad Runner**. Its [metadata](https://archive.org/metadata/RailroadRunner_1020) lists `rrr.ZIP`, **54,460 bytes**, SHA-1 `0cd9f10635896985b9102ac51b5b562fcf04660c`, 1984, launcher `RRR.EXE`. It is **not evidence that this is Ramrod**. A shared filename is not identity.
- The older [repository casefile](kromecorp-rodger-ramrod-casefile.md) documents an eXoDOS metadata match and an uploader public-domain mark on a different RAR. Matching MD5/SHA-1 metadata is an identity lead, not a fresh local byte comparison, current access test or licensing decision. An uploader mark does not prove rightsholder permission. The title has an adult rating; no game imagery/audio/text was reproduced for this work.

**Target result: no Ramrod executable acquired/imported; no encryption or successful decryption established.** ZIP encryption flags, executable packing, proprietary data encoding and a DOS4GW extender are different things. An MZ stub may lead to LE/LX/NE/PE or overlays; forcing 16-bit disassembly onto the whole file can produce plausible nonsense. Do not call entropy, an XOR instruction or cryptographic-looking names proof of encryption. No password cracking, copy-protection removal or patched game is supplied.

## Real, repeatable Ghidra route

The user allowed OpenJDK/Temurin/Zulu. The cached **Temurin OpenJDK 21.0.12.1+1** `java -version` runs. A **JDK** with `javac` is required for Ghidra's Java scripts; a JRE alone is insufficient. “OpenSDK” is not assumed to identify a particular compatible Java distribution.

- Official pinned [Ghidra 12.1.4](https://github.com/NationalSecurityAgency/ghidra/releases/tag/Ghidra_12.1.4_build), build `20260921`, archive SHA-256 `ddac49f903da9d5bac833e5cc79395098b9c33cfd3279be5f31bd00387d2d4db`. The GitHub latest endpoint advertised 12.2, but this work reuses the existing repository's explicit 12.1.4 integrity pin instead of silently updating the toolchain.
- `inspect-dos-archive.py` lists ZIP names/sizes/encryption flags without writing members. It refuses unsafe/duplicate paths, symlinks and excessive entry/expansion sizes. Only bounded unencrypted EXE members are read into memory for MZ/secondary-header/digest/entropy/known-marker inspection; game data/artwork remain unopened. These practical limits are not proof of hostile-parser safety.
- `make-ghidra-control.py` produces an original **49-byte synthetic DOS MZ control**, SHA-256 `35ff0d98f100f951e95b5a4961426f1d7bec7e97504efa28198d6bbd74ae4fcb`. It is unrelated to Ramrod and is never executed or emulated.
- `run-ghidra.sh --authorized-local-file input.exe expected-sha256 reports-directory` validates the explicit digest, size, pinned Ghidra version and JDK 21 before real headless import, bounded analysis, `GenericProgramReport.java` and `CryptoInventory.java`. It removes temporary projects and fails unless matching reports include instructions and completed native decompilation. Reports are static evidence only.
- The PR workflow is configured to run this on **the synthetic control only** (manual dispatch has a separate opt-in). A local official-download attempt failed at the restricted GitHub release-asset host, so no local native-Ghidra success is claimed; inspect the exact-head Actions job/reports for the remote outcome. A successful toolchain control is not analysis/decryption of Ramrod. For actual game analysis, first supply a lawfully obtained local file and verify its license/permission, identity and header/loader choices; keep executables and databases outside Git.

## Ebook coverage and external recipes

The existing reader now has a real bounded local converter: text/HTML, EPUB spine/FB2 body text, CBZ/raster → **900×1350 px / 150 DPI** multipage lossy IW44. Independent djvu-rs browser readback is a required test. The in-app 18-family matrix distinguishes browser routes, external Calibre/LibreOffice/DjVuLibre tools, conditional plugins and non-book license tokens. It does not promise every ebook type, DRM removal, OCR, preserved fonts/layout/links or accessible text in the raster output.

Sources: [Calibre](https://github.com/kovidgoyal/calibre), [pdf2djvu](https://github.com/jwilk-archive/pdf2djvu) (**archived 2024-01-08**), [old DjVuMaker plugin](https://github.com/kfix/calibre_plugin_djvumaker) (a historical lead, not tested current support), and `public/apps/djvu-reader/ebook/README.md`. The GPL encoder's exact corresponding source and license remain separate from the MIT viewer decoder.

## Wiki, Earth Enterprise and remaining acceptance

The selected public-safe draft is `docs/github-wiki/Document-Workshop.md`; `.github/copilot-instructions.md` provides the in-repo reminder. GitHub reported wiki enabled, but the `.wiki.git` probe returned “Repository not found.” [GitHub documents initial-page creation before cloning](https://docs.github.com/en/communities/documenting-your-project-with-wikis/adding-or-editing-wiki-pages). No remote wiki publication occurred. Do not publish all docs or privacy-excluded school/family/backup notes.

`tools/earthenterprise/Dockerfile` is an **unbuilt** CentOS 7 lab candidate, not an installed server. `node tools/usgs-storage-inventory.mjs` records exact retained USGS versus City/metadata bytes. Fusion-imported bytes are **0**; built/published database bytes are **null / unknown**. There is **no installed, encrypted bootable QCOW2**: this environment lacks QEMU/Docker/guest installation. Do not replace the request with an empty encrypted disk. See that directory's README for actual boot/import/build/publish/key-handling acceptance still required.

V-mail original PDF recovery, Massey's district-office versus GHS-lab role, physical printing, native Android/real Webxdc-host acceptance and independent security review remain separate open work. Private credentials never belong in any of these artifacts.
