# Metasearch, Archive.org and technical-readiness source review

Reference date: **17 November 2026**. This is an additive research pass, not a
claim that every page was historically available on that date. Dynamic pages,
search counts and remote commit metadata can carry later timestamps. Those are
recorded as returned, never substituted for the session calendar or used to
re-date earlier receipts. The original fourteen-note / 118-URL bibliography
corpus remains unchanged; this note is a separately counted supplement.

## Outcome and evidence hierarchy

1. **Useful first-party lead:** Samsung's own Open Source Release Center lists
   a source archive whose filename explicitly includes **A037U1UESBDYI1**.
   This improves source discovery; it does **not** complete a buildable ROM,
   verify a bootloader unlock or demonstrate calls/SMS/cameras/IMS support.
2. **Stock-recovery lead only:** Archive.org has a contributed stock-firmware
   ZIP metadata entry for the same reference build. No multi-GB firmware was
   downloaded and no Samsung signer, inner archive or restore was validated.
3. **Variant exclusions:** inspected GitHub A03s device/recovery trees explicitly
   target **SM-A037F**. A generic MT6765 kernel and a model name in an empty
   repository are not an **SM-A037U1** source chain.
4. **No fake runtime upgrade:** GodEye/News app transport remains distinct from
   research retrieval. No new genuine-provider success, device modification,
   ROM build, VM boot, payment or service account has been established.

Public, machine-readable evidence:
- [`review.json`](research/metasearch-readiness/review.json): search retrieval
  scope, SearXNG doc identities, selected repository baseline identities and
  archive metadata findings. It contains no private device report or firmware.
- [`readiness-sources.json`](../tools/mobile-backlog/readiness-sources.json):
  exact archive/source-listing lead and scoped GitHub candidate file identities.
- [GodEye / News source follow-up](../GODSEYE-NEWS-SOURCE-REVIEW.md): provider
  policy and local-link repairs, separately counted as 19 references.

## 1. Requested metasearch resources, in order

| Resource | Observed retrieval / bounded reading | Consequence |
| --- | --- | --- |
| Dogpile [MR-01] | Both the earlier exact-model bootloader query and the later kernel-source query said results were temporarily unavailable. The page suggested changing a content blocker; no blocker or network restriction was disabled. | No usable result. Not proof that a source does not exist. |
| searx.space [MR-02] | First of 19 returned chunks only; listing reported 77 online instances, including Utilibre's search host. | A discovery/measurement directory, not endorsement, private-search assurance, or all-instance runtime validation. |
| BareSearch [MR-03] | Model/short-model queries returned no results. | Record query scope; do not promote an empty result to incompatibility. |
| LibreSearch [MR-04–05] | First device-search chunk had malformed opaque go/v1 wrappers and mixed dates. The Buscador/OSINT query was empty. | Wrappers not followed or copied as authoritative references; no installer selected from snippets. |
| Utilibre [MR-06–08] | Requested SearXNG information path failed; root redirected to an English tools catalog. Search host returned unrelated results. | Distinguish website/catalog from search endpoint and a successful HTTP response from useful relevance. |

The SearXNG first-party documentation [MR-09, MR-19–21] explains that `/search`
and `/` accept GET or POST; non-HTML result formats must be enabled by the
instance administrator and an unset format can return **403**. The query is
sent to external search services; syntax/filter support differs by engine.
Do not assume every public instance allows JSON, bulk automation or private
queries. No instance rotation, CAPTCHA avoidance, AllOrigins/CORS proxy or
other egress workaround was used. Only public, non-unique model/project terms
were searched; no serial, IMEI, phone number, account or raw diagnostic was sent.

The three documentation blobs were read at the single GitHub commit recorded
in `review.json`; this is **not** an audit of the actual public instances'
configuration, logging or limiter implementation. The small limiter document
is only an automodule stub and supplies no independent implementation proof.

## 2. Galaxy A03s: exact source-chain and recovery leads

### First-party source listing, not an inspected source archive

The complete returned Samsung table [MR-10] includes **SM-A037U1** and lists:

`SM-A037U_13_Opensource_A037USQSBDYI1_A037U1UESBDYI1_S134DLUDSEDYI1_S135DLUDS8AYI1.zip`

That is stronger provenance than a search snippet or an F-model repository.
However, a shared source-listing filename does not establish cross-variant
firmware interchangeability. The archive has **not** been downloaded or hashed;
its license/build instructions, toolchain, configuration and actual contents
remain uninspected. No complete pinned device/vendor/kernel/manifest chain,
ROM/recovery recipe or proprietary IMS/camera support is established.

The current first chunk of Samsung's XAA update history [MR-11] lists
**A037U1UESBDYI1**, Android 13, release **2025-10-06**, patch **2025-07-01**.
That is consistent with retained sanitized historical evidence; it does not
measure the current phone, identify its active CSC/carrier or guarantee an OTA
or ongoing security support.

### Archive.org stock-firmware metadata

The exact-model query returned one item [MR-12–13]. The complete item metadata
lists **five outer files** (one firmware ZIP plus torrent/metadata) and reports
**six files inside the ZIP**. The internal count is supplied by the archive;
no inner file names/content were independently inspected.

| Field | Archive-supplied value | Limit |
| --- | --- | --- |
| Identifier / creator | `fwatlas-samsung-sm-a037u1-a037u1uesbdyi1` / `fwatlas.com` | Community contributor, not a Samsung publishing/signing channel. |
| ZIP | `SM-A037U1_A037U1UESBDYI1_A037U1OYMBDYI1.zip` | Filename/claimed PDA/CSC/CP, not this device's verified active CSC or recovery match. |
| Bytes | **4,337,675,874** | Metadata only; not downloaded or independently size-checked. |
| MD5 | `91a3aa9ee5eff7461fd4b8dc02c8848b` | Supplied weak identity checksum, not publisher authentication. |
| SHA-1 | `f28abcbdc107476ee6818435fa97ab7262026826` | Supplied identity checksum, not a local SHA-256 or Samsung signature. |
| Item date | `2026-11-01` | Uploader/host metadata, not firmware build or first-party release attestation. |

The `open_source_software` collection label is **not a firmware license grant**.
The curation string saying “checked for malware” is not an independent malware,
boot-chain, package-authenticity or restoration result. Nothing was flashed,
extracted or run. Matching reference-build text does not prove the current
binary/rollback state, correct bootloader/CSC partitions, data-preserving
restoration, carrier acceptance or permission to use a third-party payload.

### Scoped GitHub discovery and source reading

GitHub repository searches (first page, `per_page=15`, all returned
`incomplete_results=false`) found:

| Query | Total | Interpretation |
| --- | ---: | --- |
| `SM-A037U1 in:name,description,readme` | 0 | Repository-metadata/README search, not an exhaustive code or support census. |
| `android_device_samsung_a03su in:name` | 0 | Exact naming search only. |
| `a03su in:name,description,readme` | 2 | Unrelated script/device-list hits; no reviewed exact-variant chain. |
| `android_device_samsung_a03s in:name` | 7 | Family-name candidates, requiring variant checks. |
| `android_kernel_samsung_a03s in:name` | 4 | Kernel candidates, not a ROM or unlock. |
| `SM-A037U in:name,description,readme` | 7 | U is not U1; one candidate had an empty repository. |

Selected primary-source blobs are pinned in the reference appendix and
`readiness-sources.json`:

- **sounddrill31/android_device_samsung_a03s**, `319e7d02…`: product makefile says
  **SM-A037F** / `A037FXXU4CWI1`; dependency lists are empty; BoardConfig permits
  a prebuilt-kernel fallback and building without the missing vendor tree.
  Repository metadata describes a blind build. No U1 build/boot was demonstrated.
- **twrpdtgen/android_device_samsung_a03s**, `3aab5c9b…`: README explicitly says
  **SM-A037F**. Generated recovery config allows missing dependencies, forces a
  prebuilt kernel, carries test AVB settings, TODO partition geometry and
  future-dated patch constants. Those source constants are **not** an accepted
  unlock or rollback method and were not executed.
- **Arlilliana/first-try-at-custom-android-os**: description mentions **SM-A037U**;
  API size is **0** and the commit request returned **409: repository is empty**.
  No source implementation exists in that retrieved result to audit.
- **DevZillion/android_kernel_samsung_a03s**, `145549bd…`: inspected root and
  config-directory metadata, README, build script, version lines and relevant
  defconfig board/project definitions only. Makefile says **4.19.188**; the
  script chooses `a03s_cis_open_defconfig`, identifying **MT6765 / hs03s**.
  Not a complete driver/variant audit; no current-U1 manifest/vendor match or
  bootloader authorization is established. The upstream script was not run.

### Readiness remains blocked

The preflight now reports `officialKernelListingFound: true` and
`stockFirmwareArchiveMetadataFound: true` with explicit **listing/metadata-only**
meanings. It still reports `kernelArchiveVerified`,
`completeVariantSourceChainVerified`, `stockRestorationVerified`,
`sourceBuildApproved`, `unlockApproved` and `flashApproved` as **false**.
The user's build/unlock/flash approval labels remain true, separately from
these technical gates. No current device properties were collected here.

Next, privately reconcile the current non-unique model/codename/build/binary,
CSC/carrier/boot state and builder free space, then verify source/package rights,
matching rollback-safe stock recovery and backup/restore. The reported **10 GB
versus 19 GB free** remains unresolved, and **20 GB RAM** is not declared enough
for an untested full ROM recipe. Calls, SMS, cameras and consequential carrier
IMS/VoLTE require exact-device acceptance on a spare matching phone before
any daily-driver migration. Network unlock and FRP support do not meet this gate.

See the [Octoplus / A03s audit](octoplus-a03s-source-review.md) for the prior
release-specific distinction and private read-only preflight usage.

## 3. Archive.org VM backlog cross-check

- The bounded **title + software** search [MR-14] returned three unrelated
  records, not edgeLinux, antMan installation media or a Buscador VM. The
  broader projected **Buscador AND OSINT** query [MR-15] returned seven entries:
  five GitHub archive/list items and two videos, not a verified OVA/ISO.
  These scoped searches do not establish global absence or invalidate the
  earlier Trace Labs alternative-source review.
- Both chunks of **`dsl-2024`** metadata [MR-16] were read. Its RC7 LZ4 entry
  reports **1,223,892,992 bytes**, MD5 `d6babbc62c47952d838bf140c488720f`,
  SHA-1 `06acf3d2b27372ad3933ab2efe61cf578c025870`, agreeing with the existing
  publisher-acquired pin in `tools/vm-backlog/dsl-rc7.json`. This is a metadata
  cross-check, not another ISO acquisition or modern publisher authentication.
- Preserve the earlier measured SHA-256/static-inspection/ordered Oracle-lab
  evidence. **No actual DSL guest or usable installed QCOW2 is claimed.** Its
  acceptance gate remains: fresh-disk installation, shutdown, detach ISO,
  independently boot that disk, and demonstrate persistence across a reboot.
  ISO conversion, directory listings and source hashes do not substitute.

The [virtualization backlog review](virtualization-backlog-source-review.md)
retains antMan/edgeLinux, Buscador/Trace Labs and actual guest-boot work as
separate items. No multi-GB software image, new persistent GEE host or encrypted
restore/readback result was manufactured by this source pass.

## 4. shdwelf/Html5 deep-dive scope and app follow-through

The supplied HTTP repository address is normalized to HTTPS [MR-17]. GitHub
metadata says **public**, default branch **main**. The observed main commit is
`be3bb8b62cfa83687e6e5d797be85ef5de32d11d` [MR-18], the already recorded merge;
it is not a newly opened or merged PR. Its API-reported date is later than the
session reference date and is retained with that limitation.

**Eleven selected baseline blobs** at local HEAD
`4bf2c44736924535f5f8e71ef0ab452990ca41cb` have byte counts, SHA-256 and immutable
permalinks [MR-22–32]. The reviewed paths cover GodEye provider/manual
boundaries, canonical News, launcher packaging, mobile source/preflight pins,
DSL acquisition and bibliography controls. They identify the committed baseline,
**not the current uncommitted implementations**, and do not represent a
full-repository, fresh-main or transitive-dependency security audit.

Local follow-through, tested separately from those immutable baseline identities:

- GodEye and canonical News import the same local Earth renderer. Complete
  app-local bundles avoid root/CDN imports on isolated app origins. News starts
  disconnected, preserves publication/fetch semantics and honest outages,
  caps selection at 20 feeds and persists six-hour cadence/Retry-After.
- GodEye explains a missing same-origin relay rather than mislabeling HTML or
  an absent backend as a provider JSON response. No guessed upstream mirrors,
  policy-state reset, quota bypass or fake live contacts were added.
- Optional imagery uses a single pinned GitHub asset and independent revocation.
  AISStream's retrieved retirement/new-key notice is reflected in the manual
  and a conservative local **2026-12-31T00:00:00Z** stop/clear/410 policy; the
  retirement is scheduled, not already in effect on 17 November.
- The stale GodEye Chromium test's old-CDN imagery assertion was corrected to
  the actual pinned asset. Subsequent synthetic browser checks passed; these
  are **not genuine provider authentication, CORS or coverage results**.

## 5. Reproducible validation and unperformed operations

```sh
python3 -m unittest discover -s tests -p test_mobile_a03s_preflight.py -v
python3 tools/mobile-backlog/preflight.py
node tools/check-source-check-bibliography.mjs
node scripts/build-godseye-network.mjs --xdc --check
node scripts/build-news-globe-network.mjs --check
node tools/check-godseye-news-links.mjs
node --test tests/news-globe.test.mjs tests/source-readiness.test.mjs tests/godseye-*.test.mjs tests/html5-offline-launcher.test.mjs
node --test --test-name-pattern='GodEye' tests/sgv-atlas-browser.mjs
node tests/news-globe-browser.mjs
```

Actual executed results and working-tree validation identities are recorded in
[`validation.json`](research/metasearch-readiness/validation.json), separately
from search/source evidence. Passing fixtures are not substituted for genuine
network, phone or VM results. Private preflight reports stay ignored and
owner-only; no current phone facts, identifiers, keys or credentials are bundled.

## Bibliographic references

Access/reference date for this follow-up: **17 November 2026**. `n.d.` where no
publication date is supplied. Source-reported commit dates and later dynamic-page
clocks are not independent historical attestations. Search pages are discovery
records; pinned blobs are source identities, not execution/compatibility proofs.

- **[MR-01]** Dogpile. “Galaxy A03s SM-A037U1 kernel-source search.” n.d. https://www.dogpile.com/search?q=Galaxy%20A03s%20SM-A037U1%20kernel%20source (Discovery attempt; returned “Search results are temporarily unavailable.” No source result or compatibility finding.)
- **[MR-02]** searx.space contributors. “SearXNG public-instance directory.” n.d. https://searx.space/ (Only chunk 0 of 19 read; returned listing reported 77 online instances. Directory measurements are not a privacy, availability or relevance guarantee.)
- **[MR-03]** BareSearch. “A037U1 search.” n.d. https://baresearch.org/search?q=A037U1 (Complete returned no-results page. Earlier exact-model bootloader query was also empty; not evidence that support cannot exist.)
- **[MR-04]** LibreSearch. “SM-A037U1 bootloader search.” n.d. https://libresearch.space/search?q=%22SM-A037U1%22+bootloader (Chunk 0 of 5 only; snippets contained opaque malformed go/v1 outbound wrappers and mixed dates. Wrappers not followed, snippets not accepted as source verification.)
- **[MR-05]** LibreSearch. “Buscador OSINT search.” n.d. https://libresearch.space/search?q=%22Buscador%22+OSINT (Complete returned no-results page; not a negative finding about VM availability.)
- **[MR-06]** Utilibre. “Requested SearXNG information path.” n.d. https://utilibre.org/SearXNG/ (Retrieval failed; retained as requested locator, not silently declared permanently dead.)
- **[MR-07]** Utilibre. “English tools catalog.” n.d. https://utilibre.org/en/ (Root redirected here; chunk 0 of 2 read. Tools catalog, not itself the search endpoint.)
- **[MR-08]** Utilibre SearXNG instance. “A037U1 search.” n.d. https://search.utilibre.org/search?q=A037U1 (Complete returned page contained unrelated Microsoft Teams results. Exact-device relevance was not established; earlier quoted-model query was also off-topic.)
- **[MR-09]** SearXNG contributors. “Search API (rendered documentation).” n.d. https://docs.searxng.org/dev/search_api.html (Complete returned document; title displayed a later 2026.12.1 build. Pinned GitHub documentation below supplies reproducible text instead of adopting that date as the session calendar.)
- **[MR-10]** Samsung Electronics. “Open Source Release Center: SM-A037U1 search.” n.d. https://opensource.samsung.com/uploadSearch?searchValue=SM-A037U1 (Complete returned two-row model/version/description table. Lists an Android 13 source archive with A037U1UESBDYI1 explicitly in its filename; archive bytes, licenses and instructions not acquired.)
- **[MR-11]** Samsung Electronics. “Galaxy A03s SM-A037U1 XAA update history.” n.d. https://doc.samsungmobile.com/SM-A037U1/XAA/doc.html (Current retrieval chunk 0 of 5 only. Top entry A037U1UESBDYI1, release 2025-10-06, patch 2025-07-01; not a current device probe, OTA guarantee or stock image pin.)
- **[MR-12]** Internet Archive. “Exact SM-A037U1 advanced search.” n.d. https://archive.org/advancedsearch.php?q=%22SM-A037U1%22&output=json&rows=10&page=1 (Complete returned search metadata; numFound 1. Discovery of a contributed stock-firmware item, not authentication of its bytes.)
- **[MR-13]** fwatlas.com (contributor); Internet Archive (host). “Samsung SM-A037U1 firmware A037U1UESBDYI1: item metadata.” n.d. https://archive.org/metadata/fwatlas-samsung-sm-a037u1-a037u1uesbdyi1 (Complete returned JSON. ZIP listed as 4,337,675,874 bytes, six internal files reported, MD5/SHA-1 supplied. No firmware downloaded, ZIP inventory independently read, Samsung signature or restoration verified.)
- **[MR-14]** Internet Archive. “Title search for edgeLinux, antsle or Buscador software.” n.d. https://archive.org/advancedsearch.php?q=%28title%3A%28edgeLinux%29+OR+title%3A%28antsle%29+OR+title%3A%28Buscador%29%29+AND+mediatype%3Asoftware&output=json&rows=20&page=1 (Complete response: three unrelated titles (one old file-search utility and two C64 items), not suitable VM/ISO candidates. Scoped query only, not proof of archive-wide absence.)
- **[MR-15]** Internet Archive. “Buscador AND OSINT search: projected metadata.” n.d. https://archive.org/advancedsearch.php?q=%22Buscador%22+AND+%22OSINT%22&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=mediatype&fl%5B%5D=date&output=json&rows=10&page=1 (Complete projected response: seven results, five GitHub mirrors/lists and two videos. None identifies an authenticated Buscador VM. The initial unprojected response was only chunk 0 of 30; it was not represented as fully read.)
- **[MR-16]** Internet Archive community contributor. “Damn Small Linux 2024: item metadata.” n.d. https://archive.org/metadata/dsl-2024 (Both returned chunks read; 39 outer files. RC7 LZ4 size/MD5/SHA-1 agree with the existing publisher-acquired pin. Metadata refresh only, no new ISO acquisition, VM install or disk boot.)
- **[MR-17]** shdwelf. “Html5 repository.” n.d. https://github.com/shdwelf/Html5 (GitHub repository API confirms public/default main. Selected local-HEAD blobs and current remote main metadata are separately identified below; not an entire repository security audit.)
- **[MR-18]** shdwelf/Html5 contributors. “Observed remote main commit.” n.d. https://github.com/shdwelf/Html5/commit/be3bb8b62cfa83687e6e5d797be85ef5de32d11d (Commit metadata only. GitHub reports 2026-12-03T10:59:34Z, later than the 17 November session reference date; this is recorded as returned, not a historical-as-of claim or a new merge.)
- **[MR-19]** SearXNG contributors. “docs/dev/search_api.rst at b99cf7496eeb837e4c60a17eacaa60fe946fc4e4.” n.d. https://github.com/searxng/searxng/blob/b99cf7496eeb837e4c60a17eacaa60fe946fc4e4/docs/dev/search_api.rst (complete returned documentation text; 2,687 bytes; SHA-256 cf7cd0cf55cb06e2e2d4f33e022884c6046abb9c6de247ff02d204c1a5d034c9. The limiter .rst is an automodule stub, not the limiter implementation.)
- **[MR-20]** SearXNG contributors. “docs/admin/settings/settings_search.rst at b99cf7496eeb837e4c60a17eacaa60fe946fc4e4.” n.d. https://github.com/searxng/searxng/blob/b99cf7496eeb837e4c60a17eacaa60fe946fc4e4/docs/admin/settings/settings_search.rst (complete returned documentation text; 2,895 bytes; SHA-256 f846392bc66ef29069297e3c23ac925a31ded79635f89097641486c95013906c. The limiter .rst is an automodule stub, not the limiter implementation.)
- **[MR-21]** SearXNG contributors. “docs/admin/searx.limiter.rst at b99cf7496eeb837e4c60a17eacaa60fe946fc4e4.” n.d. https://github.com/searxng/searxng/blob/b99cf7496eeb837e4c60a17eacaa60fe946fc4e4/docs/admin/searx.limiter.rst (complete returned documentation text; 170 bytes; SHA-256 d08ef1c11a23bcd73f576c05aacd6343e7ba62a8b0a9265b54305c6c5738ed2b. The limiter .rst is an automodule stub, not the limiter implementation.)
- **[MR-22]** shdwelf/Html5 contributors. “GODSEYE.md at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/GODSEYE.md (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 12,799 bytes; SHA-256 841e8cae33eaa7ddc84ff0bff4d5b8631b9d26c69570b11925b1141dcf572051. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-23]** shdwelf/Html5 contributors. “GODSEYE-SOURCE-REVIEW.md at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/GODSEYE-SOURCE-REVIEW.md (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 15,107 bytes; SHA-256 b6e6820afbe56fdd99d503047b8e3a499ccba10a57a3ee9bca2be0b2b6bad208. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-24]** shdwelf/Html5 contributors. “js/godseye-feeds.js at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/js/godseye-feeds.js (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 18,577 bytes; SHA-256 6b261f5dd29e050800f46cbf41db3733c87b9f5fef065db85a57f92f2419ca74. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-25]** shdwelf/Html5 contributors. “apps/news-globe.html at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/apps/news-globe.html (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 134,634 bytes; SHA-256 5d6c86073e31f3ae34cd277bbfb4d28716f57dbdc28af555084b1d542a635671. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-26]** shdwelf/Html5 contributors. “scripts/build-html5-offline-launcher-assets.mjs at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/scripts/build-html5-offline-launcher-assets.mjs (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 18,049 bytes; SHA-256 4a3952317ce802951a99a1f7153da28fc9ee9a40a4f8a2921f2b0a2ceb4cbe63. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-27]** shdwelf/Html5 contributors. “tools/mobile-backlog/a03s-sources.json at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/mobile-backlog/a03s-sources.json (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 3,182 bytes; SHA-256 6367ca3231dc580540ff073630affa85607145497381aee7ad8486c37230f161. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-28]** shdwelf/Html5 contributors. “tools/mobile-backlog/octoplus-971.json at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/mobile-backlog/octoplus-971.json (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 6,061 bytes; SHA-256 03a9080b2d473e00d0cc0ec003ddb127f0a189aa19d4bcd165d94c9df4051dba. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-29]** shdwelf/Html5 contributors. “tools/mobile-backlog/preflight.py at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/mobile-backlog/preflight.py (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 11,017 bytes; SHA-256 f0415a11f865f06f2c33547ee54438aca2475e054e789b34d038fdb72e052ac4. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-30]** shdwelf/Html5 contributors. “tools/vm-backlog/dsl-rc7.json at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/vm-backlog/dsl-rc7.json (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 871 bytes; SHA-256 d3ec569677af454778e045b866dc6d214f73a4319f3843c1e48a202283c5a1e5. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-31]** shdwelf/Html5 contributors. “docs/source-check-bibliography.md at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/docs/source-check-bibliography.md (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 40,166 bytes; SHA-256 e97e16dc9b44032e08104e43140d98b0a006b5c04a5a124949aeb63b8527f487. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-32]** shdwelf/Html5 contributors. “tools/check-source-check-bibliography.mjs at 4bf2c44736924535f5f8e71ef0ab452990ca41cb.” n.d. https://github.com/shdwelf/Html5/blob/4bf2c44736924535f5f8e71ef0ab452990ca41cb/tools/check-source-check-bibliography.mjs (local immutable Git blob identity and relevant implementation/source-boundary sections; not full file audit; 3,336 bytes; SHA-256 921dd5b31ba3133f9ee67cf91f9dc135eddaea382f80f9ddb230b36fc9e88018. Identity belongs to the committed baseline, not the current uncommitted edits.)
- **[MR-33]** sounddrill31/android_device_samsung_a03s. “AndroidProducts.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/AndroidProducts.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 145 bytes; SHA-256 20fca05f2cb53886a181dfe27c33556c8c4ed1fa3642f553bb58878ed8742f85. Not executed or accepted for SM-A037U1.)
- **[MR-34]** sounddrill31/android_device_samsung_a03s. “BoardConfig.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/BoardConfig.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 6,178 bytes; SHA-256 fd381e43473f42a05dd93e24fcd553ba4a45a852d6f6c0bc1a0a3589ac47160b. Not executed or accepted for SM-A037U1.)
- **[MR-35]** sounddrill31/android_device_samsung_a03s. “README.md at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/README.md (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 1,602 bytes; SHA-256 b0364b1f1bd0ec882692babc80a94b8da6ddfac42a43e3168ec804e39b58cb37. Not executed or accepted for SM-A037U1.)
- **[MR-36]** sounddrill31/android_device_samsung_a03s. “aosp.dependencies at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/aosp.dependencies (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 2 bytes; SHA-256 4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945. Not executed or accepted for SM-A037U1.)
- **[MR-37]** sounddrill31/android_device_samsung_a03s. “aosp_a03s.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/aosp_a03s.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 1,422 bytes; SHA-256 51f2716bd56110efd7383b8496d3d12d6f87b7c4b43a57f52e3681dce8c8270e. Not executed or accepted for SM-A037U1.)
- **[MR-38]** sounddrill31/android_device_samsung_a03s. “configs/vintf/manifest.xml at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/configs/vintf/manifest.xml (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 3,078 bytes; SHA-256 a53f76bd117656eccaa033a0ebca80b0020945b48b3eb1d162e0548c894dd1f9. Not executed or accepted for SM-A037U1.)
- **[MR-39]** sounddrill31/android_device_samsung_a03s. “device.mk at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/device.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 3,257 bytes; SHA-256 f641f5098cbec0bcd9dae404d255595459c365be2df80ea33b517c38fb36d13c. Not executed or accepted for SM-A037U1.)
- **[MR-40]** sounddrill31/android_device_samsung_a03s. “lineage.dependencies at 319e7d02e509fbb3e23c4d97838420367c1c6a0e.” n.d. https://github.com/sounddrill31/android_device_samsung_a03s/blob/319e7d02e509fbb3e23c4d97838420367c1c6a0e/lineage.dependencies (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 2 bytes; SHA-256 4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945. Not executed or accepted for SM-A037U1.)
- **[MR-41]** twrpdtgen/android_device_samsung_a03s. “AndroidProducts.mk at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/AndroidProducts.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 304 bytes; SHA-256 6179848daa0cd7fa278aa0bf464cc727d5468568f828b4d211ef74d4a61d2ce9. Not executed or accepted for SM-A037U1.)
- **[MR-42]** twrpdtgen/android_device_samsung_a03s. “BoardConfig.mk at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/BoardConfig.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 3,367 bytes; SHA-256 5fb000a0110dcdbdb5b5093078ef2cd688cc86a824d3b34456869afc079ed129. Not executed or accepted for SM-A037U1.)
- **[MR-43]** twrpdtgen/android_device_samsung_a03s. “README.md at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/README.md (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 217 bytes; SHA-256 94d818a448b1003dc3b734c4a03f4f378af252efa1e1f629d7dff31fcc022d5c. Not executed or accepted for SM-A037U1.)
- **[MR-44]** twrpdtgen/android_device_samsung_a03s. “device.mk at 3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70.” n.d. https://github.com/twrpdtgen/android_device_samsung_a03s/blob/3aab5c9bb54e74fb70d3a7a49ac77c606b6ccd70/device.mk (complete small text file; BoardConfig identity and complete relevant kernel/vendor/variant sections; 193 bytes; SHA-256 70df38582b6badb2635778d2f109597d4aaad26e732072b6302a26773db1cf47. Not executed or accepted for SM-A037U1.)
- **[MR-45]** Arlilliana/first-try-at-custom-android-os. “Repository metadata / empty commit lookup.” n.d. https://github.com/Arlilliana/first-try-at-custom-android-os (GitHub API size 0; commit lookup returned HTTP 409 “Git Repository is empty.” Model words in a description are not implementation source.)
- **[MR-46]** DevZillion/android_kernel_samsung_a03s. “README at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/README (entire README/build script when small; Makefile version identity/excerpts only; 800 bytes; SHA-256 ba2a21a59904f26e4c36190bbe49f2492c8cd5023748173a677f8a468836d3fc. Not executed or accepted for SM-A037U1.)
- **[MR-47]** DevZillion/android_kernel_samsung_a03s. “Makefile at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/Makefile (entire README/build script when small; Makefile version identity/excerpts only; 64,254 bytes; SHA-256 d8744a3158e6023305bd3a80432dcd3bcd6f6d70aa862fb802577e04f426eb3d. Not executed or accepted for SM-A037U1.)
- **[MR-48]** DevZillion/android_kernel_samsung_a03s. “build_kernel.sh at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/build_kernel.sh (entire README/build script when small; Makefile version identity/excerpts only; 563 bytes; SHA-256 076acf9c1ffceae52b5e5039ffc26991bba5e10363170540e07fe4a2f770a3ca. Not executed or accepted for SM-A037U1.)
- **[MR-49]** DevZillion/android_kernel_samsung_a03s. “arch/arm64/configs/a03s_cis_open_defconfig at 145549bdb7e16932d832663cb84c58faa29a4e74.” n.d. https://github.com/DevZillion/android_kernel_samsung_a03s/blob/145549bdb7e16932d832663cb84c58faa29a4e74/arch/arm64/configs/a03s_cis_open_defconfig (variant/board/project definitions only; not full config or driver audit; 151,801 bytes; SHA-256 321edc5faa38e41bb939e623cef59c2b713c7fb5ba14dfba04884a8a5e56477a. Not executed or accepted for SM-A037U1.)
