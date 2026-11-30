# App restoration backlog — original tabbed suite, not branded clones

## Correction to the earlier “six restored apps” claim

The three previous **Zen Wallet / BIP-39 Haiku / Haikuie** replacements were the same interface. They are **not three faithful independent restorations**. The catalog now lists **four unique additions/restorations**: Network Topology, NetScope, Cybervault and the original **Haiku Workbench Gen2**. Three old URLs remain explicitly labeled compatibility redirects to the **one integrated Haiku Research tab**. Their historical XDC filenames contain the same **complete portable suite**, not offline-breaking redirects.

The catalog changes **108 → 106 public**, **111 → 109 network**; private Android remains exactly **Helios Observatory + Prime Viewer**. `config/public-app-inventory.json` separately declares canonical identities and compatibility aliases. Aliases are validated but are **not counted or packaged as Android app roots**. No microphone, permission, network-origin, exact-recipient, private-upload or complete-device gate is relaxed.

## What is actually restored

The exact matching uploaded source is `bip39-haiku-workbench-gen2-2026-08-23T11-46-10-756Z.html`, **1,189,366 bytes**, SHA-256 **`e410f0b57bf53c8bbde711f99d3a899eefd046a98b63eff47791d93c3e7e5b08`**. Its `(1)` copy is byte-identical. Both remain immutable.

Its twelve real tabs remain together: **Workbench, Zen Garden, Ensō Forge, Art Studio, Automaton, Cryptomonopoly, Solver Lab, Poetry, Fridge Magnets, PIM, Files, Quine**. **Arcane Seed Cards** is the fantasy-card tool nested inside Art Studio, not another standalone app. Haiku Research and Banano Lab are explicitly **added tabs**, not claimed features found in the Gen2 source. Banano's related MonKey tool belongs to the separate typed Recovery lineage.

| Canonical entry | Useful interactions / delivery | Not claimed |
| --- | --- | --- |
| Network Topology | Authorized JSON/Nmap import, selectable SVG graph, reported ports, filtering, real sanitized JSON/SVG downloads | LAN discovery, raw-socket probing, measured physical links or reachability |
| NetScope | Exact BigInt IPv4/IPv6 CIDR math, /0, /31, /32, /128 and peer/gateway membership; same bounded evidence-import core | Nmap execution, inferred port state from browser failures or captive-portal bypass |
| Cybervault | **Boots directly into a maximized live original Workbench**, not a text gate/app shelf. Related shortcuts focus that same suite/window. Interactive notes/spreadsheet, explicit plaintext note export, games/screensavers remain. | Real authentication/security lock, invented balances/prices/provider answers, arbitrary remote app import or secret-bearing runtime-HTML export |
| Haiku Workbench | Original rendering, game, poetry, Files and quine tools; integrated encrypted-file mnemonic research and real offline Banano derivation; portable XDC and nested Cybervault copy | Separate per-tab app-count inflation, custody, signing, balances, blockchain minting, measured remaining mnemonic entropy, inherited library audit or CMVP validation |

See [`apps/haiku-workbench/README.md`](../apps/haiku-workbench/README.md) for the actual tool map and formats, and [`crypto-module-review.md`](research/creative-suite/crypto-module-review.md) for package/callsite/protocol and exact NIST certificate analysis.

### Repairs beyond an entry page

- Existing strict Poetry syllable/line-builder repair is retained.
- Public-art forging is bounded to **10,000 attempts per batch**, yields between assets and uses separate public-art seeds rather than implicitly consuming the Workbench mnemonic. The original 32-bit collectible IDs are **predictable**, not wallet entropy.
- Fantasy cards export SVG/PNG/metadata/ZIP and can save the selected SVG + metadata into **Files `/vault/cards`**. The export-only PNG canvas now uses CPU backing to avoid deferred software-GPU readback; 2× cards retain **1488×2078** portrait dimensions, with visible rendering/error feedback and a 30-second bound. Fridge Magnets supports real pointer dragging, a `.txt` download and **Files `/vault/poetry`** save.
- Files uploads, browses, previews, edits small text, renames, deletes, backs up to `.hfs.json`/ZIP and imports validated images. Canonical paths, duplicate/type conflicts, existing file parents and implicit-parent capacity are checked before import writes. No all-or-nothing IndexedDB transaction or immunity to disk/quota failures is claimed. Limits: **256 entries, 1 MiB per imported file, 4 MiB merged data, 8 MiB JSON text; editor 65,536 characters**. SVG/binary downloads now use owned **Blobs**, not data URLs that Android cannot save through its existing adapter.
- Plain HTML quines reopen without a missing `webxdc.js` request. Runtime XDC generation inserts the host script through the parsed document, not a string substitution that can corrupt its own inline JavaScript. App-only clone is default; **embedding Files requires a checkbox and is plaintext**.
- External fonts/analytics and background connections are removed/denied. An empty browser Webxdc stub cannot enable PIM/delivery claims. Real host sharing requires explicit conversation consent; it sends to all participants, not to an independently verified private-backup recipient.
- The React default Gen2 canvas now uses **the same reviewed generated suite** as public/XDC/Cybervault, retaining original source separately. It no longer silently uses only the old Poetry-only patch. Older archived codebases and the separate Recovery suite are not retroactively declared security-reviewed.
- Same-origin nested downloads forward only **owned child Blobs** into the existing top-level Android save adapter. No native bridge, prompt protocol, remote fetch capability or origin privilege was added. The native picker/write/read-back/hash and navigation/cancellation checks remain authoritative.

### Research and secret boundaries

Haiku Research and Banano Lab are **memory-only, research only, not for funds**. `.haikuvault` keeps the existing PBKDF2-SHA256/120,000 + AES-256-GCM interoperability format and only two documented authenticated legacy imports. `.bananovault` uses PBKDF2-SHA256/600,000 + AES-256-GCM, fresh salt/IV and authenticated magic, with strict payload validation before replacement. Wrong-password/tampered inputs and stale async completions must not replace a session or download cleared work.

Banano legacy seed/index derivation is custom Blake2b/Ed25519-Blake2b, **not BIP-39 or ordinary SHA-512 Ed25519**. Six independently generated official-upstream derivations and two separate published address fixtures are reproducible with `node tools/check-banano-reference.mjs --fetch`. This does not establish signing, custody or official MonKey rarity/art.

The suite's **theme** may persist under the non-secret `zen-theme-id` key. Files is ordinary plaintext IndexedDB with a memory fallback; this is not an encrypted vault. Research secrets are not automatically written into it. Cybervault notes stay in a session Map; explicit note exports are **unencrypted**. Neither clearing a tab nor an HTML animation guarantees memory zeroization, erasure of downloads or account security.

## Reproducible integration and validation

- Guarded builder: `scripts/lib/haiku-workbench.mjs`, original hash checked before AST/single-signature repairs; source adapters in `apps/haiku-workbench/`.
- Outputs: `public/apps/{network-topology,netscope,cybervault,haiku-workbench}/`, plus three compatibility redirects and corresponding root archives. Cybervault includes every suite asset under `workbench/`.
- `npm run build:backlog-apps`; `npm run check:backlog-apps`; `npm run test:backlog-apps`; focused `npm run test:haiku-workbench`.
- `npm run serve:apps` is a **read-only public-root server**, bound to `0.0.0.0`, accepts preview hosts and denies private/dot paths, symlink escapes, writes and directory listings. It is not a network proxy.
- Node contracts cover independent crypto decoding/protocol vectors, malformed/tampered/oversized/authenticated-but-invalid payloads, UI clear/input/unmount races, canonical VFS paths/merge limits, immutable sources, exact identities, aliases, archive determinism/timezones and preserved private/recipient/runner gates.
- `tests/haiku-workbench-browser.mjs` uses actual Chromium for the original card/Ensō/magnet/Files/game flows, real completed downloads and re-import, mobile picker/layouts, Cybervault same-window routing, runtime quine reboot and all five suite-bearing archive filenames after extraction. `tests/backlog-apps-browser.mjs` keeps topology/NetScope/research/notes/screensaver/catalog acceptance. Missing Chromium is a failure, not a skip.
- The **browser-only save protocol double** checks nested ownership/transport and exact bytes; its synthetic response is **not a native saved-file receipt**. Native acceptance comes only from the actual Android test below.
- The existing eighth `LocalFileExportSmokeTest` case now checks the canonical suite **and nested Cybervault** research/Banano exports plus trusted foreground touchscreen file-picker imports. `WebViewTestInput.tapFramedElement` hit-tests every same-origin iframe ancestor and the visible WebView; it does not substitute JavaScript `.click()` for picker activation. The test-only provider adds one exact synthetic `.bananovault` filename, not arbitrary paths.

**Local validation receipts are recorded in `app-restoration-backlog.json`: 103 selected Node contracts (including the 16 integrated core contracts and exact native-readiness JavaScript controls), 10 integrated-suite + 9 backlog Chromium workflows, and 9 React/Poetry tests pass; TypeScript, production web build, deterministic/profile checks and 30 canonical-file byte comparisons per public/network staging profile pass.** A further 72 Armstrong–Madison/SGV/GodEye Node contracts and 22 + 8 corresponding Chromium workflows pass after correcting their exact catalog counts to 106/109. Do not substitute the old 205 Node / 11 browser / six-app results. The prior PR259 Android run is historical: **21 actual passes, 0 failures/skips, five zero exits** at `e92cc635…`. It does not certify these later suite/native-helper changes. Exact-head Android compilation/execution must be read from that head's CI receipts; this documentation and the SDK-less local sandbox do not establish it. Real Webxdc-host acceptance, physical-device use and an independent security audit remain separate gates. The required complete-device result remains **8+8+3+1+1 = 21**, zero failures/skips and five zero exits—never an old 19-case result or a skipped test.

**First integrated native attempt (historical failure, not acceptance):** PR260 head `5c306733…`, [run 46425508559](https://github.com/shdwelf/Html5/actions/runs/46425508559), built all three APK profiles and compiled both instrumentation suites; **19 passed, 2 failed, 0 skipped**, phase exits **1/1/0/0/0**. Both new integrated cases stopped at the readiness helper because the original suite legitimately adds `#tool=workbench`; their encrypted round trips were not yet reached. The helper now permits only fragment changes while comparing the **exact origin/path/query/unique navigation nonce** in native history, the WebView URL and DOM readiness. The new local contract executes that exact JavaScript and rejects wrong origins, paths, query nonces, loading documents and missing adapters. No test, trusted-touch requirement, deadline or complete-device gate was relaxed. The corrected head still needs its own complete 21-pass CI receipt. A mobile Chromium preflight of the exact extracted native-helper DOM scripts also found that re-centering a tall iframe after scrolling its input undid the target's visibility; the redundant frame scroll is removed while every ancestor hit test, visible native bound and trusted touchscreen requirement stays enforced. This preflight is not Android acceptance.

## Complete source accounting, not silent publication

The earlier audit's **189 original imported artifacts** plus two maintained templates produced a **191-artifact apps-only slice**. The auditor now explicitly includes the **two root Gen2 uploads**, producing **193 source artifacts**. The second is marked **preserved-identical-duplicate**; the three old brand originals are **preserved-legacy-alias**, not extra completions. Source counts are **not unique-app counts**. No blanket scan/publication of all root HTML or personal datasets was authorized.

The **173** pending source artifacts are unchanged:

| Disposition | Count | Gate |
| --- | ---: | --- |
| General review required | 50 | Completeness, provenance, privacy and useful runtime validation |
| Remote dependency review | 45 | Pin/localize dependencies, remove telemetry and prove offline behavior |
| Wallet/security review | 27 | Canonical primitives/vectors, bounded state/errors, authenticated imports and explicit secret policy |
| Personal/private review | 22 | Preserve privately; no automatic publication/backup; exact verified recipient |
| Unbuilt placeholder | 29 | Recover a real authorized payload, not another entry shell |

The full mixed/private inventory remains ignored/local:

```sh
npm run audit:app-sources -- --out .cache/app-backlog/source-inventory-current.json
```

## Remaining work deliberately not hidden

- **CMVP installation sections are now read, not executed or deployment-verified.** Direct NIST certificates establish Virtru 4440 is Historical, OpenSSL 4985 covers Provider **3.1.2** on specified desktop OEs, and BoringCrypto 5244 covers **20240805 / bcm.o** on specified Android 15 Pixel/Linux OEs. Full 89-/38-page policies were obtained through a pinned, hash-recorded GitHub archive to overcome direct extraction's page-30 limit. The report explicitly distinguishes those copies from live NIST status and does **not** assert fresh full-binary equality. §11 review records per-machine `fipsinstall -pedantic`/configuration restrictions, exact BoringCrypto source digest/tool versions/identity checks, key-separation duties, and a visible missing CMake-generation step in the BoringCrypto recipe. Primary-artifact comparison, vendor resolution of recipe gaps, an exact build/OE, service indicators, entropy/IV/zeroization and installation tests remain prerequisites—not implied by this research.
- The separate typed **Recovery suite** still uses discontinued CryptoJS/default-key/cookie persistence and the old Banano SDK/unbounded MonKey path. Installing noble/scure or implementing the new integrated tab does **not** migrate those callsites. Their authenticated/legacy-migration and UI work remains open, explicitly enumerated in the research document.
- GCWizard, the latest complete cipher-suite edition, CTF payload repair and other dependency-bound utilities remain secondary backlog. No additional shell is counted as a restored app.

## Broader backlog preserved

Keep the user-prioritized **SoCal Subsurface** survey layer and native datum/authority/recovery/cutoff distinctions; all **500** Keyspace asset states; actual sound/export tests; private-recipient, reduced permissions and private-upload gates. Continue WAX/book/school/Keybase/SASIxp work without publishing private notes or re-asking already confirmed Sellers/settlement facts. Keybase **does have full Android application source/build scripts using Go gomobile/AAR**; a standalone CLI APK and full-app build are separate work. No authenticated secret-key export or security reset is implied. Complete Wiki/JAR/privacy review and the original normalized 31-task register remain open as scoped.
