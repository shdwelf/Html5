# HTML5 Library (Android)

A separate Android WebView/catalog wrapper for every current
`public/apps/<directory>/index.html` entrypoint, with an additional, separately
opt-in network flavor for live aircraft/RSS apps and explicit Keybase public-key lookup. This does **not** repurpose
the Riseup × InviZible VPN scaffold and contains no VPN service or tunnel engine.

## Scope and packaging

**Field Atlas update:** the public collection now includes an original San Gabriel
Valley plants/animals screensaver with an eight-page illustrated DjVu and two
schematic maps, a local-file DjVu Reader, a conceptual Azusa Canyon / VRML97
study, and the original Vincennes Command Viewer with its 4DWM companion.

**God’s Eye View** is network-profile-only. Its full local dependency tree starts
with public feeds and imagery disconnected. Each CelesTrak, adsb.lol or USGS
feed requires per-session Connect permission; imagery has its own consent.
Providers see the IP and aircraft queries use the approximate map center. No
device GPS is requested. Satellite GP/OMM-to-SGP4 propagation is a prediction,
not live measurement. Vessels need an optional server-held AIS key and relay;
they are unavailable on the static APK origin, not simulated. The same-origin
relay requires a separately running backend, while direct feeds depend on
provider CORS. These source/staging additions do not establish a new APK or
live-feed/device test; the two-app private profile and microphone allowlist
remain unchanged.

**Torrent Atlas** is included for local metadata tools only. Its external searches are explicit outbound links, not an embedded result service. Offline profiles may block those links; no native network, picker or origin policy is relaxed. It is not added to the two-app private profile or microphone allowlist.

**[Armstrong–Madison Cipher Lab](../armstrong-madison/README.md)** preserves the supplied 18-section workbench and adds a source-checked reader and reproducible claim audit. It is not a complete verified decipherment. Working guesses are saved, loaded or shared only by explicit action; the private and microphone allowlists are unchanged.

**[Four unique restored apps](../../docs/app-restoration-backlog.md):** Network Topology, NetScope, Cybervault and the single original Gen2 Haiku Workbench. The complete suite retains art/cards, Files, magnets, Cryptomonopoly and Poetry; Haiku Research and the bounded Banano/MonKey lab are integrated tabs. Old Zen Wallet/BIP-39 Haiku/Haikuie names are compatibility aliases, not three new apps. Cybervault embeds seven complete local companions instead of “try externally” substitutions. Private remote services remain honestly gated; this does not claim wallet/security/device acceptance.

### Two independent offline installs, not chunks

| Build/profile | Inventory | Android application ID | Network permission |
|---|---:|---|---|
| `public` / offline Volume 1 | 40 tools/reference | `org.arena.html5launcher` (existing ID) | None |
| `volume2` / offline Volume 2 | 68 maps/geography | `org.arena.html5launcher.volume2` | None; no microphone/audio permissions |
| `network` | 112 (full 108 + 4 network-only) | Existing network ID, unchanged | Explicit separate profile |
| `private` | Helios + Prime only | Existing private ID, unchanged | None |

`config/html5-offline-volumes.json` partitions **exactly the canonical 108 once**, with stable hosts derived from the full inventory rather than volume position. These are independently installed APKs, never byte chunks. Their app data/storage are independent even when asset origins match. **No automatic data migration** occurs; export/import explicitly. The browser collection remains 108; network 112 and private 2 are not reduced. The existing microphone-origin allowlist is unchanged; Volume 2 has no microphone feature.

**Every compiled APK must be ≤100,000,000 bytes**, including network/private. Source/DEFLATE estimates and synthetic ZIP tests are not compiled-APK acceptance. `scripts/verify-html5-volume-apks.py` requires both compiled volumes and exact canonical source bytes/disjoint catalog identities; `scripts/test-html5-volume-coinstall.sh` adds real co-install acceptance. All-four permission/privacy/content/size gates and the original 21-case/five-zero-exit native checks remain release requirements. Current-head compilation/co-install acceptance must come from actual CI, not this README.

The network APK stores **byte-identical large top-level PNG icons once**, with an internal `launcher/icon-aliases.json` table. The native client serves each icon at its original app URL with `image/png`; there are no redirects, shared web origins, storage migration, reduced inventories or changed application IDs. Entrypoints, runtimes, notices, corresponding source and the other three APK profiles are not deduplicated. The stager checks exact byte equality before removing a physical duplicate; an independent Python verifier reconstructs every canonical icon, and additional Android instrumentation requires original-URL streams and real PNG decoding. The original native phases/deadlines are unchanged. In the reviewed source tree this removes 78 duplicate physical icons / 10,194,288 raw bytes; only a compiled-APK measurement can establish compliance with the cap.

- The current builder discovers **108** HTML entrypoints, including the supplied
  Armstrong–Madison workbench and its source-checked offline dossier. The staging
  command reports measured file counts and uncompressed bytes for the current
  tree rather than relying on a stale size estimate. It excludes data-only
  directories without an `index.html`. Gradle stages the files under this
  module's ignored `app/build/` directory.
- The catalog is generated from each app's `manifest.toml` name/description,
  then the page title and directory name as fallbacks. It includes search and
  marks entrypoints with a static remote-resource reference.
- The catalog and every app use distinct synthetic HTTPS origins under the
  reserved `.invalid` suffix (`catalog.invalid` and one unique app host per
  entrypoint). Local paths are served from packaged APK assets by
  `OfflineAssetWebViewClient`.
- The public, Volume 2 and private manifests deliberately have **no `INTERNET`
  permission**. Their unknown hosts, cleartext URLs, external links, popups,
  arbitrary URL downloads, camera access, and geolocation remain blocked. Only the separate
  `network` flavor adds `INTERNET`; it allows HTTPS requests to syntactically
  valid DNS hostnames on the usual HTTPS port and blocks literal IPs, reserved
  local suffixes, user-info URLs, and cleartext. This hostname check does not
  resolve or verify public IP addresses, publisher identity, or feed safety.
  The native app toolbar always provides Back and Catalog controls.
- ANC Studio microphone capture is opt-in, as are **Sound Sanctuary** and
  **AURA Sound Studio** microphone modes. Only these three packaged origins may
  request audio, with an exact match to the current top-level app, and only
  after Android's `RECORD_AUDIO` runtime permission. Camera, mixed resources,
  other apps and arbitrary network origins are denied. `MODIFY_AUDIO_SETTINGS`
  supports WebView audio routing. No microphone access is granted merely
  because the network flavor has `INTERNET`. These experimental audio labs are
  not certified branded DSP, reliable acoustic ANC or hearing protection.
  Start at low volume; use headphones and stop if feedback occurs. If denied,
  enable Microphone under Android Settings → Apps → HTML5 Offline Library →
  Permissions. AURA's alternate complete saved-settings snapshot is available
  from the main app's banner on the same origin. No original source was deleted.
- Local Blob exports now use Android's **system Files picker** instead of the
  formerly blanket-rejecting DownloadListener. The native write-only adapter
  accepts only matching packaged HTTPS origins, ordered 32-KiB chunks and a
  maximum 64 MiB/file. It stages only an explicitly requested export in the
  app-private cache, then writes the user-selected `content:` URI and verifies
  the bytes by SHA-256 read-back before confirming success. Cancel/failure is
  not success; partial destination files may need manual removal. Temporary
  files are removed on success/cancel/navigation/destruction and stale files
  on next startup; secure physical erasure/OS process-kill cleanup is not
  guaranteed. No broad storage permission, arbitrary file-read bridge,
  persistent URI grant, DownloadManager or JavascriptInterface is added.
  Choose an **on-device** Files destination for local-only storage: selecting a
  cloud document provider may upload your export. Arbitrary HTTPS/data URL
  downloads remain unsupported; open them in a full browser instead.
- Public certificate and audio-file imports use **ACTION_OPEN_DOCUMENT**;
  nothing is read automatically and apps still validate their input formats.
  Workbench's optional remembered PUBLIC keyring is separate from file saves:
  it revalidates on restore, includes public User IDs, and never remembers
  secret keys, revocations, text or passphrases. It is not a backup, can be lost
  on uninstall/data clearing, and remains separate for each app/site origin.
- OpenPGP Workbench's optional **Keybase** public-key lookup requires the
  separate network flavor (or an HTTPS browser) and its own explicit in-page
  disclosure/submit. Public/private offline profiles keep their network denial
  and no INTERNET permission; the Workbench UI disables lookup there without a
  connectivity probe. Discovery only previews locally validated public bytes;
  staging, independent full-fingerprint comparison and import stay separate.
  No Keybase login, proof-chain verification, secret upload or new permission
  is added. Service availability/CORS and physical-device lookup are not
  established by synthetic browser tests.
- The `network` flavor stages the same public catalog plus four extra entrypoints:
  RadarScope (`apps/ads-b-radar-scope`), News Globe (`apps/news-globe.html`),
  GodEye (`public/network-apps/godseye`) and Signal Lab
  (`public/network-apps/sdr-workbench`). Signal Lab starts with an original
  synthetic receiver scene; local I/Q replay, FFT/waterfall and capture exports
  work without an RF device. Authorized KiwiSDR input requires a separately
  configured same-origin relay: an APK does not start the Node backend. It is
  not HackRF USB/ABI emulation, a firmware VM or an RF transmitter. See the
  [SDR usage and boundaries](../../tools/sdr/README.md). It does not widen the
  microphone or private-profile allowlists. GodEye starts disconnected, uses only
  opt-in real-provider adapters (no simulated contacts), and has separate
  imagery permission. Its recommended same-origin relay requires a separately
  running backend; an APK/static asset origin does not provide Node routes.
  Direct mode remains provider-CORS dependent, and live AIS requires a
  server-held key. See [GodEye setup](../../GODSEYE.md) and the
  [source/runtime audit](../../GODSEYE-SOURCE-REVIEW.md); no Android live-feed
  verification is claimed.
  It displays a required startup warning that News Globe's OPML/RSS host set is
  dynamic and not fixed. News Globe accepts only HTTPS feed URLs with valid
  hostname syntax before sending them to its RSS service; this is not a trust,
  DNS-reputation, or public-IP check. RadarScope and News Globe retain their
  existing third-party API/CDN dependencies; News Globe uses direct OPML and
  geocoding requests plus rss2json and does not use public CORS-proxy fallbacks.
  RadarScope keeps its direct-first third-party proxy fallbacks and defaults to
  its combined ADSB.fi/Airplanes.live sources. OpenSky is omitted because its
  documented API requires OAuth credentials, which this app does not provide.
  The remaining live services have not been verified by this build; provider
  availability, CORS, proxy visibility, and terms may change. No API
  credentials are packaged.

## Restored apps and omission audit

`npm run build:sound-apps` deterministically restores the full Sanctuary and
both AURA snapshots. `npm run check:sound-apps` checks pinned source/output
hashes. Remote Google Fonts and Cloudflare analytics are removed, inline
runtime code is preserved, and the unbuilt 738-byte AURA shell is not shipped
in place of a working app. Self-HTML export is not a guaranteed runtime-session
backup; export preset JSON where available and verify the saved file.

`npm run audit:app-sources` accounts for **189** tracked imported HTML sources,
including extensionless imports and canonical directory entrypoints. It reports
all unbuilt, dependency/security/privacy-review and other pending sources instead
of silently treating the mixed `apps/` archive as public-ready. Run with
`-- --out .cache/app-source-inventory.json` for the complete local inventory
(paths, sizes, SHA-256, disposition and reason). The complete mixed/private
inventory is ignored and is never put in a public APK/manual. Unreviewed sources
are preserved, not deleted or falsely marked functional. Private research backup
requires the exact supplied recipient certificate; a fingerprint alone cannot
encrypt anything. No public sharing or unverified Drive delivery is implied.

## Build and test the APK profiles

Requirements: a JDK 17 distribution (Temurin, Zulu, or another OpenJDK 17 build),
Android SDK platform/build-tools 34, and Node 22. A JRE alone is insufficient
because Gradle and Android build tasks need the JDK compiler. The checked-in
Gradle wrapper pins Gradle 8.7 and verifies the distribution SHA-256, so a
separate system Gradle installation is not required.

Install a JDK 17 and Android SDK with **platform 34** and **build-tools 34.0.0**;
then set `JAVA_HOME` and `ANDROID_HOME` (or `ANDROID_SDK_ROOT`) to those
installations. On Linux/macOS, accept Android SDK licenses and install packages
with `sdkmanager "platforms;android-34" "build-tools;34.0.0"`. From the
repository root:

```sh
node scripts/build-html5-offline-launcher-assets.mjs --check --profile public
node scripts/build-html5-offline-launcher-assets.mjs --check --profile private
node scripts/build-html5-offline-launcher-assets.mjs --check --profile network
cd apps/html5-offline-launcher
./gradlew --no-daemon :app:assemblePublicDebug :app:assemblePrivateDebug :app:assembleNetworkDebug
# With an API 34 Android emulator running:
./gradlew --no-daemon :app:connectedPublicDebugAndroidTest
```

On Windows, use `gradlew.bat` instead of `./gradlew`. The first wrapper run
fetches the pinned Gradle 8.7 distribution and validates its SHA-256 before use.

The **public** profile packages all 108 approved local HTML entrypoints. The
**private Android** profile is a separate, reduced build with a fixed two-app
allowlist (Helios Observatory and Prime Viewer), a distinct application ID, and
no audio permissions. This Android allowlist is separate from the four-app
private browser bundle. Both profiles omit network permission.

The **network Android** profile keeps the same 108 public apps and adds
RadarScope, News Globe, God’s Eye View and Signal Lab (112 catalog entries total), with a distinct
application ID and the only `INTERNET` permission. Build/install this APK only
when the user wants live network access; its network warning must be accepted
at startup. Public and private flavor behavior remains offline. All APKs are
debug-signed for sideloading/review; none is a Play Store release build.

**Do not uninstall an existing copy to work around a signing mismatch before
exporting and verifying your research.** Uninstall erases its WebView storage.
CI debug signing keys are not a promised stable update identity; production
in-place updates require an owner-controlled stable Android signing key.
Version 1.1.0 increments the version code but does not bypass Android's
same-signing-certificate requirement or migrate data across the three distinct
application IDs. Device remembering is not a substitute for an exported backup.

APK outputs:

```text
Public:  app/build/outputs/apk/public/debug/app-public-debug.apk
Private: app/build/outputs/apk/private/debug/app-private-debug.apk
Network: app/build/outputs/apk/network/debug/app-network-debug.apk
```

The Android instrumentation suite exercises matching-origin microphone policy,
requests a real `getUserMedia` audio track, saves/imports synthetic files through
real WebView callbacks and a test document provider, runs protected-key
recovery through actual local module workers, and boots the packaged Headline
Harry DOS program in Android WebView. CI runs these tests on an API 34
emulator with a silent, local PulseAudio source; this verifies permission and
track startup, not acoustic capture quality. Device testing has a separate
20-minute step bound; build artifacts are exported **before** it starts. An APK
build/inventory check is not a WebView or live-provider test result.

On failure, bounded synthetic diagnostics include suite-level `system-err` /
`system-out`, native process/runner failures and the last real-touchscreen
activation phases. An empty JUnit `<failure/>` or a partial testcase count is
not a passing phase and does not establish an emulator-only root cause. These
diagnostics do not change the tests, permission/save policies or time limits.
CI additionally requires complete results: eight public file/save cases, eight
network file/save cases, three protected-key recovery cases, one audio-policy
case and one game-boot case. All **21** must pass with zero skips and all five
phase exits zero; missing/partial runner output cannot yield a green device gate. The CI guest is limited to 2 GiB and
connected-test Gradle invocations to a 1-GiB heap / one worker; normal APK build
settings are unchanged. On failure the runner captures bounded host memory,
cgroup counters, process **names** (not arguments), device state and matching
kernel OOM/crash lines **before** emulator teardown. A disappearing emulator is
not itself proof of a host OOM or an app assertion failure. No test is retried,
removed, accepted as skipped or given a longer deadline by these controls.

The CI emulator explicitly uses **`-gpu swangle`**, ANGLE with software drivers.
[Android's graphics documentation](https://developer.android.com/studio/run/emulator-acceleration#command-gpu)
lists `swiftshader_indirect` and `swangle_indirect` as deprecated since 36.4.9;
`swangle` is the supported spelling used here. In PR239 the old renderer lost
the entire emulator during DOSBox startup after real touchscreen injection
returned, while the other 13 cases passed. Resource reduction alone did not fix
it; the captured host snapshot had ample available memory and no matching OOM
kernel evidence. A related external renderer-crash report [1](https://github.com/expo/eas-cli/issues/4928)
is a discovery clue, not proof of our exact native crash or universal hardware
compatibility. The renderer change passed the original 14-case, zero-skip gate
in PR239. The subsequent 19-case gate added password-message binary-file selection/decryption/save. The current **21-case** gate retains those 19 and adds one complete restoration case per public/network profile: exact IPv6 math, native topology JSON/SVG saves, and authenticated research/Banano save + real-touch file re-import in **both the canonical original tabbed suite and its nested Cybervault copy**. The three former wallet brands are compatibility aliases, not three distinct app origins. Cybervault boots into the live suite; unavailable finance remains honestly gated. Acceptance requires a green **current-head** 21-case CI result for this follow-up, not a historical run or the mere presence of a test definition. No preceding test, deadline or graphics-success assertion is removed or weakened.

The three additional recovery cases exercise protected v4 legacy-25519 and
v6 Ed25519/X25519 exact two-candidate checks, full-fingerprint refusal, explicit
reveal, public/unprotected/Argon2 refusal before attempts, bounded no-match,
and real Stop/recovery Clear/global Clear during expensive S2K work. Preview,
acknowledgement, Start, reveal, Stop and Clear use the foreground/focus-gated
real-touchscreen helper; synthetic input fields are populated by the harness.
A test-APK-only script generates fresh synthetic keys in memory and delegates to native
module workers, recording only URL/type/operation/count/termination metadata.
The identical fixture also runs in mandatory Chromium as an independent test
of the harness; Chromium is not Android proof. No owner inputs, private fixture,
secret diagnostics, persistence, download or production test hook is added.
This API-34 public-APK test is not physical-device, network-flavor recovery,
OpenKeychain, PGPony, Kleopatra or guaranteed-memory-erasure acceptance. See
[the recovery acceptance record](../../docs/openpgp-android-recovery-2026-11-17.md).

Normal CI uploads the public and opt-in network APKs as separate 30-day
artifacts: `html5-offline-launcher-public-debug-apk` and
`html5-offline-launcher-network-debug-apk`. Each includes its APK and SHA-256
sidecar. Every app-profile assemble task (public/network/private, debug/release)
fails if an output APK is empty or exceeds the **100,000,000-byte per-APK limit**
(100 decimal MB, inclusive). CI additionally verifies all three debug APKs and
their exact SHA-256 sidecars **before any encryption, artifact or cloud upload**.
This gate is unconditional: recipient dispatches and the private profile cannot
skip it. Missing APKs/sidecars or stale checksums also stop export. Do not raise
the cap or drop an app silently to make a build pass. Instrumentation/test APKs
are not separately installable app volumes.

This is a project source-APK budget, **not** a GitHub or Dropbox service limit.
Encryption and service-generated artifact archives can add overhead; a transport
that also caps encrypted files needs separate headroom/chunking. Separate
artifacts avoid combining both source profiles in one 120 MB handoff. The network package retains all 108 approved public apps
plus RadarScope, News Globe, God’s Eye View and Signal Lab (112 catalog entries total). The private APK is never published as plaintext.
A recipient dispatch disables **all plaintext APK uploads** and encrypts each of
the three profiles separately. To back up **all three profiles**, manually
dispatch `.github/workflows/html5-offline-launcher-build.yml` with both:

- `recipient_public_key`: exactly one armored OpenPGP **public** certificate;
- `recipient_fingerprint`: its independently checked, full 40-hex v4 or 64-hex v6
  primary fingerprint, not a short ID or the encryption subkey fingerprint;
- `recipient_profile`: `classic-v4` (default) or explicit `modern-v6` matching
  that certificate. The v6 path accepts Ed25519/X25519 and requires a modern
  decryption client. If the full original has unsupported public subkeys, first
  create the checked reduced PUBLIC export in Workbench; keep the original.

The first step now emits an **`Android-recipient-inputs`** error explaining the
specific missing/mismatched field, rather than an unexplained shell exit 1.
For an ordinary build, leave **both recipient fields empty** and Drive upload
off. For a 64-hex v6 fingerprint, explicitly select **`modern-v6`**; the default
remains `classic-v4`. Do not shorten, pad or alter a fingerprint to make a run
pass. This early guard checks input routing/armor shape only: the encryption
script still must parse exactly one supported certificate, verify its full
identity and usable encryption subkey, and check the ciphertext before export.
Invalid recipient inputs fail closed; private plaintext is never a fallback.
No private key, passphrase or account token should be supplied to Actions/chat.

This dispatch uploads **only encrypted APKs** and UID-free checksums/receipts in
`html5-offline-launcher-encrypted-debug-apks` (seven days). The locked Node 22 /
OpenPGP.js 6.3.3 release script works without a native `gpg` install. It validates
the public certificate and usable encryption key, refuses ambiguous/secret or
expired/revoked recipients, uses correct repository-root APK paths and checks the
actual one-recipient integrity-protected envelope. RSA v4 and legacy v4
Ed25519/Curve25519 use v3 PKESK + SEIPDv1/MDC. Explicit v6 Ed25519/X25519 uses
v6 PKESK + SEIPDv2/AEAD with the full encryption-subkey fingerprint checked.
There is no v6-to-v4 downgrade and no implicit subkey removal. No private key/passphrase is needed
for encryption, and no key is embedded in an APK or committed to the repository.

Download the `.gpg`, `.gpg.sha256` and `.gpg.json` files. Check the ciphertext,
then decrypt **locally with a client supporting the chosen certificate and
packet versions**, substituting the selected profile (older GnuPG may not read
v6/AEAD):

```sh
sha256sum --check app-network-debug.apk.gpg.sha256
gpg --output app-network-debug.apk --decrypt app-network-debug.apk.gpg
```

These are unsigned recipient-encrypted debug builds, not publisher-signed store
releases. A checksum is not a signature. Only the recipient can perform the
final owner-key decryption test; keep that private key and passphrase out of CI.
Drive backup copies must retain private sharing settings even for the profile
called “public”; this label describes its app inventory, not cloud sharing.

Automatic pull-request/main builds do not ask for a key. In GitHub Actions,
choose **Run workflow** for a manual recipient dispatch; new input definitions
appear in the web UI only once they are on the default branch. Every valid run
builds public, network and private; recipient inputs do not select/drop profiles.
Invalid recipient inputs stop before compilation/export with an explicit error.
Start a **new** run from the fixed revision: rerunning an old failed job retains
that old revision's workflow. A 403
“Resource not accessible by integration” is a GitHub connection/permission issue,
not a subkey parsing error: reconnect the GitHub integration in Arena rather
than supplying a private key, access token or passphrase in chat. Build success,
device-test success, artifact upload and owner decryption are separate results.

### Larger-file choices and post-merge automation

GitHub does not have a universal 50 MB upload limit. Its repository browser
accepts up to 25 MiB per file; ordinary Git warns above 50 MiB and blocks above
100 MiB. Release assets must each be under 2 GiB. See the official
[large-file guidance](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
and [release quotas](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases#storage-and-bandwidth-quotas).
Prefer Actions artifacts for temporary build review or private cloud storage for
backups, not APK blobs in Git. Public releases are not permission to redistribute
private or restricted content. Git LFS is an alternative for suitable licensed
versioned assets, with separate storage/bandwidth costs; it is not required for
an Actions artifact or release asset.

If an APK would exceed the project cap, fail the build. Options for a reviewed next
change are genuinely separate, independently installable catalog-volume apps
(with distinct application IDs), a small shell importing separately retained
local content, or Android App Bundles/Play Asset Delivery for a Play-distributed
app. None is implemented by cutting an APK into byte chunks. A transport split
must be rejoined and the original hash verified **before** installation/use;
renaming a chunk `volume-2.apk` does not make it installable. Do not redesign the
catalog or remove members without an explicit volume/content plan.

The separately built, authorized all-files DOS player is an XDC, not this
launcher's private APK. The latter still contains only Helios Observatory and
Prime Viewer. Private game bytes must stay out of Git, public releases and CI.
Cloud backups must be unshared at the item **and ancestor** levels; an otherwise
unshared Dropbox folder may still be reachable through a public ancestor link.
The Arena workspace-upload connector's per-file staging cap is separate from
the cloud provider's native limits. Ordered transport parts plus whole/part
checksums are a backup option, not an APK-size fix.

Copilot/Actions encryption needs only an approved **public** certificate and its
independently checked full fingerprint/profile. Leave repeatable instructions
and reviewed code in the repository, not a private key or a remembered chat
secret. A public certificate may be kept in a reviewed file or supplied through
repository configuration, with attention to the personal User IDs it contains.
This workflow currently uses explicit manual recipient inputs: a merge does not
automatically persist a recipient or enable encrypted post-merge dispatches.
Future push/reusable-workflow automation needs a separately reviewed trigger,
pinned recipient and fail-closed validation; do not rely on an agent's memory.
Keep owner private keys/passphrases and long-lived cloud account credentials out
of Copilot, Actions and chat. Upload authority is a separate credential: prefer
short-lived, destination-scoped capabilities in protected Actions configuration
with approval, never in code/logs or an agent-visible environment. Remove them
after use. Do not waive future-dated, expired, revoked or unbound key checks to
make automation run; resolve the certificate/clock issue first. Artifact export,
private cloud copy and owner-local decryption/restore remain separate gates.

### Coin/network coverage in this build

The network APK includes the same rebuilt Keyspace registry as the offline
catalog: 500 asset records, 347 derivation-supported / 153 explicitly unsupported,
with the existing 58 researched host-fee profiles and three reviewed USDT
network identities. These are local derivation/research capabilities, not a
promise of transfers, live balances, audited token backing, or all-chain support.
The USDC Ethereum evidence tranche remains research-only; it is not promoted to
a runtime token mapping by packaging. The network permission does not bypass
separate read-only lookup consent or turn unknown fees/taxes into zeroes.

The sandbox has no local JDK/Android SDK or full GnuPG. APK builds and native
GnuPG interop are independent mandatory CI lanes; GUI/mobile-client and live-feed
compatibility remain separate acceptance gates.

### Optional direct encrypted Drive handoff

When artifact downloads are unavailable, an operator may obtain three one-time,
file-specific Drive resumable-upload URLs in an owner-only destination. Store
only those scoped URLs, target ciphertext names and exact source revision in the
temporary Actions secret `HTML5_RELEASE_UPLOAD_SESSIONS`, and dispatch with
`upload_to_drive: true` plus the recipient certificate/fingerprint. The secret's
JSON schema is `{ "schema": 1, "sourceRevision": "<40-hex>", "profiles": {
"public": { "fileName": "<encrypted.apk.gpg>", "sessionUri": "<scoped HTTPS URL>" },
"network": { ... }, "private": { ... } } }` (replace every placeholder).

`scripts/upload-encrypted-drive-backups.py` preflights all three ciphertext
receipts, release revision, recipient, digests and HTTPS Google session origins
before sending any bytes. It uploads bounded chunks, checks session state/byte
offsets, refuses redirects and logs no session URL. A final file ID and
independent Drive metadata/checksum verification are both required. No Drive
account OAuth token or private-key credential is put in GitHub. Delete the
temporary Actions secret after the handoff, including on failure; inspect Drive
before retrying an uncertain upload. A profile called public is not permission
to add public cloud sharing. Unit tests mock transport and never use real URLs.
