# App restoration backlog — topology and the remaining requested tools

## Delivered batch, not “all archive apps approved”

The current follow-up adds **six** reviewed browser/Android-library entries and six independently packaged XDCs. Original imported documents remain unchanged. The public catalog grows **102 → 108**, the network catalog **105 → 111**, and the private Android allowlist remains exactly **Helios Observatory + Prime Viewer**. No microphone, network-origin, exact-recipient, private-upload or complete-device gate is relaxed.

| Entry | Runnable maintained scope | Deliberately not claimed |
| --- | --- | --- |
| Network Topology | Bounded JSON/Nmap import, selectable SVG graph, reported port details, host filter, real sanitized JSON/SVG downloads | LAN discovery, DHCP/gateway enumeration, measured physical links, current reachability |
| NetScope | Exact BigInt IPv4/IPv6 CIDR math, /0, /31, /32, /128, peer/gateway membership; same evidence-import core | Raw-socket Nmap/traceroute, port states inferred from failed browser requests, captive-portal bypass success |
| Cybervault | Restored desktop/BBS, session notes and explicit plaintext-note export, spreadsheet/art/games/screensavers; links to maintained local tools | Real authentication/biometric/YubiKey protection, zero-knowledge security, fabricated balances/prices, canned AI as a provider, simulated catalog/network results |
| Zen Wallet | Standard checksum/mnemonic and heuristic-haiku research; bounded cancellation; memory-only records; authenticated encrypted-file export/import | A wallet for funds, measured remaining entropy, derived addresses/balances or hardware-wallet certification |
| BIP-39 Haiku | The same maintained research engine, replacing the older HAIKU_WALLETv3 runtime rather than blindly republishing it | Unreviewed legacy batch/derivation or storage compatibility |
| Haikuie | Runnable maintained replacement for the original flattened/comment-broken script; canonical bundled wordlist and fail-closed file import | Cookie-vault safety, verified grammar, guaranteed 5–7–5 pronunciation or wallet security |

The mnemonic tools are **research only, not for funds**. Haiku filtering conditions the mnemonic distribution and the remaining entropy has not been measured. New encrypted files use the existing `haiku-vault-v1` exchange envelope (PBKDF2-SHA256 / 120,000 and AES-256-GCM), for interoperability, **not** a new/modern KDF claim. Import supports only the two fixed documented Zen/Haikuie legacy envelopes and fully validates every mnemonic before replacing a session. Existing cookies are never read or changed. Other HAIKU_WALLET envelope variants remain separate importer work.

The desktop no longer requests a credential for a fake login, generates financial/network “results,” claims that a screensaver encrypts data, or persists notes automatically. Runtime-HTML exports that could include working notes are disabled in both GUI and BBS. An explicit note export is plaintext and labelled accordingly. Standalone XDCs contain each tool’s own dependencies, not the other library apps; companion navigation is disabled when a Webxdc host is detected.

## Reproducible integration

- Source, shared maintained engines and original receipts: `apps/network-topology/`, `apps/poetic-wallet/`, and `scripts/build-backlog-apps.mjs`.
- Generated files: `public/apps/{network-topology,netscope,cybervault,zen-wallet,bip39-haiku,haikuie}/` and matching root `.xdc` files. Each archive contains README, manifest, provenance and its required local assets.
- `config/public-app-inventory.json` is now an **exact public identity allowlist**, not just a count constant. Missing, duplicate or same-count substituted apps fail packaging. The browser, public APK and network APK continue to use the same reviewed inventory.
- `npm run build:backlog-apps`, `npm run check:backlog-apps`, `npm run test:backlog-apps`.
- `npm run serve:apps` serves only the public library on `0.0.0.0:4230`, accepts preview hosts and denies private/dot paths, symlink escapes, writes and directory listings. It is not a scanning proxy or backend.
- A dedicated read-only workflow and the existing Android workflow require source/output checks and actual Chromium tests. Only screenshots/logs from synthetic public fixtures are retained; complete mixed/private inventories and downloaded vault files are not CI artifacts.

## Validation boundaries

Local validation records live in `.cache/app-backlog/`. Core tests cover independent BIP-39 cross-checks, independent Node AES-GCM decoding, malformed/tampered/oversized/wrong-password inputs, fixed legacy-envelope import, subnet edge cases, XML entity rejection, exact identities, source preservation, timezone-independent builds and private preview boundaries. Real Chromium tests exercise imports, actual completed downloads, cancellation, note editing/export, screensaver pixels, mobile layouts and all six archives after extraction.

Latest local results for this batch:

- **205/205 selected Node regression cases passed**, including all **21** new-app contracts; zero failures/skips. This is the listed app/delivery regression selection, not every repository test.
- **11/11 restored-app Chromium cases passed**: actual JSON/SVG/encrypted-vault downloads, authenticated re-import for all three mnemonic entries, cancellation, mobile layouts, Cybervault note editing/plaintext export, real screensaver pixels and six extracted archives. The separate existing sound suite passed **4/4**, including actual user-started Web Audio and completed export/re-open checks.
- Fresh deterministic build: **6 apps / 48 files / 1,760,744 bytes**, including root archives. Imported-source hashes, archive contents and timezone checks pass.
- Real Android asset staging: **108 public / 111 network / 2 private**, with all **42** restored runtime files compared byte-for-byte in **each** public/network profile. The private roots remain exact. Staged uncompressed bytes: 187,496,834 public; 189,082,170 network; 1,826,129 private. These are **not APK download sizes**.
- The public-root live preview, 108-app search/navigation and no-external-request topology boot pass. YAML, shell/Python heredoc and Java **syntax** checks pass; Java parsing is not Android compilation.
- Android instrumentation now contains the six-app math/native-save/selected-file-re-import case in both public and network profiles. The complete-device gate is strengthened from **19 → 21** actual cases, zero skips/failures, all five exits zero; old results cannot satisfy it. **No Android SDK is configured here, so the new test APK has not been compiled or executed locally. Use this follow-up’s current-head CI checks and Android summary for remote execution status.** The [GitHub/OpenSDK and Temurin follow-up](android-sdk-toolchain-followup.md) records the actual successful Java compilation probe and the separate SDK/Gradle boundary.

These tests do **not** certify a new compiled APK, Android/Webxdc host behavior, a physical device, cryptographic custody or real network/provider access. The new APK inventories require their normal CI build/device gates on this follow-up head. An earlier PR’s green Android run does not certify these later app additions. A browser download request is not proof of the owner’s saved backup; select on-device storage and verify your independent file.

## “The rest of the apps”: complete source accounting, not silent publication

At the start of this batch the tracked-source audit accounted for **189** HTML/imported entry artifacts (including extensionless documents), separately from the 102-app public library. This slice includes duplicates and historical variants, so source counts are **not unique-app counts**. After the six explicit restorations, its remaining **173** source artifacts are triaged as:

| Original-source disposition | Count | Next acceptance gate |
| --- | ---: | --- |
| General review required | 50 | Completeness, provenance, privacy/content review and an actual useful runtime test |
| Remote dependency review | 45 | Pin/localize legitimate dependencies; remove telemetry; prove real offline behavior |
| Wallet/security review | 27 | Canonical primitives/vectors, safe state/error behavior, truthful capabilities and explicit secret/export policy |
| Personal/private review | 22 | Preserve privately; never auto-publish; exact verified recipient for any private backup |
| Unbuilt placeholder | 29 | Find or reconstruct the real missing payload; do not count a shell as an app |

The two newly authored shared source templates bring the combined versioned slice to **191** artifacts. They are additional maintained-source records, not additional imported-app completions. The complete mixed/private inventory remains ignored/local. Run:

```sh
npm run audit:app-sources -- --out .cache/app-backlog/source-inventory-current.json
```

Filename classifications are triage, **not** content/security certification. Other wallet/ENS/Banano variants, GCWizard, the cipher-suite variants, CTF Problem Database, imported portals, scraping tools and network/relay clients remain in the queue. They are neither deleted nor approved merely by adding an INTERNET permission. The next practical tranche is GCWizard + latest complete cipher suite + CTF payload repair, followed by the remaining dependency-bound utility/portal builds and a separately scoped review of wallet variants. Do not republish personal datasets to make the inventory number look complete.

## Broader backlog preserved

- Keep the SoCal **Subsurface** survey layer and its authority/datum/recovery/history-cutoff distinctions. No new live marker recovery is implied by this app batch.
- Preserve all 500 Keyspace asset slots and genuine derivation/unsupported states; no wallet support is invented by adding the three research entries.
- Retain sound/export gates and actual download/audio tests. Private-recipient and Android complete-device gates remain authoritative.
- Continue WAX/book/school-record work without publishing private notes or re-asking already confirmed Sellers/settlement facts. No school records or live wallet balances were acquired here.
- Keybase has full Android application source/build scripts using Go gomobile/AAR. A standalone CLI APK and an actual full-app build remain separate work; no authenticated web secret export or Keybase APK build occurred here.
- SASIxp public-source findings do not establish district adoption, runtime access or licensing. Those and the complete Wiki workspace/JAR/privacy review remain open as previously recorded.

The original normalized 31-task register is not rewritten or re-closed by this supplemental batch. See the structured companion `app-restoration-backlog.json` for scoped completions and the pending tranche.
