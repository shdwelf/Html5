# Keybase: web secret-key export and the Android source-build correction

## Bottom line

**Keybase has documented a web route to an opted-in, cloud-hosted encrypted PGP secret key. That is not the same as downloading a user's public PGP certificate, nor is it an export of all Keybase device, paper, chat, filesystem or wallet keys.** [K01–K05]

The current authenticated website flow was **not** exercised in this review. No account login, credential/session capture, private-key retrieval, account reset, key upload, revocation or signing was performed. This is a public-documentation and pinned-source investigation, not an assertion that your account has an exportable secret key.

The companion [source register](research/keybase-review/source-register.json) distinguishes official documentation, dated issue discussions, pinned application code, source hashes and unperformed runtime checks. Its reference date is a research label, not an authenticated acquisition timestamp.

## 1. What the website evidence actually establishes

| Evidence | Supported conclusion | Limit |
| --- | --- | --- |
| Official `key/fetch` API documentation [K01] | A secret-key request requires login and the requested key must belong to the logged-in user. | Documentation, not an authenticated test of a particular account or a guarantee that a private copy was uploaded. |
| Official P3SKB format [K02] | Optional server-stored PGP secret material is wrapped in a Keybase-specific encrypted structure using TripleSec. | The encrypted container is not automatically a portable OpenPGP secret-key `.asc` file. A password/key unlock and conversion are separate steps. |
| Official lockdown documentation [K03] | Lockdown disables website access to encrypted PGP secret keys; sensitive operations require a valid Keybase device. | A missing web option is not proof that the key never existed. This review does not recommend weakening lockdown. |
| Maintainer explanation in issue 1773, October 2015 [K04] | The export option moved from a global profile option to an option beside each PGP key, supporting multiple PGP keys. | Historical UI evidence, not a verified current button label or click path. |
| Official `pgp_keys.asc` documentation [K05] | The CORS-enabled username endpoint distributes public PGP certificates and may return multiple keys. | It is **public-only**, not a secret-key backup or account-recovery endpoint. |
| Maintainer discussion in issue 4313, July 2026 [K06] | At least one legacy account could have a PGP key visible in the native app but absent from its web profile. | Account-specific bug report; not proof all web exports are broken or that the same bug affects you. Only the relevant first discussion chunk was inspected. |

### A cautious way to check your own web account

1. Type **`https://keybase.io/`** directly and use the site's own sign-in controls. Do not enter a Keybase passphrase into this repository's app or into a third-party export page.
2. Open your own profile and inspect the particular **PGP key / full fingerprint** and its per-key menu. Historical maintainers describe the private-key export action there. **The exact current logged-in menu and labels remain unverified.**
3. If an export/download action is offered, read what it exports and how it is protected. Prefer a passphrase-protected OpenPGP secret-key backup kept on your device. ASCII armor is an encoding; the presence of `PRIVATE KEY BLOCK` alone does not prove encryption at rest.
4. If it is missing, first distinguish: no PGP key, no uploaded private copy, a key held only in a local GnuPG/hardware setup, lockdown restrictions, or a website/profile issue. Do not reset the account, revoke keys, delete the server copy or disable protection merely to make an export control appear.
5. Verify the full fingerprint and that you can actually use the backup in a trusted local client before changing or removing any existing copy. Keep both the key file and its protection passphrase private. **Do not attach either to chat, an issue, Git, a public folder or a cloud-synced Downloads folder.**

A visit to `/login` was not a login-flow test: that path resolved to a public profile named `login`. No contents of that unrelated profile are retained in this report. The unauthenticated homepage and documentation do not certify the authenticated export UI.

## 2. The source-verified local fallback

For your own key on an already provisioned, trusted desktop installation, inspect the installed client's help first:

```sh
keybase pgp export --help
```

The inspected upstream source at commit **`02a1da1c8a54c916a72b47d14c5e8e21a48cd99b`** defines:

- public export by default;
- `--secret` for a PGP secret key;
- `--query` to select a matching key;
- `--outfile` to avoid sending key material to terminal output;
- passphrase protection of secret exports **by default**;
- `--unencrypted` as an explicit opt-out. **Do not add that option for an ordinary protected backup.** [K07, K08]

A local-only example, for a POSIX shell, is:

```sh
# Run manually on YOUR trusted device, not in a shared agent/CI session.
# Choose a private, non-synced directory and a new, unused output filename.
umask 077
keybase pgp export --secret --query 'YOUR_FULL_PGP_FINGERPRINT' \
  --outfile "$HOME/keybase-pgp-private.asc"
```

Respond to protection/unlock prompts only in the trusted local client. The command was **not run** in this session. An installed older client can behave differently; historical issue reports about plaintext exports must not be silently substituted for the current inspected implementation. Conversely, source inspection is not a test of your installed version or resulting file.

The source engine requires a provisioned device, requests a **PGP** secret key, optionally re-encrypts the raw key with an entered export passphrase, and then writes OpenPGP private-key armor. Its command does not export from the GnuPG keychain. If a secret half is not available to that Keybase installation, having a public key on the profile cannot reconstruct it. [K07–K09]

## 3. Different key types must stay different

- **Public PGP certificate:** available for encryption/signature verification; cannot decrypt as the private key.
- **PGP secret-key export:** portable to a compatible OpenPGP client when the actual secret material is available and correctly unlocked.
- **Keybase P3SKB or a local `.mpack` keyring:** a Keybase-specific encrypted container, not an interchangeable `.asc` backup. Renaming an extension is not conversion. [K02, K09]
- **Device and paper keys:** Keybase's device/provisioning model, not an OpenPGP export format. Official filesystem documentation explicitly distinguishes device/paper-key access from PGP keys; do not promise that a PGP export restores KBFS or chat access. [K09, K10]
- **Stellar or other wallet secrets:** separate financial credentials, not a consequence of exporting PGP. No wallet account or wallet export was inspected or accessed here.

The repository's OpenPGP Workbench Keybase lookup remains **public-only**, credential-free and explicitly consented. It rejects private/mixed key packets rather than becoming a Keybase login form or secret-key fetcher. Researching the official site's own secret-export feature does not change that privacy boundary. [L01]

## 4. Android correction: full app source is present

**The earlier implication that `keybase/client` has no Android source/build path is withdrawn.** The repository contains the full Android application, JavaScript/React Native integration and Go binding build. This is distinct from a standalone terminal/CLI-only APK.

At the pinned commit, the source chain is:

1. `shared/README.md`: run `yarn modules` inside `shared/`. [K11]
2. `shared/package.json`: `android:gobuild` runs `./react-native/gobuild.sh android && yarn postinstall`; `android:unsigned` runs Expo with `--variant releaseUnsigned`. [K12]
3. `shared/react-native/gobuild.sh`: builds `github.com/keybase/client/go/bind` with `go tool gomobile bind`, writing `shared/android/keybaselib/keybaselib.aar` by default. [K13]
4. Android settings include `:keybaselib`, and the application depends on it. The React Native native module also depends on that project. [K14–K16]
5. `go/README.md` documents the **Linux/OSX CLI** build separately; those instructions do not themselves produce an Android CLI APK. [K17]

The basic build sequence supplied by the user is consistent with those entry points, assuming the checkout's required toolchains and dependencies are installed:

```sh
# Source-build recipe, NOT a successful-build receipt from this session.
git clone https://github.com/keybase/client.git
cd client/shared
yarn modules
yarn android:gobuild
cd android
./gradlew :app:assembleDebug
# Expected debug path: app/build/outputs/apk/debug/app-debug.apk
```

### Signing and runtime qualifications

- A normal Android debug APK is debug-signed, **not an installable unsigned APK**. The inspected Gradle file names a `releaseUnsigned` variant but explicitly assigns it `buildTypes.debug.signingConfig` and the application suffix `.unsigned`. **The variant name is not proof of no signature.** Check an actual result with Android signing tools; none was built here. [K15]
- A genuinely unsigned release APK must be signed before installation. Do not invent or request an upstream signing key.
- A debug build can depend on Metro/the development server. The upstream Android guide documents packager/port-forwarding setup; merely producing an APK is not evidence of a self-contained, offline-ready app. [K18]
- The inspected source's requirements outrun older prose: Android build-tools **37.0.0**, compile SDK **37**, target SDK **36**, min SDK **24**, NDK **27.1.12297006**, Gradle wrapper **9.4.1**, and a Go module declaring `go 1.26.0` / `toolchain go1.27.1`. These are **source-declared values at the pinned commit**, not validation that those toolchains are installed or available here. Do not follow the older README's Go 1.19 minimum without consulting the module. [K19–K21]

**No Keybase AAR, APK, signature, emulator run or device compatibility check was produced by this investigation.** A CLI-only terminal APK remains a separate integration project, not the output of the full-app recipe.

## 5. Backlog disposition

| Item | State after this review |
| --- | --- |
| Correct Android-source/buildability summary | Corrected with pinned entry points; no local build-success claim |
| Current authenticated web secret-key download | Documented capability and historical location; account-specific UI/export untested |
| Password-protected CLI PGP export semantics | Verified in pinned source; no private export executed |
| Full Android app build/device validation | Still unperformed |
| CLI-only APK / terminal integration | Separate, unimplemented scope |
| Secret retrieval inside this repository's public lookup | Not added; public-only boundary preserved |
| SASIxp investigation | [Separate source-bounded research note](sasixp-legacy-student-system-review.md), not school-database access |

## Local regression checks — not a Keybase service test

The combined review/school-register/public-lookup run passed **36 unit/DOM checks**: four review-contract checks, four school-register/public-copy checks and 28 existing Keybase public-lookup checks. The separate public-lookup browser suite passed **11 Chromium checks**. These use synthetic/local fixtures; they do not authenticate the website, export a real account's key or certify upstream security.

```sh
node --test tests/keybase-sasixp-review.test.mjs tests/gusd-research-guide.test.mjs \
  tests/openpgp-keybase.test.mjs tests/openpgp-keybase-dom.test.mjs
node tests/openpgp-keybase-browser.mjs
```

The report/register contract also checks the full pinned URLs, source-hash metadata, unresolved gates, local companion links and offline-manual exclusions. A passing metadata test proves the local contract, not that a remote service behaves as its documentation says.

## Sources

K01: [Official key/fetch documentation](https://keybase.io/docs/api/1.0/call/key/fetch). K02: [Official P3SKB format](https://keybase.io/docs/api/1.0/p3skb_format). K03: [Official lockdown mode](https://book.keybase.io/docs/lockdown). K04: [Maintainer explanation, issue 1773](https://github.com/keybase/keybase-issues/issues/1773). K05: [Official public-key endpoint](https://keybase.io/docs/api/1.0/call/user/pgp_keys.asc). K06: [Legacy web-profile issue 4313](https://github.com/keybase/keybase-issues/issues/4313).

K07–K09 and K11–K22: exact file URLs, Git blob IDs, lengths and SHA-256 hashes are in the [pinned source register](research/keybase-review/source-register.json). K10: [Official filesystem key-model explanation](https://book.keybase.io/docs/files). L01: local `apps/openpgp-workbench/keybase.mjs`, `keybase-ui.mjs` and the three `tests/openpgp-keybase*` suites.
