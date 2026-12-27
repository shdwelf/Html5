# bip39-haiku-workbench

Offline workbench for mining **BIP-39 mnemonics that scan as 5-7-5 haiku**, deriving
their BIP-44 addresses, and moving data between tools through a **piped inbox**.

The application now combines both repository lineages. The canonical main canvas is
the complete uploaded **23 August Gen2 Webxdc/quine build**, with a surgical Poetry
validator repair applied before it executes rather than replacement look-alike
components. The small `⌘` switcher opens the maintained TypeScript recovery suite
and every other distinct, non-empty HTML application from the gen-2 patch.

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # full test suite, including byte-identity locks for the uploads
npm run build   # dist/index.html + dist/bip39-haiku-workbench.xdc
```

The production build is inlined by `vite-plugin-singlefile`, so `dist/index.html`
runs standalone from the filesystem. `scripts/build-xdc.mjs` then packages that
same combined application, its icon, manifest, and static companion tools as a
Webxdc ZIP for ArcaneChat / Delta Chat.

## Combined codebases

| Switcher entry | Source | Integration rule |
| --- | --- | --- |
| **Gen2 · Aug 23** (default) | `bip39-haiku-workbench-gen2-2026-08-23T11-46-10-756Z.html` | Full uploaded 12-tool canvas plus strict Poetry syllable repair |
| **Gen2 · Aug 14** | `bip39-haiku-workbench-gen2-2026-08-14T20-01-22-058Z.html` | Exact earlier seven-tool generation |
| **Quip build** | `bip39-haiku-workbench-quip.html` | Exact mnemonic explorer bundle |
| **Classic wallet** | `bip39_haiku_wallet.html` | Exact standalone miner and encrypted wallet list |
| **Pattern validator** | `haikubip39.html` | Exact classic haiku/repeated-word validator |
| **Recovery suite** | `src/` | Maintained React/TypeScript tools described below |

The applications run in same-origin `iframe srcdoc` boundaries because every upload
is already a complete compiled document with its own React runtime, global CSS,
`#root`, storage, and download handlers. This is deliberate isolation, not a visual
port: `test/codebase-archive.test.tsx` pins the original SHA-256 of all five documents,
and `test/poetry-validation.test.ts` signature-locks the two targeted Gen2 repairs.
The old Poetry counter double-subtracted consonant-`le` endings, while its line builder
could abandon a target after drawing a word that did not fit. The repair shares the
validator pronunciation table, only selects words that fit the remainder, and accepts
exact form counts—never a third line of 4 or 6 for 5-7-5. The second 23 August upload
is omitted only because it has the same SHA-256 as the first; `bip39haiku.html` is
omitted because it is zero bytes.

## Provenance

This repository was empty apart from a README. The application source was recovered
from the archive repo [`shdwelf/Html5-sync-incoming`](https://github.com/shdwelf/Html5-sync-incoming):

| Piece | Recovered from |
| --- | --- |
| Workbench app (React + Vite + Tailwind, `src/lib/wallet.ts`, `src/lib/syllables.ts`, `src/lib/enso.ts`) | `build-bip-39-haiku-wallet.zip` |
| Piped inbox concept and UI | `hyper-portal-2.27.0-PIPED-installer.html` (inside `Internal storage.7z`) |
| Recovery Lab (missing-word brute force, typo/anagram repair, vanity mining) | `crypto-mnemonic-mining-app.zip` |
| Art Gallery catalog, greedy 5-7-5 fallback, syllable-exception cleanup | vanilla workbench in [`shdwelf/Html5`](https://github.com/shdwelf/Html5) (`js/haiku-catalog.js`, `js/syllables.js`) |
| Vault file format + standalone decryptor | `HAIKUv4/v5`/`DECRYPTORv1.html` lineage (`Haiku Supplies.zip`) and the vanilla workbench's WebCrypto vault |

The two never shipped together: the haiku workbench had no inbox, and the
hyper-portal build that had the inbox had no haiku tool. Wiring them together —
and repairing the inbox on the way — is what this repo does.

`scripts/wormhole-fetch.mjs` is a small utility kept from that recovery work:
given `WH_URL=<link>` it opens a wormhole.app drop in real chromium (via
playwright) and captures every file — the link is end-to-end encrypted in the
URL fragment, so only a real browser can decrypt it. It runs anywhere
playwright + chromium are installed (a laptop, a GitHub runner with the
workflow permission).

## Repository-wide Java / TiddlyWiki editions

The new [Repository Wiki build](tools/wiki-workspace/README.md) produces actual
ACME/TJWS-hosted `wiki.in.a.jar`, `more.wiki.in.a.jar`, and `tiddlywiki.in.a.jar`,
plus a native TiddlyWiki HTML/Webxdc edition and MediaWiki XML export. Each JAR
contains a per-file source catalog and a deduplicated exact-byte repository vault,
with private caches/credential paths explicitly excluded. The extended library
adds backlinks, bibliographic URLs, revision conflicts/history and Haiku-v1
compatible encrypted page/file exchange. These are **new repository editions**,
not a claim to have recovered historical More Wiki 0.9.9 or translated arbitrary
JavaScript into JavaCard. See the [source-checked research and limitations](docs/wiki-workspace-research-2026-10-15.md).

```sh
npm ci
npm run build:wiki-workspace           # JDK 11+, Python 3, tar, curl; outputs dist/wiki/
java -jar dist/wiki/more.wiki.in.a.jar 3003
npm run test:wiki-workspace
npm run test:wiki-server               # real executable-JAR HTTP + persistence tests
```

The classic wiki's Calendar now uses font-independent SVG navigation, an
always-visible month grid and an event-page form; no pre-existing events are
required. TiddlyWiki HTML/XDC carry previews and metadata; the complete eligible
binary vault lives in the JAR editions. Nothing is uploaded to a remote wiki.

## Standalone viewers

- **[HTML5 Offline Viewer](offline-viewer.html)** — curated public catalogue for the locally bundled Helios Observatory and Prime Viewer apps, plus the local WebXDC player. `python3 scripts/build-private-html5-offline-viewer.py` creates a separate ignored delivery ZIP from the same fixed app allowlist.
- **[HTML5 Offline Library for Android](apps/html5-offline-launcher/README.md)** — public and curated private APK build instructions. CI publishes only the public APK artifact; the two-app private APK is built and verified without public artifact upload.
- **[Wiki in a Jar](wikiinajar.html)** — the 2008 USB-stick personal wiki (`wiki.in.a.jar` 0.8) rebuilt as one offline HTML file and a Webxdc bundle: same `.wiki` page model, same `[[wiki:]]`/`[[img:]]`/`[[djvu:]]`/`[[tags:]]` namespaces, vCard contacts, DjVu reading via the vendored WASM decoder, and webxdc chat sync. Ships as `wikiinajar.xdc` (`npm run build:wikiinajar`) with the repository Markdown library (root deep dives + `docs/*.md`) converted to wiki pages in its Docs tab; see [the deep dive](wikiinajar-deep-dive.md), the seeded **Wiki in a Jar** documentation page inside the app, and the Java-side patch in [tools/wikiinajar/](tools/wikiinajar/).
- **[Keyspace Viewer](keyspace.html)** — BIP-39 geometry, measured statistical layers, wallet derivatives, and keyspace projections.
- **[Prime Viewer](prime.html)** — exact prime atlas, residue-class solar system, prime constellations, counting statistics, gaps, and integer inspection. See [PRIME.md](PRIME.md).
- **[Helios Observatory](astronomy.html)** — time-propagated solar orrery, curated celestial catalog, Earth-centered NEO radar, and modeled meteor streams. See [ASTRONOMY.md](ASTRONOMY.md).
- **[Flash Decompiler Timeline](flash-decompiler.html)** — Wayback/NATA2-style raw SWF retrieval, configurable CORS proxy triage, Behind The Dune version timeline, easter-egg notes, and a GitHub Actions path for JPEXS/FFDec decompilation without committing large NSFW binaries.
- **[Red October · 4D Command Theater](public/apps/red-october-command-viewer/)** — an offline story-index globe, selectable schematic silhouettes, story/time controls, VRML 2.0 and Xena XML export. The map markers are fictionalized narrative anchors, not real track data; the hull model has no precise internal layout. Ships as `red-october-command-viewer.xdc`; see [the viewer source/provenance research](docs/red-october-4dwm-research-2026-10-09.md) and [the Archive.org/Jane’s/Bulletin source audit](apps/red-october-command-viewer/data-sources/archive-research.md).
- **[Greeran Family Tree · 4DWM](greeran-family-4dwm.html)** — the Drive family-tree Webxdc with an offline spinning globe, playable 1774–2023 record timeline, Tree-of-Life preface, baseline GEDCOM export, and public-domain World English Bible EPUB. The first-name merge remains pending until an authorized Kirkpatrick ARJ and raw GEDCOM are available. See [the import/build notes](docs/greeran-family-4dwm.md) and [the ebook/data status](docs/greeran-family-tree-ebook-and-data-status.md).
- **[FOUR CORNERS 4Dwm](four-corners.html)** — the only place four US states meet: the surveyed quadripoint, Navajo volcanic field necks, the San Juan energy basin, the uranium legacy, and the ancestral Puebloan core, over a curated IDW relief that is honest about not being a DEM. See [docs/four-corners.md](docs/four-corners.md). Ships as `four-corners.xdc` and as the [TI calculator port](#four-corners-on-ti-calculators-four-corners-calc) below.
- **[SoCal Subsurface 4Dwm](socal-subsurface.html)** — an offline basin theater with terrain, geocache GPX import, radio/propagation and orbital views. Ships as `socal-subsurface.xdc`, plus the single-file [`socal-subsurface-inlined.html`](socal-subsurface-inlined.html) / `socal-subsurface-inlined.xdc` edition; the legacy download name `planet-viewer-4dwm.xdc` now carries this same canonical SoCal package and manifest.
- **[Greeran Subsurface 4Dwm](greeran-subsurface.html)** — the Greeran book's 2001 biography deep-dive (Glendora → West Covina → Goleta → Santa Barbara) rendered as a SOCAL-style subsurface theater. Ships as `greeran-subsurface.xdc`.
- **[Glendora High 4Dwm](glendora-high-4dwm.html)** — Class of 2001 at 1600 E Foothill Blvd, "now that I am a graduate". Ships as `glendora-high-4dwm.xdc`.
- **[ESGVROP 4Dwm](esgvrop-4dwm.html)** — East San Gabriel Valley ROP & Technical Center, the summer-2001 deep dive across the Del Norte and Sunflower campuses. Ships as `esgvrop-4dwm.xdc`.
- **[Dalton Race 4Dwm](dalton-race-4dwm.html)** — Big Dalton / Little Dalton terrain with pips, route pointers, and VRML export. Ships as `dalton-race-4dwm.xdc`.
- **[INGRESS INTEL 4Dwm](ingress-intel.html)** — an Ingress intel theater that actually tries to connect: a six-rung connection ladder (same-origin → your relay → public CORS proxy → pasted capture → webxdc peer → offline register) with a verdict and a fix printed per rung, the same intel payload drawn on a planet globe with geodesic links, spherical control fields and a live day/night terminator *and* on the SoCal basin plate, and an honest `SIM` watermark whenever nothing live answered. Decodes/encodes `getEntities`, portal-detail and plext payloads, IITC GeoJSON/KML/CSV exports and intel permalinks. Ships as `ingress-intel.xdc`. See [docs/ingress-intel-map-viewer.md](docs/ingress-intel-map-viewer.md) and the [connector research](docs/ingress-intel-connector-research-2026-10-07.md).
- **[CASEFILES · 4DWM](casefiles.html)** — the static-analysis lab for the 1998 kr0me corp Tripod library and the 1996 Rodger Ramrod DOS4GW package: Wayback CDX recovery behind a SHA-1 gate, fflate unzip in memory, SLEIGH x86 16/32, the Ghidra decompiler as WebAssembly — and a 4DWM plate that draws the capture corpus as a ridged relief over a playable capture-date timeline, and whatever artifact is on the table as a bit-plane relief with an offset sweep. Motif-style pips carry the record; VRML 2.0 exports the current field. Ships as `casefiles.xdc` (a real webxdc ZIP) and as the single-file `casefiles-inlined.html`; see [docs/casefiles-4dwm.md](docs/casefiles-4dwm.md).
- **[Lantronix Lab](lantronix-lab.html)** — the deep dive that starts at a thumb-sized Lantronix xPort Pro (16 MB flash, ColdFire, µClinux) and ends at a generated EAGLE design for a mains-powered RS-232 ↔ RJ45 wallplug: a device matrix that keeps DSTni-EX (x86) and DSTni-FX (ColdFire) apart, a client-side firmware triage tool that goes magic → container → architecture → Ghidra language, the µClinux stack Lantronix actually ships with a DistroWatch-reality-check on alternatives, a JVM-vs-Java-Card panel with a real `.class`/`.cap` reader and bytecode disassembler, and an EDA viewer that renders the generated `.sch`/`.brd` and re-runs the design rules in the browser. See [docs/lantronix-uclinux-deep-dive-2026-10-08.md](docs/lantronix-uclinux-deep-dive-2026-10-08.md) and [hardware/lantronix-wallplug/](hardware/lantronix-wallplug/).
- **Wallplug family** — the xPort Pro wallplug is now one of four generated, rule-checked EAGLE designs built by a single design-agnostic pipeline: a **WiMAX CPE** carrier for a PCI Express Mini Card 802.16e modem (Intel Centrino 6250; USB half wired, PCIe half honestly left open), a **Raspberry Pi Zero 2 W wall-socket** carrier with wired Ethernet (WIZnet WIZ850io on SPI0) and Ethernet-over-powerline (chargebyte PLC Stamp mini 2 on SPI1), and a standalone **HomePlug Green PHY ↔ Ethernet bridge** (QCA7005 + ESP32 + W5500). Every pad coordinate is imported from a published KiCad footprint by `tools/import-kicad-footprints.mjs`; creepage follows the chargebyte datasheet's 8 mm / 6.5 mm / 4000 Vac figures where that module is fitted; and `tools/replacement-parts.mjs` records 83 sourced substitutes with verdicts, including the ones marked *not-a-substitute*. See [docs/wimax-pi-powerline-variants-2026-10-08.md](docs/wimax-pi-powerline-variants-2026-10-08.md) and [hardware/](hardware/).
- **[CITY SUBSURFACE 4Dwm](lawrence-subsurface.html)** — the shared SoCal-family city engine ships as fifty-nine apps: Lawrence KS, Atlanta GA, Kansas City MO, Buffalo NY, Toronto ON, statewide California/Nevada/Arizona/Utah/Colorado/New Mexico/Oregon/Washington/Idaho/Montana/Wyoming/North Dakota/South Dakota/Nebraska/Kansas/Oklahoma/Texas/Iowa/Missouri/Minnesota/Louisiana/Mississippi/Alabama/Georgia/Wisconsin/Michigan/Illinois/Indiana/Ohio/Pennsylvania/Arkansas/Kentucky/Tennessee/Virginia/West Virginia/North Carolina/South Carolina/Florida/Maryland/Delaware/New Hampshire/Vermont/Maine/Massachusetts/Connecticut/Rhode Island/Alaska/New Jersey/New York/Hawaii frames, and Guam, American Samoa (Tutuila–Manuʻa), U.S. Virgin Islands and Midway territory frames. Each keeps the Gazetteer, local `rec.geocache` GPX import, BagIt export and plan view. Lawrence has a disclosed 8×8 USGS 3DEP sample grid plus five verified GNIS points; the state/territory starter registers use per-ID GNIS primary points with synthetic relief rather than claiming DEMs. Build with `npm run build:city-subsurface`; see [the evidence/build notes](docs/city-subsurface.md).
- **[COUNTRY VIEWER](country-viewer.html)** — the PC-Globe-style country viewer (S4 country thread): an offline, searchable full-coverage register of 233 countries/territories with CIA World Factbook notes, packaged as `country-viewer.xdc` — capital and reference-point coordinates, area, population, languages, government type, and national-anthem titles — pinned to `factbook/factbook.json@144d6977b2b0` with per-file SHA-256 in `resources/country-viewer/`. Build the dataset and bundle with `npm run build:country-viewer`. The 1990 PC Globe database itself is decoded by the dependency-free Java reader in `tools/pcglobe/` (dump in `research/pcglobe-java/`), and the [planet viewer](planet-viewer-4dwm.html) opens on a GLOBE plate that reuses the Red October globe with these capitals as markers.
- **[Historical Network Viewer — Keyhole slice](historical-network-viewer.html)** — the S6 evidence viewer for Denver's Keyhole BBS: dated observations, snapshot rights/capture status, a city-level place with no invented pin, merge/rejected-match logs, negative FidoNet searches, JSON/CSV export, and local TEXTFILES plus FTS-5000 FidoNet nodelist import with browser-side SHA-256. It is a citation fixture and local-import tool, not a bundled historical dataset; see [the fixture notes](docs/historical-network-keyhole-fixture-2026-10-22.md) and [FidoNet adapter notes](docs/historical-network-fidonet-adapter-2026-10-22.md).
- **[FOUR CORNERS · calculator port](four-corners-calc.html)** — the TI-83/89/92 browser bench runs the port's C core transpiled to an ES module. `npm run build:four-corners-calculator` stages the same core and interface as a standalone app under `apps/four-corners-calculator/`; `npm run test:four-corners-calculator` runs the C/JS differential and real-browser checks.

Every 4Dwm-family Webxdc rebuilds from one command — `npm run build:4dwm`
chains the fourteen standalone packagers (casefiles, bluetops, cheyenne,
dalton-race, esgvrop, four-corners, glendora-high, greeran-family,
greeran-subsurface, ingress-intel, sanborn-restaurant, SoCal Subsurface (also
mirrored to the legacy `planet-viewer-4dwm.xdc` filename) and its inlined
edition, vincennes), then
builds the fifty-nine shared city/state/territory bundles; each app also has its own
`npm run build:<name>`, and `npm run check:casefiles` proves CASEFILES' two
derived artifacts still match their sources byte for byte.

## Tools

| Tab | Purpose |
| --- | --- |
| **Ensō Forge** | Parameterised ensō brushstroke; its packed *Ensō ID* doubles as the vault password. |
| **Haiku Wallet** | Mines 128-bit mnemonics until the 12 words partition into 5-7-5, derives `m/44'/0'/0'/0/0`, stores them in an AES-256 vault. |
| **Inspector** | Validates a phrase's BIP-39 checksum, shows its syllable/5-7-5 breakdown, derives address + xpub. |
| **Recovery Lab** | Brute-forces `?` words, repairs typos/anagrams, mines BTC vanity addresses — optionally pinned to an address fragment you know is yours. |
| **Art Gallery** | 100 curated checksum-valid BIP-39 art patterns (repeat stems, haiku/poetic scans), re-verified live on every render. |
| **MonKey Miner** | Mines Banano wallets for rare monKey accessories, fully offline. |
| **Autobiography** | Chapters plus an embedded filesystem; exports as one self-contained HTML book. |
| **Crypto Cookbook** | The 83-section reference, framed byte-identical from `/apps/cookbook/`. |
| **[OpenPGP Workbench](apps/openpgp-workbench/README.md)** | Local messages, public keyrings with fuzzy name/email search, and bounded private-key wordlist recovery. Fingerprint confirmations remain exact; filtering never reduces the full-ring export. |
| **Waves practice** | Explicitly synthetic paper portfolio/orders; no wallet, real funds, storage or exchange connection. [Scope and historical `.hts` investigation](docs/waves-paper-practice-2026-11-17.md). |
| Terminal / Market Data | Original tools; market prices are an offline simulation from the labeled historical snapshot, not live quotes. |

## Recovery Lab

Ported from the recovered `crypto-mnemonic-mining-app` (June 2026, ethers-based)
onto this repo's own stack — `@scure/bip39` for checksums, the wallet's BTC
P2PKH derivation instead of ethers/bananojs, no new heavy dependencies.

**Find `?` words.** Mark each unread word with `?`. A BIP-39 phrase carries its
own checksum, so of the 2048 words that could fill a slot only ~1 in 16
survives for a 12-word phrase (1 in 256 for 24 words) — the checksum does most
of the work. One missing slot scans instantly; two walks 2048² = 4.2M
combinations chunked and cancellably (a few minutes at most; more than two is
out of scope for a browser lab).

**Repair typos & anagrams.** Words outside the wordlist are replaced by their
anagrams (the wordlist has 56 anagram classes: `canoe/ocean`, `armed/dream`,
`alert/alter/later`…) and near edits — Levenshtein distance ≤ 2. If every word
is valid but the checksum still fails, each single word is tried against its
edit-distance-≤ 1 neighbours plus anagram mates, catching the silent swap that
spell-check cannot see.

**Pinning to an address.** Repairs and fills frequently have *several*
checksum-valid outcomes — the checksum cannot tell them apart. Paste the first
characters of an address you know the wallet owned and only candidates whose
BTC legacy derivation contains that fragment survive. That is also what makes
recovery deterministic instead of "first 20 valid hits".

**Vanity mining.** Mines fresh 12-word mnemonics until the BTC legacy address
starts with your prefix (case-sensitive Base58; the leading `1` is optional).
Each extra character is ~58× the work: two characters are seconds, three are
minutes, four are a long night. Cancels like everything else.

## Art Gallery

The 100-entry catalog shipped with the vanilla workbench port
(`js/haiku-catalog.js` in `shdwelf/Html5`): 40 eleven-word repeat stems with
their checksum word, 20 fifteen-word, 10 twenty-four-word patterns, and 30
haiku/poetic scans. In BIP-39 the last word is never free — its low bits are
the checksum of everything before it — so an eleven-word stem of one repeated
word pins exactly one valid ending. The stem is chosen; the checksum decides
the last word. These are found art.

Every card re-validates its phrase against the real BIP-39 checksum on render
(and `test/catalog.test.ts` locks all 100), so a corrupted import is visible
immediately. Haiku entries display their greedy 5-7-5 layout with per-line
syllable counts, and any entry can be piped to the Inspector.

## Inspector upgrades

- **Per-word chips** under the input — each word with its syllable count,
  red when not in the wordlist (ported from the mining app's live validation).
- **Explorer section** (Coleman-style): BIP-39 passphrase ("25th word"),
  custom derivation path, seed hex, root xpub, and a first-N accounts table.
  Private keys stay hidden behind a per-row reveal; the root xprv is never
  rendered. A passphrase changing every derived address is demonstrated in
  `test/syllables-explorer.test.ts`.
- **Greedy 5-7-5 fallback** now lives in `src/lib/syllables.ts`
  (`greedy575`), shared by the Inspector and by `itemFromMnemonic`, replacing
  the old behaviour of dumping a non-haiku phrase onto a single line. The
  ported version had a defect: words after the third line filled were
  silently dropped. Fixed here — the layout always accounts for every word —
  and locked by test.
- The syllable **exception table** dropped three dead keys (`area51`,
  `create_`, `science_`) that could never match after non-letters are
  stripped.

## Vault files and the standalone decryptor

Besides the existing crypto-js exports, the wallet now speaks a
format-designed-for-archival vault file:

```
haiku-vault-v1.<base64( 0x01 | salt(16) | iv(12) | ciphertext‖tag )>
```

AES-256-GCM, PBKDF2-HMAC-SHA256 × 120,000, salt separate from the IV so one
Ensō ID can safely back multiple files. Implemented with `@noble/ciphers` in
the app; round-trip, wrong-password and single-character-tamper cases are
covered by `test/vaultfile.test.ts`.

**🧰 Standalone decryptor ⬇** generates a single self-contained HTML page
(no imports, no network, verified by test) that decrypts `.haikuvault` files
with native WebCrypto — optionally with the current vault pre-embedded. Save
it next to your backups: it opens from a USB stick in fifty years' time, which
is the whole point of an offline vault. **📥 Import .haikuvault** decrypts
with the current Ensō ID and merges without duplicates.

## The piped inbox

Any tool can **park** a value in the inbox (`📤 Pipe`) or **pull** one out
(`📥 Pull from Pipe`). The floating inbox can also **push** a value straight into
a tool, which focuses that tab and delivers the payload.

Content is typed (`mnemonic`, `haiku`, `address`, `xpub`, `json`, `text`) and the
UI only offers targets that accept the type — so a mnemonic mined in the wallet
can be sent to the Inspector, but an address cannot.

### What was broken

The original provider (`hyper-portal-2.27.0-PIPED-installer.html`) kept a single
`inboundPayload` slot and no persistence. Four concrete defects, each now covered
by a regression test in `src/pipe/PipeProvider.test.tsx`:

1. **Back-to-back sends lost data.** Delivery was one `useState` slot, so
   `sendToTool(a); sendToTool(b)` overwrote `a` before any consumer ran — only
   `b` arrived. Deliveries are now an append-only queue drained per tool.

2. **The inbox did not survive a reload.** Pipes lived only in React state, which
   makes "park this for later" meaningless across a refresh. Pipes and in-flight
   deliveries now persist to `localStorage`, with corrupt/quota-limited storage
   degrading to memory instead of throwing.

3. **Empty content read back as a miss.** `consumePipe` ended in
   `?.content || null`, so an empty string — legitimate payload — was
   indistinguishable from a missing pipe. Now `?? null`.

4. **Colliding ids.** Ids came from `Math.random().toString(36).substring(2,10)`.
   Since rows are keyed by id and `removePipe` filters on it, a collision deletes
   the wrong entry. Now `crypto.randomUUID()` with a timestamped fallback.

Additionally, consumption used to be an impure read (`consumeInbound` returned the
payload *and* cleared it), which is fragile under React StrictMode's double-invoked
effects. Delivery is now explicit: `usePipeReceiver` hands the payload to a handler,
records the delivery id in a ref, and acks it — so a repeated effect run cannot
apply the same payload twice.

I verified 1, 3 and 4 by running the new tests against a faithful replica of the
original provider and watching them fail. Defect 2 is likewise reproduced. The
late-mount guarantee (a delivery waits for a tool that has not been opened yet) is
hardening rather than a reproduced regression — the old code happened to survive
that case.

### Using it in a tool

```tsx
// produce
<PipeOutButton draft={{
  content: item.mnemonic, contentType: "mnemonic",
  sourceId: "wallet", sourceName: "Haiku Wallet", label: `${item.id} mnemonic`,
}} />

// consume: pushed deliveries
usePipeReceiver("inspector", (delivery) => setText(delivery.content));

// consume: user-initiated pull
<PipeInButton accepts={["mnemonic", "text"]} onReceive={(content) => setText(content)} />
```

## Recovered HTML5 apps (`/apps/`)

`npm run dev` also serves the other apps recovered from `Html5-sync-incoming`,
over the dev server's origin rather than `file://`:

| URL | App |
| --- | --- |
| `/apps/` | Index, with a live secure-context / microphone check |
| `/apps/anc-studio/` | ANC Studio Ultra — adaptive multi-band FxLMS over AudioWorklet |
| `/apps/sound-sanctuary/` | Sound Sanctuary — complete local Noise Canceling Sanctuary snapshot; microphone opt-in, not hearing protection |
| `/apps/aura-sound-studio/` | AURA Sound Studio — complete local DSP lab, with its alternate saved-settings snapshot; not certified branded processing |
| `/apps/armstrong-madison/` | Armstrong–Madison Cipher Lab — supplied 18-section workbench plus offline source review, literal AFIO-key audit and explicit-only working-key save/share; no verified complete decipherment. [Research and build notes](docs/armstrong-madison-cipher-review-2026-11-17.md). |
| `/apps/torrent-atlas/` | Torrent Atlas — local magnet/torrent inspection and v1 creation, explicit outbound search links and qualified password-manager research; no swarm activity |
| `/apps/openpgp-workbench/` | Local OpenPGP tools, verified Android file saves and opt-in PUBLIC certificate remembering; no automatic secret storage |
| `/apps/cyberchef/` | CyberChef Renovated Kitchen — 519 recipes after unioning the Html5 and Html5-sync-incoming recipe sets, plus file input and save. Includes QR/Aztec generation and image decoding, CueCat and postal barcode recipes, Avery LabelPro-style N-up labels, an educational multiplicative ElGamal demonstration (not FHE), and offline SFX support. See the [barcode notes](docs/cyberchef-aztec-cuecat.md), [SFX coverage audit](docs/cyberchef-sfx-coverage-audit-2026-10-13.md), [field-cipher deep dive](docs/field-cipher-deep-dive-2026-10-14.md), and [recipe-sourcing notes](docs/recipe-sourcing-round-4-2026-10-14.md) and [round 5](docs/recipe-sourcing-round-5-2026-10-14.md) for the tested cryptography and historical recipes. |
| `/apps/red-october-command-viewer/` | Offline fictionalized story-index globe and schematic profile viewer; exports VRML 2.0 and a Xena binary-preservation XML wrapper. No real submarine tracks or precise internal layouts. Ships as `red-october-command-viewer.xdc`. |
| `/apps/cookbook/` | Crypto Cookbook — 83-section reference, framed by the Cookbook tab |
| `/apps/cryptofountain-bbs/` | CryptoFountain BBS — P2P microblogging with erasure codes |

The new [San Gabriel Valley field atlas](docs/san-gabriel-valley-field-atlas.md)
adds a plants/animals screensaver, eight-page color-image DjVu with two maps,
local DjVu file reader and conceptual Azusa Canyon VRML97 study. Vincennes is
now a first-class library entry. The separate `/apps/network.html` catalog
includes God’s Eye View (public feeds are disconnected until Connect). Art
Studio’s **Field Studio** tab makes public field/heart art independently of
mnemonic inputs.

The complete browser catalog is generated with `npm run build:app-catalog` and
contains the same 108 reviewed public entrypoints as the Android catalog, not
only the highlights above. `npm run audit:app-sources` separately accounts for
all tracked imported and maintained source entrypoints without auto-publishing private research,
wallet candidates or unbuilt shells. See the [Android save and data-retention
notes](apps/html5-offline-launcher/README.md) before upgrading/reinstalling.

The BBS shipped with a Cloudflare Insights beacon; it has been stripped so the
page is fully self-contained and makes no external requests.

### Why serving them matters

`getUserMedia` is only available in a [secure context](https://developer.mozilla.org/docs/Web/Security/Secure_Contexts).
Local-file handling varies by browser and is not a reliable deployment path.
Serve from HTTPS or an HTTP loopback development origin; microphone capture
still requires your consent and appropriate OS permissions. This is not a
claim of certified acoustic ANC or hearing protection.
The same applies to the MonKey API: `file://` pages get a `null` origin, which
CORS rejects.

A small Vite middleware (`appsDirectoryIndex` in `vite.config.ts`) rewrites
directory URLs under `/apps/` to their `index.html`, which the SPA fallback
would otherwise swallow.

### CyberChef: file input, byte-exact Base64, save

The kitchen had no file input and no way to save output, and its `To Base64`
operation was `b64FromBytes(utf8Encode(text))` — running bytes through UTF-8,
which corrupts anything that isn't valid UTF-8. Added:

- **📁 Load File** — reads raw bytes. The loaded file (not the textarea)
  becomes the pipeline source, so binary is never re-encoded.
- **File / Binary to Base64** — byte-exact, with optional line wrapping.
  Also **Base64 to File / Binary** and **File / Binary to Data URI**.
- **→ Base64** — one-click recipe: prompts for a file and encodes it.
- **💾 Save Output** — downloads the result. Base64 output is decoded back to
  real bytes, so *File → Base64 → Save* reproduces the original file.

### CyberChef: Base62 and encrypt-to-link

- **To Base62 / From Base62** — radix 256→62 over the `0-9 A-Z a-z` alphabet.
  URL-safe with no padding and nothing to percent-escape, byte-exact, and
  leading zero bytes are preserved as leading `0` characters like Base58.
- **AES-GCM File (password)** — the existing `AES-GCM` op runs data through
  `TextEncoder`, so it corrupts any non-UTF-8 file. This one operates on raw
  bytes. Layout is `salt(16) ‖ iv(12) ‖ ciphertext ‖ tag`, PBKDF2-SHA256 at
  250k iterations, with the salt separate from the IV so one password can be
  reused across messages.
- **Encrypt to Link / Decrypt from Link** — packs the ciphertext into a URL
  fragment (`#k=…`). The fragment is never sent to the server hosting the page.

Verified in Node against a 2,000-byte binary with leading zeros: exact
round-trip, wrong password rejected, single-character tampering caught by the
GCM tag, and a fresh salt+IV on every encryption.

**Size ceiling, and it is low.** Base62 expands data ~1.34×, and AES-GCM adds 44
bytes of header and tag. A 2 KB file becomes a **2,781-character URL** — already
past the ~2,000 characters most servers and shorteners accept. Worse, link
shorteners routinely drop everything after `#`, which is exactly where the
ciphertext lives. `Encrypt to Link` warns when the URL crosses 2,000 characters.
For anything but a short note, encrypt to a *file* and share a link to the file.

Binary travels the text pipeline as a Latin-1 string (one code unit per byte)
via `binStrFromBytes` / `bytesFromBinStr`. Verified on a 4096-byte adversarial
payload including NULs and `0xFF`: the output equals Node's
`Buffer.toString("base64")` exactly, while the old UTF-8 path does not.

## Ghidra + CyberChef safe-source workflows

The in-app recipe packs cover byte-safe encoding, toy XOR/crib work,
round-trip cipher demonstrations, and static MZ-header preflight. They reuse
existing CyberChef operations; they do not emulate or launch programs. The
source assessment for `N17Pro3426/ViewerMade` records why that compiled malware
zoo was **not cloned or imported**. See
[`docs/ghidra-cyberchef-recipes.md`](docs/ghidra-cyberchef-recipes.md),
[`docs/ghidra-headless-benign-sample-methodology.md`](docs/ghidra-headless-benign-sample-methodology.md),
and [`docs/geomate-viewermade-source-check-2026-10-07.md`](docs/geomate-viewermade-source-check-2026-10-07.md).
Geomate.jr analysis is separately gated by the reverse-engineering clause in
the Brand 44 User's Guide; no Geomate.jr binary analysis is claimed.

## MonKey Miner

The typed Recovery suite retains its existing MonKey Miner, and the original
Gen2 **Banano Lab** now mounts a bounded miner beside its existing account
and authenticated encrypted-file controls. No replacement wallet generator was
added. Both use the same maintained trait selector and independently drawn SVG.

### Pinned-source selection, not a live-service promise

The earlier xmur3/Mulberry trait simulation was **not** the official algorithm,
and matching nominal weights did not establish matching addresses. That claim
is withdrawn. The maintained selector now ports the Go code at
`appditto/MonKey@8cb98f8c6a1eb8557e119b3e48c0d50f5326063a`:

- Checksum-verify the public `ban_` address; hash its **lowercase public-key hex**
  plus the configured service seed using SHA-256, not a wallet secret.
- Preserve filename ordering, inclusive byte thresholds, truncated 12-bit item
  intervals, the `0xfff` index-zero fallback and variable color-byte consumption.
- Use exact discrete probabilities. Flamethrower is about **1 in 973** under
  this model, not the former nominal 1-in-941 claim. Two alternative hats
  cannot both occur; an impossible All filter is refused.
- The public upstream default service seed is `1234567890`. The real deployment
  can override `MONKEY_SEED` or serve special vanity art. **Exact live-service
  parity has not been verified.** Banano Lab exposes the configuration string
  separately from private account seeds.

`tests/monkey-protocol.test.mjs` compares 130 independently translated Python
controls and exhausts all 4,096 item choices in each category. The three MonKey
Vitest files cover all 68 items, a deterministic 100,000-hash distribution,
real accounts and rendering. These are source/default-model tests, not a live
API oracle, security audit or statement that an account is safe for funds.
The integrated miner yields every four accounts and stops at its chosen limit
(maximum 20,000), 120 seconds or 20 matches. Winning secrets remain memory-only;
select one to use the **existing** encrypted `.bananovault` export.

The integrated browser workflow also checks a selected mined account through real encrypted-file download, independent Node AES-GCM decoding, clear and authenticated re-import. Original vector symbols replace emoji glyphs for all 13 misc items, so the rare Flamethrower remains visibly recognizable without installed emoji fonts.

### Artwork: why the official assets are not bundled

**The official monKey artwork cannot be redistributed.** appditto/MonKey splits
its licence: the MIT grant covers code only —

> All code is copyrighted by Appditto LLC under the MIT license.

— while the assets are explicitly excluded, and the LICENCE enumerates all 68
accessory SVGs individually (`flamethrower-[...][w-0.04].svg`, `crown-...`,
`hat-jester-...`, every body part) under:

> The monKey logo, animations, and all assets including those in the "src/static"
> and "server/assets" folders are copyrighted by Appditto LLC and used by
> permission **for this project only**. Use of these assets without express
> written consent from Appditto LLC for any reason is **strictly forbidden**.

Copying them into this repo would breach that, so the miner offers two modes:

| Mode | Behaviour |
| --- | --- |
| **✏️ Offline art** (default) | Deterministic SVG drawn locally from the address hash, showing the accessories it rolled. Not the official art. No network. |
| **🖼 Official art** | Loads the real monKey from `monkey.banano.cc` at runtime — using the public service as intended, redistributing nothing. Falls back to the offline drawing if unreachable. |

Toggle it from the miner header; the choice persists. If you obtain written
consent from Appditto, the swap is `MonkeyAvatar` → composite the real layers.

## Autobiography and the embedded filesystem

The `📖 Autobiography` tab is a book with its own filesystem, so photographs,
scans, letters and certificates live *inside* the book rather than beside it.

### The filesystem (`src/lib/vfs.ts`)

IndexedDB, not localStorage — a book's attachments are scans and photographs,
megabytes rather than kilobytes.

- **Content-addressed.** Every file is hashed with SHA-256 and the bytes are
  keyed by that hash, so the same scan referenced from three chapters is stored
  once. `usage()` reports how much duplication was avoided.
- **Reference-counted deletion.** Removing one of two entries that share content
  keeps the bytes for the survivor; the blob is only dropped with the last
  reference. A naive delete-by-hash would silently orphan the other entry, so
  there is a regression test for exactly that.
- **Buffers, not Blobs.** Content is stored as `ArrayBuffer`; Blobs do not
  structured-clone reliably across engines.
- Entries carry `name`, `dir`, `type`, `size`, `addedAt` and an optional
  `caption`; metadata edits never touch the content hash.

### Writing

Chapters are plain text — a blank line starts a new paragraph. Attachments are
referenced as `[[file:name]]`:

- a reference **alone on a line** becomes a captioned `<figure>`;
- a reference **inside a paragraph** becomes a download link;
- a reference to a file that is not in the book is flagged, both in the editor
  and in the output, rather than silently vanishing.

Manuscript text and chapter titles are HTML-escaped, so a diary entry containing
`<script>` is printed, not executed.

### Export

**⬇ Export book** writes one self-contained HTML file: every attachment is
inlined as a data URI, there is a linked table of contents, print CSS breaks
pages at chapters, and the file contains no scripts and no external references.
It opens from a USB stick in fifty years' time.

### Recovering the original vault

`greeran-book.html` kept drafts in `localStorage` under
**`greeran-book-vault-v1`** (styles under `greeran-book-style-v1`), and its own
text says so: *"Files live only in this browser until exported."* It was never
committed to any repo.

`localStorage` is keyed by **origin**, which is usually why the vault looks
empty: a vault written at `file:///…/greeran-book.html` is invisible from
`https://…github.io/…`. Nothing is lost — it is another origin's storage.

Open the book from the origin you wrote on, press its **Export vault** button
(or `copy(localStorage.getItem('greeran-book-vault-v1'))` in the console), then
use **Import & serve → Import vault JSON**. The export is
`{ version, files: { "/chapters/00-premise.md": "…" } }`; each entry is filed
under `/vault` at its original path, and re-importing skips what is already
there.

### Genealogy as attachments

**File the research documents** puts the Seize Quartiers, family tree, military
service map and bibliography under `/genealogy` and adds a chapter that cites
each with `[[file:…]]` rather than reprinting it — the book's own distinction
between a claim and the evidence behind it.

### Serving the filesystem — micro_httpd as a Service Worker

`public/book-sw.js` is a port of ACME Labs' `micro_httpd`
(BSD-2-Clause, © 1999–2005 Jef Poskanzer; notice retained in the file). With it
running, attachments get real URLs under `/book-fs/…` instead of temporary
`blob:` handles, so they can be linked, framed and bookmarked.

Carried over feature for feature:

| micro_httpd | here |
| --- | --- |
| security against `..` snooping | paths containing `..` are refused, not resolved — after percent-decoding, and NUL bytes rejected too |
| the common MIME types | `figure_mime()`'s table, with the entry's own type preferred |
| trailing-slash redirection | a directory without `/` returns 301 |
| `index.html` | served in preference to a listing |
| directory listings | generated, with sizes and captions |

**What could not be ported.** micro_httpd runs from `inetd` and owns a socket; a
page cannot bind one. A Service Worker also does *not* create a secure origin —
it **requires** one, and refuses to register on `file://`. That is the same
constraint that stops the microphone prompting there. What it does give you is a
real HTTP surface over the embedded filesystem on whatever secure origin is
already hosting the book.

### The cookbook

The Crypto Cookbook is served at `/apps/cookbook/` and framed by the
`📚 Crypto Cookbook` tab, so the document stays byte-identical to the original
rather than being re-typeset.

## Collapsible shell

Everything collapses, and the collapse state persists.

| Control | Desktop (>=1024px) | Narrow |
| --- | --- | --- |
| **☰ hamburger** | toggles the left nav between labels and an icon rail | opens the nav as an off-canvas overlay |
| **📥 Pipe Inbox** | docks a 20rem panel beside the content | opens the inbox as an overlay |
| **Section headers** | collapse individual panels inside each tool | same |

`src/shell/AppShell.tsx` owns the layout; `src/shell/Collapsible.tsx` is the
reusable section. Notes on the details that are easy to get wrong:

- **Collapsed panels are hidden, not unmounted.** Unmounting would discard tool
  state — a half-typed mnemonic, a page of mined MonKeys.
- **Overlays are deliberately not persisted**, unlike the rail and dock. Restoring
  a modal overlay on load would drop the user behind a backdrop. Escape and a
  backdrop click both close them, and body scroll is locked while one is open.
- **The icon rail keeps accessible names** via `title`, so collapsing to icons
  does not strip the nav for screen readers. Toggles expose `aria-expanded` /
  `aria-controls`, and the active tool is marked `aria-current="page"`.

Covered by 13 tests in `src/shell/AppShell.test.tsx` across both breakpoints.

## Layout

```
src/
  shell/
    AppShell.tsx           hamburger, collapsible nav rail, docked inbox
    Collapsible.tsx        reusable collapsing section
    hooks.ts               persisted state, media query, escape, scroll lock
  pipe/
    types.ts               content types, Pipe/Delivery/PipeDraft, MAX_PIPES
    PipeProvider.tsx       store, persistence, delivery queue, usePipeReceiver
    PipeButtons.tsx        PipeOutButton / PipeInButton
    PipeInboxPanel.tsx     inbox contents for the shell sidebar
    PipeProvider.test.tsx  14 regression tests
  lib/
    vfs.ts                 content-addressed IndexedDB filesystem for the book
    bookImport.ts          vault recovery, genealogy filing, server control
    monkey/                accessory catalog + offline deterministic generation
    wallet.ts              BIP-39/44 (passphrase + custom paths), 5-7-5 partitioning, mining, AES vault, explorer
    recovery.ts            ?-word brute force, typo/anagram repair, BTC vanity mining
    catalog.ts             100 curated checksum-valid art patterns
    vaultfile.ts           AES-GCM .haikuvault format + standalone decryptor generator
    syllables.ts           heuristic syllable counter, greedy 5-7-5 layout
    enso.ts, rng.ts        ensō rendering + seeded RNG
  components/              tool tabs
test/
  recovery.test.ts         brute force, repairs, address pinning, vanity
  catalog.test.ts          all 100 entries checksum-valid, types, uniqueness
  vaultfile.test.ts        format round-trip, tamper, decryptor self-containment
  syllables-explorer.test.ts  greedy layout, exception hygiene, explorer derivation
  new-tabs.test.tsx        render smoke: Recovery Lab, Art Gallery, wallet buttons
  vfs.test.ts              filesystem: dedupe, refcounted delete, persistence
  book.test.ts             chapter rendering, escaping, single-file export
  book-import.test.ts      vault recovery, genealogy citations, micro_httpd paths
  monkey-stats.test.ts     100k-hash pinned-model distribution check
  monkey-miner.test.ts     address generation + end-to-end mining
public/apps/               recovered HTML5 apps, served over HTTPS
public/genealogy/          research documents filed as book attachments
public/book-sw.js          micro_httpd ported to a Service Worker
```

## Security

Seeds are generated in the browser for entertainment and education. **Do not store
real funds in them.** The vault is AES-256 encrypted with your Ensō ID, but the
plaintext export writes mnemonics in the clear.

## Project Y — Los Alamos Badge Archive

Open [`los-alamos.html`](los-alamos.html) through any static HTTP server, or run:

```bash
python scripts/serve-los-alamos.py   # port 5173; root redirects to the archive
node --test tests/los-alamos.test.mjs
```

A separate HTML5 app with locally vendored Three.js; the existing SITE-K homepage and workbench
build are unchanged. Features: responsive gallery/list, surname A–Z index, search,
natural badge-number sorting (unknown numbers last), record/source dialog,
locally saved favorites, filtered CSV export, and paginated Commons import.

Seven researched photographs and manually transcribed identifiers are bundled in
`assets/los-alamos/`. A **1,404-file A–Z source index** is now bundled in
`data/project-y/`, so the complete snapshot is searchable on startup. The default
contact-sheet view supports 100, 250, or all files, with card/list alternatives.
Each record links to its exact source filename. Remote photographs still require
internet access. The optional refresh button checks all 26 Commons surname
categories; failed updates never discard the available bundled index. Two failed requests stop a batch to avoid prolonged waits
when offline. Online additions remain in memory; the bundled snapshot loads every session and favorites persist when browser
storage is available. Fonts are optional network enhancements with local fallbacks.

**Historical limits:** the public image collection is not a complete Manhattan
Project personnel roster. It includes alternate scans and approximately 1943–1947
material, including postwar photographs. Names imported from filenames may contain
errors. No employee arrival order, security clearance, badge color, or unknown
badge number is invented. The source link on each record supplies context and
rights information. The export contains the current filtered ordering, across all
pages. No original photographs were generated with AI.

Research continuation: [Nicholas Metropolis — badge G-15](docs/los-alamos-metropolis.md), with a sourced wartime/postwar profile available in his badge detail panel.

Next researched record: [Stanley P. Frankel — badge O-2](docs/los-alamos-frankel.md), including alternate-photo uncertainty and the 1945–1946 ENIAC chronology.

### Three.js historical sites and VRML

The **Explore sites · 3D** section (`los-alamos.html#sites`) now includes Los Alamos,
Hanford (B Reactor exterior vignette), and the Trinity test site. Locally vendored
Three.js/OrbitControls power orbit, pan, zoom, top/reset views, and wireframe.
Each site has a downloadable VRML 2.0 `.wrl` scene under `models/project-y/`.
These are explicitly schematic exterior exhibits, not surveyed reconstructions,
current facility maps, engineering plans, or nuclear simulations. Trinity's ranch
house is a labeled displaced inset. No badge-holder assignments are inferred.

See [site research, sources, interpretation limits, and validation](docs/project-y-sites.md).
Regenerate exports with `node scripts/build-project-y-models.mjs` and run:

```sh
node --test tests/los-alamos.test.mjs tests/project-y-sites.test.mjs
# Optional real-browser checks against the running preview:
# npm install --no-save --package-lock=false puppeteer-core @sparticuz/chromium
node tests/project-y-sites-browser.mjs
```

### The convention floor — venue exhibit and source check

[`convention-centers.html`](convention-centers.html) is a second Three.js/VRML
exhibit built on the same primitives-shared-with-the-exporter pattern. It renders
six schematic venue exteriors — the Las Vegas Convention Center (with the
Renaissance across Paradise Road and a Loop marker), the Sands Expo / Venetian
Expo with its stacked halls, the Anaheim Convention Center including ACC North,
the Javits Center, the Mandalay Bay Convention Center with the Delano / W tower
and its 64th-floor Skyfall band, and the Walter E. Washington Convention Center,
the building that houses Jim Sanborn's *Lingua* (the sculpture itself is modelled
in the Sanborn viewer described below, not here). Each has a downloadable `.wrl` under
`models/venues/`.

Everything is invented massing except three sourced measurements, which are
labelled in the geometry and in each file's `WorldInfo`: the Sands hall split
(upper halls A–D ≈ 32 ft 5 in, lower Hall G 13 ft 5 in), Skyfall's 64th storey,
and Lingua's 16-foot cylinders. These are not maps, floor plans, navigation aids,
or event-planning tools, and they depict buildings rather than attendance.

The research and source check behind the exhibit —
[venue chronology, name changes, show-by-show venue history, and the dating
brackets it produces](docs/convention-venues.md) — supports Chapter XI of
`greeran-book.html`. Regenerate exports with
`node scripts/build-venue-models.mjs` and run:

```sh
node --test tests/venue-sites.test.mjs
```

### The Sanborn installation viewer — source-checked

The "convention center VRML" in the workshop's own history is **not** the venue
exhibit above: it is [`public/apps/kryptos-vrml/index.html`](public/apps/kryptos-vrml/index.html),
the webxdc-packaged Sanborn installation viewer, whose `SCULPTURES` registry
holds eleven Sanborn sites (keys `1`–`9` and the tab strip switch between them)
— one of which is *Lingua*, at a convention center. That app, not a lost file,
is the artifact; tab 06 of the venue exhibit is only the shell of the building
and now links to it.

Every installation in the viewer was source-checked on 28 September 2026 and now
carries a `verified` line and a `sources` list, rendered in a new **SOURCES &
VERIFICATION** section of the info panel. Two errors were corrected: *Lingua*'s
venue is the **Walter E. Washington Convention Center** (installed 2002, building
opened 2003, renamed 2007) and its eighth script is **Ethiopic (Ge'ez)**; the
**Cyrillic Projector** is a permanent installation at **UNC Charlotte, installed
1997**, not a private-collection piece from 2002. Interpretation is now flagged
as interpretation on the entrance slabs, the Berlin Wall segments and Atomic
Time, and the K4 panel carries the post-auction position: the archive sold for
$962,500 on 20 November 2025, and the cipher system that produced K4 has still
not been broken. Details and the full table are in
[§10 of the venue note](docs/convention-venues.md). Repack with
`sh tools/pack_kryptos_xdc.sh` and run:

```sh
node --test tests/sanborn-viewer-sources.test.mjs
```

### One container: the Sanborn Suite

The codex and the viewer now also ship **fused into a single webxdc app** —
[`public/apps/sanborn-suite/index.html`](public/apps/sanborn-suite/index.html),
distributed as `sanborn-installations.xdc` (with `sanborn-suite.xdc` retained as
a compatibility name). Both names package the complete suite: the Codex’s
**30-installation catalogue** and the viewer’s **11 source-checked site entries**.
The catalogues intentionally remain whole rather than being deduplicated into an
ambiguous headline total, because some entries overlap and the viewer also holds
context locations. Both programs are carried whole inside one file as base64
payloads and written into their own same-origin child documents on first use, so
every feature keeps working — React/three.js galleries, the Cipher Lab and the
zen-garden skins on one side, raw-WebGL scenes, the cipher simulator and the
source-checked panels on the other — without their CSS resets, globals or key
handlers colliding.
Switch with the header buttons or <kbd>Alt</kbd>+<kbd>1</kbd> /
<kbd>Alt</kbd>+<kbd>2</kbd> / <kbd>Alt</kbd>+<kbd>3</kbd> from anywhere,
including from inside either app; each child is handed the host's
`window.webxdc` so the container keeps one identity. Nothing is fetched at
runtime — the tests assert that.

```sh
node scripts/build-sanborn-suite.mjs     # regenerate from the two packaged apps
sh tools/pack_sanborn_suite_xdc.sh       # pack sanborn-installations.xdc (+ suite compatibility name)
node --test tests/sanborn-suite.test.mjs
```

### The "CES For Dummies guide" — source check

There is no retail title called *Consumer Electronics Show For Dummies* — but
the sponsored *For Dummies, [Sponsor] Special Edition* line is real, catalogued
and ISBN-bearing (128 custom titles in Open Library), and CES exhibitors
commissioned their own: Qorvo published *Internet of Things For Dummies* with
Wiley in December 2016, a month before CES 2017. The full check — including what the author's own 1,000-title library list
does and does not contain, and what the Internet Archive holds on CES (Mattel's
1978 planning memos, not a guidebook) — is in
[docs/for-dummies-source-check.md](docs/for-dummies-source-check.md) and feeds
Chapter XI of `greeran-book.html`.

Additional contextual source: the Bulletin of the Atomic Scientists feature
[“The faces that made the Bomb”](https://thebulletin.org/multimedia/the-faces-that-made-the-bomb/)
(Bulletin Staff, June 19, 2013) is linked in a research spotlight. See the
[source assessment](docs/los-alamos-bulletin.md) for extraction limits and research
priorities; no unseen gallery captions or badge records were inferred.

### Full archive showcase inspired by the montage

The user-supplied Bulletin montage is now included as a credited, reduced reference
with enlargement controls. It is not used for automated face identification. The
interactive montage is independently built from **1,404 Commons image-file records**
across all 26 queried surname categories; alternate scans are separate files, not
unique people. Seven records retain researched badge identifiers. Other labels
come from source filenames and are explicitly unverified. See
[full provenance, counts, and limitations](docs/project-y-catalog.md).

```sh
node scripts/build-project-y-catalog.mjs
node --test tests/project-y-catalog.test.mjs
node tests/project-y-catalog-browser.mjs
```

## SOCAL SUBSURFACE on TI calculators (`socal-calc/`)

`socal-subsurface.xdc` — a webxdc bundle whose payload is 691 KB of Three.js
drawing an animated 3D theater of Southern California's buried infrastructure —
is also a native port for three graphing calculators:

```
TI-83 / TI-83+ / TI-84+   Z80   96x64     .8xp
TI-89 / TI-89 Titanium    68k   160x100   .89z
TI-92 / TI-92 Plus        68k   240x128   .9xz
```

One integer-only C89 core, six screens (map, terrain section, layer list,
dossier, device sheet, boot), 117 features and 581 vertices in **8584 bytes** —
35 % of a TI-83's practical program budget. Open `socal-calc.html` for the
bench: it runs `socal-calc/core/*.c` transpiled to an ES module, so the preview
*is* the port rather than a second implementation of it.

`socal-calc/tools/xdc2c.py` produces the data pack by unzipping the `.xdc` and
running the app's own ES modules under node, not by scraping them, so a rename
upstream breaks the build instead of quietly corrupting the map. The terrain is
the app's own `elevationAt()` re-derived in fixed point and checked against 221
captured samples: mean error 2 m, worst 16 m.

```sh
make -C socal-calc test      # 36 core checks, C/JS differential test, containers
make -C socal-calc preview   # PBM frames for all three devices
```

The port reuses `calc/core/{tables,util,fb}.c` and all four `calc/tools/*.py`
unforked — see [`socal-calc/README.md`](socal-calc/README.md) for the full
architecture, the data ledger and the accuracy notes.

**Not built or run here.** Neither sdcc nor tigcc is installed in this
environment, so **no `.8xp`, `.89z` or `.9xz` binary has ever been assembled,
linked, or executed** — not on hardware and not in an emulator. What exists and
is tested is the C those compilers consume, the platform glue, the container
writer, and a differential test proving the browser build and the gcc build
agree byte for byte. `build_device.py` reports the missing toolchain and stops
rather than emitting anything.

## FOUR CORNERS on TI calculators (`four-corners-calc/`)

`four-corners.xdc` gets the same treatment: one integer-only C89 core, the
same three targets (TI-83/83+/84+ Z80, TI-89 and TI-92 68k), six screens (boot,
map, section, layers, dossier, device), and **6105 bytes** of data — 24.8 % of
a TI-83's practical program budget — carrying 74 features (2 surveyed state
lines + the San Juan River, 24 dossier sites, 47 register rows), 19 corridor
vertices and the 31-point curated IDW relief, all quantised to 1/2000° from
`-110.600, 35.800`.

Open `four-corners-calc.html` for the bench: it runs the port's own core
transpiled to `js/four-corners-core.js`, so the preview *is* the port. The
terrain is the app's own `elevAt()` from `js/four-corners-geo.js` re-derived
in fixed point — mean error 2 m, worst 13 m against 221 captured samples —
and evidence tier survives as line style (official solid, community dashed,
context dotted). The variable names differ from SITEK and SOCAL
(`FOURCRNR`/`fourcrnr`) so all three ports can live on one calculator.

```sh
make -C four-corners-calc test      # 47 core checks, C/JS differential test, containers
make -C four-corners-calc preview   # PBM frames for all three devices
```

The port reuses `calc/core/{tables,util,fb}.c` and the `calc/tools/*.py`
unforked, exactly like `socal-calc/` — see
[`four-corners-calc/README.md`](four-corners-calc/README.md) and
[docs/four-corners.md](docs/four-corners.md) for the full architecture, the
data ledger and the accuracy notes. The same not-built-or-run caveat applies:
no calculator binary has ever been assembled here; what is verified is the C,
the glue, the container writer, and the C/JS byte-identical differential test.
