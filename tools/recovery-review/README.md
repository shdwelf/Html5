# Typed Recovery: explicit files, memory-only secrets, read-only legacy migration

**Implemented for local review; not a wallet/security/native release.** This is
third in the confirmed **GCWizard → complete supplied cipher suite → typed
Recovery** order. It changes the real maintained TypeScript lineage, not the
archived Gen2 default, a new wallet alias or the public catalog.

## Open the right codebase

```sh
node tools/recovery-review/build-local.mjs
PORT=4266 node tools/recovery-review/serve-local.mjs
```

Open `/bip39-haiku-workbench.html#codebase=suite`, then **Haiku Wallet**. The
review server redirects `/` to that route, binds `0.0.0.0`, accepts preview
hosts and serves only its five allowlisted files, never the repository/private
cache. Both builder and server refuse symlink/hardlink output files and linked
parent directories. The builder uses **the canonical Vite config, `src/main.tsx`, React and
CSS pipeline**. It does not replace the tool with a test shell, copy the entire
public directory or regenerate public/XDC/Android packages. Output and its
SHA-256/byte manifest are ignored under `.cache/recovery-review/app/`.

The codebase switcher is at the bottom right **only for the typed suite**. Its
old top-right position intercepted real pointer clicks on Pipe Inbox; a real
Chromium hit-test and delivery flow now protect the fix. Archived documents and
their original digests remain unchanged.

## Actual migration

| Live path | Result |
| --- | --- |
| `src/lib/wallet.ts` | Removed CryptoJS encryption/decryption, implicit/default-key saves/loads, cookie helpers and legacy TXT writers. Record IDs use mandatory secure random bytes. Derivation/mining APIs remain available. |
| `src/lib/recoveryVault.ts` | Strict whole-collection validation, old-array/new-envelope dispatch, bounded authenticated import, atomic merge and separately labelled plaintext output. |
| `src/lib/vaultfile.ts` | Retains the existing v1/v2 wire formats and local LZMA2 implementation. Explicit passwords, canonical Base64, fatal UTF-8, size checks and best-effort temporary-buffer clearing; no default fallback. |
| `src/lib/legacyVault.ts` | **Read only** OpenSSL/CryptoJS AES-CBC compatibility, behind explicit consent and a single deliberately selected historical key mode. Selected-only old localStorage/cookie reads; no writes, fallback reads, overwrites or deletions. |
| `src/components/HaikuWallet.tsx` | In-memory records/passwords, independent export password + confirmation, authenticated TXT/v1/v2 exchange, separate legacy migration, explicit plaintext consent, bounded cooperative forge and cross-source generation/mounted guards. |
| `src/pipe/PipeProvider.tsx` | Inbox **and pending delivery queue** are memory-only. No restoration or persistence. Same-session late delivery and StrictMode exactly-once behavior remain; Clear empties both. |
| `src/lib/vaultDecryptor.ts` / `fileDownload.ts` | Native-WebCrypto v1-only offline runtime and caller-owned download helper. Hash-CSP, no network/storage/default password, generation guards and real delayed-revoke file downloads. |
| `src/App.tsx` | Public Ensō art metadata is no longer advertised as a vault key. |

### Passwords, state and bounds

- New UI exports require a matching independent **12–1024-character** password,
  not the current public Ensō ID or the known historical default. Import requires
  the original explicitly entered password. Password bytes are not trimmed or
  normalized during derivation. The lower-level format APIs require a nonblank
  password of at most 1024 characters for old-file interoperability; they do
  **not** impose the UI's 12-character rule on old imports.
- Schema: `{schema:"typed-recovery-vault/1",items:[...]}`. Complete historical
  arrays are accepted too. At most **128 records / 2 MiB input file**. Exact
  fields are `id,mnemonic,lines,counts,address,path,ensoId,grammarScore,createdAt`.
  Validate shape/metadata, normalized English BIP-39 checksum, unique IDs/phrases,
  complete three-line text and bounded BIP-44 Bitcoin path, then independently
  re-derive every address. One invalid record refuses the **whole** collection;
  it is not silently filtered. Syllable counts are historical heuristic
  annotations, not certified pronunciations.
- Clear, Stop, changed inputs, changed art ID, a newer import/new work and
  unmount invalidate pending results. Tests exercise both deferred UI boundaries
  and **real browser file reads, actual pending local 7z loading/encryption and
  native PBKDF2**. Stale work cannot repopulate records or initiate a download.
  Synchronous JS/codec work is cooperative, not preemptible or instantly erased.
- Forge: 1–20 requested records, 128-record collection cap, at most 60,000
  attempts per record in chunks of at most 64 and a five-second **cooperative**
  batch budget. Cancellation and throwing/unavailable CSPRNGs fail closed. The
  small-chunk timing bound is not a real-time/device-performance guarantee.
- Records/passwords disappear when this tool unmounts. Explicit pipe copies
  remain only while the surrounding typed suite stays mounted, until Clear or
  reload. No automatic secret cookie, local/sessionStorage or IndexedDB writes.
  Existing shell collapse/layout booleans remain ordinary preferences. Book/VFS
  and PIM explicitly authored data are separate features, not secret backups.
- Clearing cannot recall downloaded files/clipboard copies/old persisted data
  or guarantee JavaScript/WASM/GC memory zeroization. Do not enter funded or
  owner recovery phrases. Poetic filtering reduces unpredictability; address
  derivation is not signing, custody, a minted asset or a balance check.

### Preserve old backups, then migrate deliberately

Old data may remain at **`haiku_vault_v1`**, **`bhw.pipes.v1`** and
**`bhw.pipeQueue.v1`**. This code never automatically reads, overwrites or deletes
those backups. The separate migration section can read **one selected** old
vault localStorage or cookie backup after consent, or a supplied raw/old-header
TXT file. It does not enumerate, restore or delete old pipe stores. Cookies
truncated by the old 3800-character writer cannot be repaired by guessing.

The old format is salted `Salted__` OpenSSL-compatible AES-256-CBC/PKCS#7 with
EVP_BytesToKey-MD5, **without authentication**. Choose exactly one mode:
original password/old art ID, explicitly known `default-vault-key`, or
explicitly empty old passphrase. There are no silent fallback trials. A valid
padding/UTF-8/JSON/schema/address result **cannot authenticate CBC data**.
Review the synthetic/test collection, then separately enter/confirm a new
independent password and export a GCM file. Keep original backups privately and
verify the actual saved new file before making any separate cleanup decision.

Direct `crypto-js` 4.2.0 and its type package were removed from package.json and
the root lock graph. **CryptoJS 3.1.9-1 still exists transitively through the
old `bananocurrency-web` SDK used by the separate typed MonKey tool.** That
SDK/MonKey/ENS/other-wallet work remains independently gated; this is not a
claim that all legacy crypto in every archived codebase has been migrated.

## Preserved exchange formats

- v1: `haiku-vault-v1.` + padded canonical Base64 of
  `0x01 | salt(16) | IV(12) | AES-GCM ciphertext + tag(16)`.
- v2: `haiku-vault-v2.` + padded canonical Base64 of
  `salt(16) | IV(12) | AES-GCM ciphertext + tag(16)`; the authenticated plaintext
  is `HV2\0 | codec(1) | original JSON bytes(uint32 BE) | payload`.
  Codec 0 is raw JSON; codec 1 is the existing one-member standard 7z/LZMA2
  archive with optional Delta. PBKDF2-SHA256 is **120,000 iterations / 32 bytes**
  in both formats. These are compatibility settings, not a new KDF-hardening
  recommendation or CMVP/FIPS/cryptographic-module validation.
- Generic format limits remain **16 MiB JSON / 32 MiB v2 archive**. GCM
  authentication precedes codec loading/decompression; member/path/method/size
  validation precedes extraction. Typed collection bounds are stricter.
- **Standalone v1** works from `file://`, including the downloaded blank
  decryptor and typed entry. **v2 needs the separate pinned local
  `7z-wasm@1.2.0` JavaScript/WASM on a same-origin HTTP(S) host**; ordinary
  `file://` browsers may reject module loading. No CDN/network fallback exists.
  The v1-only decryptor truthfully refuses v2 and old CBC, contains no password
  or runtime DOM, and downloads plaintext JSON only after a separate click.

## Independent controls and exact local verification

`tests/fixtures/recovery-legacy.json` contains only **public synthetic BIP-39
vectors**, two independently derived mainnet test addresses, four old CBC
files and independent Node GCM controls. Never use these for funds. The four
CBC vectors came from unmodified **crypto-js npm 4.2.0**, fixed salt
`0102030405060708`, tarball SHA-256
`2d288a658b3eae000d7fadfdfdf5fe2bec3952cb19212360db8c7686c2b6ce09`.
The old package was unpacked only in ignored development cache, not retained as
an app dependency or output asset. Node/OpenSSL MD5/CBC independently reproduces
all four ciphertexts. `tests/lib-recovery-reference.mjs` additionally implements
BIP-39/BIP-32/P2PKH with Node PBKDF2/HMAC/secp256k1 ECDH/hash/Base58 rather than
calling the typed wallet. The zero-entropy BIP-44 address is fixed at
`1LqBGSKuX5yYUonjxT5qGfpUsXKYYWeabA`.

| Exact command | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| `npx tsc --noEmit` | typecheck passes | — | — |
| `npx vitest run --maxWorkers=2` | 383 (40 files) | 0 | 0 |
| `node --test tests/recovery-migration-contract.test.mjs` | 4 | 0 | 0 |
| `node tests/recovery-wallet-browser.mjs` | 12 | 0 | 0 |

The **116-case focused subset**, including **43 new migration/UI cases
(21 + 22)**, is already included in 383; do not add it again. Reproduce it:

```sh
npx vitest run test/recovery-vault-migration.test.ts test/recovery-wallet-ui.test.tsx test/vaultfile.test.ts test/vaultfile-v2.test.ts test/wiki-vault-interop.test.ts test/recovery.test.ts test/new-tabs.test.tsx test/codebase-archive.test.tsx src/pipe/PipeProvider.test.tsx src/components/MnemonicInspector.test.tsx src/shell/AppShell.test.tsx --maxWorkers=2
node tools/recovery-review/build-local.mjs --check
TZ=Pacific/Honolulu node tools/recovery-review/build-local.mjs --check
TZ=Europe/Berlin node tools/recovery-review/build-local.mjs --check
```

All twelve Chromium workflows execute the **actual production bundle**. They
include real TXT/v1/v2 saves, independent Node GCM readback and separate 7z
extraction, a genuine CSPRNG-backed mine checked with independent BIP-39/address
controls, re-import, atomic rejection, selected-only consented old stores,
same-session pipe delivery, no secret persistence/network, cancellation, the
actual saved hash-CSP decryptor under `file://`, native-WebCrypto refusal/races
and 320px/DPR2 file-mode layout. Missing Chromium is a failure, never a skip.
Vitest's deferred encryption and captured-download controls are labelled UI
boundary tests, **not substituted for** those real workflows.

Initial browser runs failed; they are not acceptance. They exposed the real
switcher/inbox overlap (fixed and hit-tested), a reused-download-directory test
bug (each run is now isolated), and a race test that accidentally restarted a
completed miner while trying to Stop (now holds only the scheduling boundary).
No cryptographic operation, native gate, acceptance count or security bound
was skipped/weakened. A later full-Vitest run concurrently competing with three
Vite builds, wiki/package tests and several Chromium suites recorded
**382 passed / 1 failed / 0 skipped**: the unchanged Ed25519 coin-bridge case hit
its existing five-second timeout. That failed log remains ignored at
`.cache/ordered-utilities/recovery-vitest-contended-failure.log`. With no source,
timeout, assertion or skip changes, the exact full command reran on its own:
**40 files / 383 passed / 0 failed / 0 skipped** in 50.33 seconds. CI runs the
full suite before browser/freshness work rather than contending these jobs.
Rollup emits an existing scure/base comment-annotation warning; the full Vitest run reports jsdom's unimplemented unrelated
`scrollTo`. Both runs still exit zero, not device/runtime proof for that API.

`.github/workflows/typed-recovery-review.yml` enforces full Vitest/typecheck,
contracts, Chromium and three timezone freshness checks. Only text logs can be
uploaded: not downloaded vaults/plaintext/decryptors, the app bundle, private
inventories or credentials. Local logs are ignored at
`.cache/ordered-utilities/recovery-*`; browser outputs are ignored at
`.cache/recovery-review/browser/run-*/`. A workflow definition/local result is
not a remote run; verify the exact code head/run before merge acceptance.

### Delivered-corpus regression and bounded fix

The existing PuTTY review workflow additionally executes the complete public
XDC privacy contracts. On the first published migration head it failed:
SITE-K's already-delivered archive still contained the now-denied operational
`docs/research/creative-suite/crypto-module-review.md`. The same command locally
reproduced **46 passed / 1 failed / 0 skipped**. This was a real package-policy
failure, not ignored or relabelled as unrelated success. The file was removed
from `sitek.xdc` with `zip -d`; **all 1,377 other member names and uncompressed
bytes were compared exactly and preserved**. No app/runtime/source tree was
regenerated or substituted. ADL already contained no denied members. Future
canonical builds use the same exclusion policy.

`node --test tests/putty-android.test.mjs tests/wikiinajar.test.mjs tests/webxdc-packages.test.mjs`
then passed **47 / 0 / 0**. This is additional overlapping package/contract
evidence, not a new Recovery/public/security/native release. The separate local
Java-core attempt could not start because `javac` is absent (exit 127), so no
local Java/Android-core pass is claimed; the unchanged real Java/APK/signature
requirements stay in the exact-head remote workflow.

Independent security/rights decisions, any new public/native runtime packaging
and physical Android/messenger-host acceptance remain open. No new Recovery APK or
public catalog identity is shipped. The existing **21 actual native cases,
zero failures/skips, five zero exits and three independent smoke gates** remain
unchanged requirements, not historical receipts to reuse for new code. The
next executable queue item is bounded dependency utilities, then separately
reviewed wallet/ENS/Banano variants.

## Current-head Android input-delivery follow-up

The first exact-head launcher run, **47343131445** at
`7d15727e5adad62156b75fd5c7e7f12bbdf72213`, failed **19 passed / 2 failed /
0 skipped**: public/network local-file cases were 8/8 each; native OpenPGP
Recovery was 1/3; microphone and DOS were 1/1 each. Four phase exits were zero;
Recovery and the independent WebView smoke gate failed. This is not the typed
Recovery browser code, but is still a real required current-head failure, not
replaced by the older 21-case receipt. Native injection returned after a
hit-tested point, yet the owner checkbox and a busy Clear had no observed
trusted DOM-click activation. Those facts do not establish an OS/renderer
root cause or justify rerunning until green.

The test-only follow-up requires **three stable Blink animation frames** of
actual target/visual-viewport geometry before the existing Android compositor
acknowledgement, then refuses a changed point before injecting a single real
native tap. Checkbox targets use their explicitly associated HTML label; the
browser must perform its real consent default action. Busy Stop/Clear now also
requires exactly one trusted activation. No JS click, checked-state assignment,
input retry, global-idle wait, origin/picker/foreground/focus bypass, timeout
extension, fake worker, skipped case or production app change is introduced.
Only six allowlisted trusted pointer target/coordinate observations are added
to bounded diagnostics, never input/text/key/candidate values. Both the
recovery fixture and geometry probe must be exact test-APK-only assets.

Local acceptance: **55 / 0 / 0** focused Node contracts (including the
**10-case** Android Recovery subset), **4 / 0 / 0** actual Chromium fixture
flows, and the existing workflow's **36** shell blocks parsed. The fourth
Chromium flow executes the exact shared renderer probe at mobile dimensions,
requires real trusted label activation, refuses moving/disabled targets and
leaves consent untouched until an actual touch. This is **not** Java compilation
or native acceptance. All five native phases and all three smoke gates still
must rerun on the new exact code head before merging; the failed run remains
part of the evidence.

The follow-up head `5f524873f8836edaf7423034d53fb9869b98d1fc` then hit a
**pre-compilation source-contract failure**, not a native result: the local
export guard still expected the root DOM hit-test text inside Java after it
moved into the shared renderer probe. The failure was reproduced locally
(**8 / 1 / 0**). Its assertions now follow the real delegation and additionally
require the probe's hit test, visual-viewport offsets, associated-label binding,
three enabled/hit-testable frames and absence of DOM consent/click mutation;
all framed-ancestor, foreground, picker, native-input and callback-budget guards
remain. The exact affected CI commands then pass locally: sound/export
**13 / 0 / 0** and complete app/backlog controls **115 / 0 / 0** (overlapping),
plus the **10 / 0 / 0** Recovery contracts. A fresh exact-head native run is
still required; no failed native phase was converted to success by this
source-contract adjustment.
