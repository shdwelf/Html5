# Integrated suite: maintained JavaScript and actual CMVP module review

Reviewed **17 November 2026 (UTC)**. Scope: distinguish **maintained code**, **protocol compatibility**, **library audit scope**, **algorithm validation**, and **module validation**. They are five different questions. This is a source review, not an independent cryptographic audit, procurement recommendation or certification of this app. Certificate status can change; re-open the primary NIST record before a deployment decision.

## 1. Callsite and transitive-dependency findings

The reviewed default application is the **original 23 August Gen2 twelve-tab Workbench**, not three branded rewrites. Banano is not present in that archive's literal tool list: Banano Lab is an explicitly new integrated adapter, replacing the fake-address desktop component and informed by the separate Recovery suite's MonKey lineage. Original uploaded bytes are untouched.

| Package / upstream | Evidence checked | Decision and compatibility boundary |
| --- | --- | --- |
| [`crypto-js`](https://github.com/brix/crypto-js), npm 4.2.0 | npm `deprecated` explicitly says active development is discontinued and it is no longer maintained. GitHub unarchived status does **not** contradict that declaration. | Do not choose it for new encryption. **Direct 4.2.0 dependency and live typed vault calls are now removed**; explicit bounded GCM files and a separately consented read-only noble CBC/MD5 importer replace them. Old Banano SDK still brings **transitive 3.1.9-1**; do not claim the entire graph/archived apps are migrated. Its old synchronous passphrase AES interface is not authenticated encryption. |
| [`bananocurrency-web`](https://github.com/JeanOUINA/bananocurrency-web-js), npm 1.3.4 | Latest upstream push 2021; registry dependencies exactly `bignumber.js` 9.0.1, `blakejs` 1.1.0 and **`crypto-js` 3.1.9-1**. No npm deprecated flag is not evidence of active maintenance. | Do not add it to the new adapter. **Still used by `src/components/MonkeyMiner.tsx` and its old test**; removing its package before migrating those callsites would break the Recovery suite. |
| [`BananoCoin/bananojs`](https://github.com/BananoCoin/bananojs) | Official MIT upstream; last repository push in the inspected metadata is May 2024; GitHub releases API returned no release objects. This is not the JeanOUINA SDK. | Use a **pinned independent reference**, not a claim that this is a maintained runtime replacement. Commit `2a41620da92c2c4e80e206a593f62e06dfac5bef`; four independently hash-checked reference source files, plus the published JSON fixture. |
| [`@noble/hashes`](https://github.com/paulmillr/noble-hashes/releases/tag/2.4.0), 2.4.0 | Current non-prerelease release and npm metadata agree; MIT. `@noble/curves` 2.4.0 and the scure packages pin hashes 2.4.0 in their own metadata. | New Banano Blake2b and existing maintained cryptographic utilities. Historical compiled libraries in the immutable Gen2 upload are **not** relabeled as this version. |
| [`@noble/curves`](https://github.com/paulmillr/noble-curves/releases/tag/2.4.0), 2.4.0 | Current stable release, MIT, depends on hashes **2.4.0**. | New adapter uses `eddsa(ed25519.Point, blake2b, explicit scalar pruning)`. This is a custom Banano-compatible composition, **not ordinary Ed25519/SHA-512 and not claimed to inherit the audit scope of a standard named curve API**. |
| [`@noble/ciphers`](https://github.com/paulmillr/noble-ciphers/releases/tag/2.4.0), 2.4.0 | Current stable release, MIT, no runtime dependency listed in the queried metadata. | Maintained primitives for the existing typed v1/v2 AES-GCM wire formats and the explicitly read-only old CBC adapter. The typed standalone reader and new integrated Gen2 file flows use native WebCrypto. No primitive choice authenticates old CryptoJS/CBC data or certifies this application. |
| [`@scure/bip39`](https://github.com/paulmillr/scure-bip39/releases/tag/2.4.0), 2.4.0 | Current stable release, MIT; hashes 2.4.0 dependency. | Canonical wordlist/checksum/seed compatibility, independently cross-checked in the research tests. No remaining-entropy, custody or FIPS claim for a poetic filter. |
| [`@scure/bip32`](https://github.com/paulmillr/scure-bip32/releases/tag/2.4.0), 2.4.0 | Current stable release, MIT; base/curves/hashes 2.4.0 dependencies. | Retains existing BIP-32 derivation APIs. **Banano legacy seed/index is not BIP-32/BIP-39** and must not be routed through this as an apparent equivalent. |

Reproduce metadata review without secrets:

```sh
npm view crypto-js name version deprecated dependencies --json
npm view bananocurrency-web name version deprecated dependencies --json
npm ls crypto-js bananocurrency-web @noble/hashes @noble/curves @scure/bip39 @scure/bip32 --all
gh api repos/paulmillr/noble-curves/releases?per_page=1
```

Raw metadata and the complete mixed/private app inventory stay under ignored `.cache/app-backlog/`, not in public corpus builds. Package-lock supplies the installed exact graph. The Gen2 builder additionally refuses to build the new adapter against curves/hashes versions other than **2.4.0**. An upstream push or an audit badge alone is not a review of this application.

### Protocol and encrypted-file acceptance

`apps/haiku-workbench/banano-core.mjs` derives Blake2b-256 of `(32-byte seed || uint32 big-endian index)`, computes the explicitly pruned Ed25519-Blake2b public key, then encodes the custom Banano alphabet and reversed five-byte Blake2b checksum. The public-key/address fixture in upstream JSON is **not paired with that JSON's unrelated `privateKey` field**.

- Six synthetic vectors include zero seed at indices 0, 1, 256 and 4294967295, a patterned seed/index 2 and an all-FF seed/index 17. They are independently generated fixtures, not mislabeled published vectors.
- The separate published address/public-key and zero-seed address fixtures are recorded with provenance in `tests/fixtures/haiku-workbench/banano-vectors.json`.
- `node tools/check-banano-reference.mjs --fetch` retrieves only the pinned public upstream files through `gh`, verifies their SHA-256s **before execution**, and compares the fixtures and new adapter against the original modified TweetNaCl/Blake2b code. Nothing from that reference is bundled into the runtime.
- New `.bananovault`: fixed packet version 1; PBKDF2-SHA256 600,000; random salt 16 bytes; AES-256-GCM; random IV 12 bytes; 128-bit tag; authenticated header `banano-lab-v1:`. Exact payload `{schema:1,seed,index}`; 16 KiB import limit; new export passphrases 12–1024 nonblank characters. Node AES-GCM independently decodes the browser files. Authentication/schema validation/re-derivation must all finish before replacing session state.
- `.haikuvault` remains the existing `haiku-vault-v1` interoperability format, **120,000** PBKDF2-SHA256 iterations plus AES-256-GCM; two fixed authenticated legacy import formats retain their documented 100,000/125,000 settings. These are format-compatibility decisions, not claims of a modern password-hardening recommendation.

Neither vectors nor file round-trips validate signing, network operations, custody, official MonKey art/rarity, a complete cryptocurrency wallet, an upstream audit boundary or a CMVP module.

## 2. Actual NIST CMVP certificates, not just algorithm standards

Primary sources are the linked NIST certificate records and their non-proprietary security policies. CAVP entries such as **A2602**, **A3548**, and **A6134** are algorithm validations associated with those modules; they are not substitute application certificates.

**Source-access/provenance distinction:** live NIST certificate pages were re-opened for status. The **entire shorter 4440 policy** (including §§9/11) was read directly; for 4985/5244 the available direct PDF extraction was read through page 30. To read the actual later self-test and installation sections, the complete policies were obtained from an explicit, unexecuted GitHub archive of NIST documents, pinned to `xnox/cmvp-certs` commit **`e839766b253eacf5c86c68ec2ec6db327d729558`**. These delivery copies match the module/version/environment/mode text in the directly retrieved NIST portions; **byte-for-byte equality to a fresh full NIST download has not been verified**. The mirror is not the authority for certificate status, and the hashes below are document-copy hashes, not validated-module build hashes.

| Complete policy copy | Pages / identification | SHA-256 of retrieved PDF |
| --- | --- | --- |
| [4985 archived PDF](https://github.com/xnox/cmvp-certs/blob/e839766b253eacf5c86c68ec2ec6db327d729558/2025/140sp4985.pdf) | 89 PDF pages; OpenSSL policy v1.0, July 2025. Printed page numbers are offset by the cover. Git blob `19eef1ed74c26cb878896680be4f46683f362ef0`. | `9976464c15e05589e3c31464093457757a4d0cebeaa88f2ac406833c17c5a413` |
| [5244 archived PDF](https://github.com/xnox/cmvp-certs/blob/e839766b253eacf5c86c68ec2ec6db327d729558/2026/140sp5244.pdf) | 38 pages; Google policy v1.0, 13 February 2026. Installation pages 37–38 were also rendered and visually inspected. Git blob `ca2cf240a88693040e1d33fed30c7bde34dfc914`. | `12a6ce8295ffb3d13bd508ea09c64f7d59b3c9d96c86c1cb4790fea9d1ef7393` |

Reproduce one full delivery copy via the permitted GitHub API (PDFs/extractions remain in ignored research cache, not the public app):

```sh
gh api repos/xnox/cmvp-certs/git/blobs/19eef1ed74c26cb878896680be4f46683f362ef0 --jq '.content' | base64 -d > 140sp4985.pdf
sha256sum 140sp4985.pdf
```

For deployment, obtain the complete policy directly from the NIST link, compare the document/revision, and resolve discrepancies with the vendor/accredited laboratory. Reviewing policy text is not performing its installation or verifying a built cryptographic module.

| Certificate | Exact module/version | NIST record status | Boundary / deployment significance |
| --- | --- | --- | --- |
| [4440](https://csrc.nist.gov/projects/cryptographic-module-validation-program/certificate/4440) | **VirtruCrypto – FIPS JavaScript Module 1.2.0**, FIPS 140-2, overall Level 1 | **Historical**, moved due to sunsetting; not for new Federal procurements per the record. | Evidence that a particular JavaScript module has been validated, **not** that any browser JavaScript AES implementation inherits validation. Tested Windows 10 / HP Z8 / Xeon Silver 4108, without PAA, single-user mode. |
| [4985](https://csrc.nist.gov/projects/cryptographic-module-validation-program/certificate/4985) | **OpenSSL FIPS Provider 3.1.2**, FIPS 140-3, overall Level 1 | **Active**, listed sunset 2030-03-10. | Dynamic provider boundary `fips.so`, `fips.dll` or `fips.dylib`, not the entire calling application, libcrypto, libssl or any build called “OpenSSL”. HMAC-SHA2-256 integrity test. |
| [5244](https://csrc.nist.gov/projects/cryptographic-module-validation-program/certificate/5244) | **BoringCrypto 20240805**, FIPS 140-3, overall Level 1 | **Active**, listed sunset 2031-04-17. | Single object file **`bcm.o` and its instantiation in memory**. Not arbitrary BoringSSL GitHub HEAD, Android, Chromium, WebView, a WebCrypto API, or a WASM port. |

### 4440: JavaScript is not itself the disqualifier—or the certificate

[Security policy 4440](https://csrc.nist.gov/CSRC/media/projects/cryptographic-module-validation-program/documents/security-policies/140sp4440.pdf), document **1.2.5 dated 2 February 2023**, for **module 1.2.0**, §§3,7–9,11 (all read directly):

- The actual boundary is a **packaged WebAssembly binary**: a C wrapper, limited BoringSSL operations and HMAC-SHA256 initialization/verification. It is not arbitrary JavaScript encryption code merely using WebCrypto-like API names. The tested engine was **Node 12.x with WASM enabled**, on the Windows 10 / HP Z8 configuration above—not every Chrome or Android browser.
- Single-user operational environment; the tested configuration, module version and policy—not programming language—define the relevant claim. The policy's G.5 portability discussion assumes an **unchanged binary** and compatible separated single-user execution; its footnote explicitly says CMVP makes no assertion about correct operation/key strengths on unlisted OEs. Rebuilding modified source cannot inherit the claim.
- AES-256 CBC/GCM/GMAC, SHA-256, HMAC-SHA256, RSA-2048 and CTR-DRBG appear in the approved algorithm table. This does not cover custom Banano Ed25519-Blake2b.
- Keys/CSPs are plaintext in memory; no persistent key storage in the module. The caller/OS are responsible for protection and zeroization. The policy requests a minimum of 128 bits of entropy from the OE per call; the certificate explicitly warns that generated-key strengths are modified by available entropy and gives no minimum-strength assurance.
- §§9/11 require `initialize(initArray, initArray.length, hash)` with the correct module bytes and previously calculated comparison HMAC, and checking a **nonzero return code**. Integrity/known-answer/startup-health tests run at initialization; failures prevent services, and on-demand/conditional-test failures require reinitialization. This module states that it only operates in FIPS mode; that says nothing about whether an arbitrary caller's installation meets the policy.
- §11 places high-entropy imported-key, accurate initialization bytes/hash, secure IV/nonce generation/non-reuse and key-lifecycle duties on the caller. It explicitly says **`release()` every key**, zeroize/destroy plaintext and **destroy the JavaScript-engine process** so the OS reclaims memory when no longer needed. A “clear session” React button is not that procedure.
- Historical status on the direct certificate page controls; an older “Active” search snippet or vendor page does not override it. This is evidence about an exact historical module, not a new-procurement recommendation or the app's certificate.

### 4985: exact environments, approved-mode flags and caller obligations

[Security policy 4985](https://csrc.nist.gov/CSRC/media/projects/cryptographic-module-validation-program/documents/security-policies/140sp4985.pdf), §§2.1–2.4, tables 2–4, specifies **3.1.2** and these tested OEs (each with PAA yes/no rows):

- Ubuntu Linux **22.04.1 Server** and Debian **11.5** / **Dell Inspiron 7573 / Intel i7-8550U**.
- FreeBSD **13.1** and Windows **10 Pro** / **Dell Inspiron 7591 2-in-1 / Intel i7-10510U**.
- macOS **11.5.2** / **M1 Mac Mini**, and separately **Intel i7 Mac Mini**.
- **No vendor-affirmed OEs** are listed. This review has not established an Android/WebView deployment under this certificate.

Approved operation depends on installation under **§11**, plus all four settings stated in §2.4:

```ini
security-checks = 1
conditional-errors = 1
drbg-no-trunc-md = 1
tls1-prf-ems-check = 1
```

These respectively enforce minimum strength/curves, conditional-error state, DRBG digest restrictions and TLS 1.2 Extended Master Secret. The calling app still owns correct primitive sequencing, key use under SP 800-140D, and an **SP 800-90B compliant entropy source** through the stated callbacks. A failed self-test prevents cryptographic operation. Non-approved algorithm use changes the applicable mode; loading a provider is not an unconditional app certification. The certificate warns of no assurance of minimum strength of generated SSPs.

**Algorithm-specific restrictions matter to these app formats (§§2.7–2.8, printed pp.33–35):**

- AES-GCM has explicit TLS/SSH protocol IV constructions and an internal-approved-DRBG path. The policy says **an IV imported from outside the module boundary must not be used for encryption in approved mode**. A 96-bit IV produced by arbitrary app `crypto.getRandomValues` and passed into an unidentified WebCrypto implementation is **not thereby the approved internal-generation path**. Replacing an API name would not establish compatibility with this requirement.
- PBKDF-derived keys are for **storage applications only**; password strength remains the caller's duty. The inspected policy explicitly prints an iteration range of **1–10,000**, advises selecting the largest acceptable effort, and discusses weak passwords/passphrases. That printed range is **not a modern password-hardening recommendation**, a reason to lower this app's 120,000/600,000 settings, or proof that those file parameters are covered by this exact module's listed service. Any deployment interpretation needs the vendor/lab and the exact policy/algorithm listing, not a fabricated equivalence.
- Entropy callbacks need SP 800-90B-compliant input: target strengths **128/192/256 bits**, with full entropy required for Counter-DRBG without its derivation function. The certificate's minimum-generated-strength caveat still applies; “AES-256” is not evidence of a 256-bit password or entropy source.

**Actual §10/§11 review (complete archived policy, printed pp.76–87):**

- §11.1 requires an **authorized Cryptographic Officer on each intended platform**. Build the exact 3.1.2 source with `./Configure enable-fips`, `make`, `make install` on Unix/Linux/macOS; Windows uses `perl Configure enable-fips`, `nmake`, `nmake install`. `make install_fips` can install the provider separately. Verify `openssl version -v`. This identifies an artifact/version check, not proof of approved service use.
- Installation creates the provider configuration with self-test/integrity information. It **must not be manually modified** instead of using `openssl fipsinstall`. The policy names **`openssl fipsinstall -pedantic`** for manual non-default configuration (paths/options still need the versioned manual). The HMAC-SHA2-256 integrity check compares against the installation configuration. Do not disable the run-time checks with `OPENSSL_NO_FIPS_SECURITYCHECKS` or any other mechanism. Domain-parameter validation before key generation remains the CO's duty.
- §10 requires the integrity test and cryptographic algorithm self-tests before use; key generation has conditional pairwise tests. A failed integrity/KAT enters persistent **`PROV_R_FIPS_MODULE_IN_ERROR_STATE`** with no available services; recovery is reloading the module. On-demand self-tests use reload or **`fips_self_test`**. This is not equivalent to a web app having a “self-test passed” label.
- §4.3 specifies service-specific EVP indicators, not just provider presence: e.g. `EVP_CIPHER_get0_name`, `EVP_MD_get0_name`, `EVP_MAC_get0_name`, `EVP_KDF_get0_name`, key type/size/parameters and PRF/curve details, depending on the service. `OSSL_PROVIDER_get_params` gives the module name/version/status; status 1 means running without error, **not that every caller operation is approved**. §4.4 explicitly lists ordinary **Ed25519/Ed448/X25519/X448 as non-approved services in this module version**; later algorithm standards do not retroactively amend this certificate, and custom Banano is even further outside it.
- Temporary CSP copies are zeroized after use, object-scoped CSPs on reinitialization, module CSPs at teardown; caller-owned CSPs use `OPENSSL_cleanse` (§4.3). §11.6 says the module does not manage persistent SSP/authentication/user data and can be sanitized by deleting its folder. That **does not erase the caller's saved keys, app data, backups or downloaded vault files**.
- §§11.2–11.5 add no alternative administrator/non-administrator installation shortcut. §11.1 refers readers to an “Appendix A” for porting, but that appendix is not present in the inspected 89-page copy. Combined with table 3's **no vendor-affirmed OEs**, this review does not infer an Android port or an untested-environment approval.

**Maintenance versus validation:** OpenSSL's official versioned [3.5.0 `README-FIPS.md`](https://github.com/openssl/openssl/blob/openssl-3.5.0/README-FIPS.md) explicitly documents building the exact validated **3.1.2 provider** separately and testing it with a **3.5.x core/TLS library**. It warns that the 3.5.0 provider in that example was not validated, that each machine must run self-tests/generate its configuration, and that a 3.1.2 configuration containing `install-status` **must not be copied across machines**, which would skip tests. Thus a maintained calling library and an older exact validated boundary need not be conflated into one version. This source does not make every later build, platform, jitter source or application compliant. No provider was installed, built or executed here.

### 5244: Android is listed, but only exact environments and services count

[Security policy 5244](https://csrc.nist.gov/CSRC/media/projects/cryptographic-module-validation-program/documents/security-policies/140sp5244.pdf), §§2.1–2.7 and tables 2–4, identifies:

- Android **15**, Pixel **9 / Tensor G4 64-bit**; Pixel **8 / G3 64-bit**; Pixel **7 / G2 32/64-bit**; Pixel **6 / Tensor 32/64-bit**, with PAA yes/no rows.
- **Google Proimage / Linux 5.10.0**, APIF-824 / **AMD EPYC 7B12**, APIF-091 / **ARM Neoverse-N1**, APIF-738 / **Intel Xeon 8273CL**, with PAA yes/no rows.
- Module **20240805**, `bcm.o`, not whatever BoringSSL/WebView happens to be installed on another Android device.

The module enters approved operation only after successful self-tests and use of approved services. Critically, **it does not enforce a global Approved mode**: the caller must use **per-service indicators**. The policy has explicit CTR counter-reuse and GCM-IV constraints; simply calling `AES-GCM` is not enough. Its approved algorithm/service table does not establish this application's PBKDF2 password-file composition or custom Banano derivation as covered services.

Sections 6 and 9 (within the extracted portion) describe a modifiable OE without special OS configuration, no persistent SSP storage, plaintext API SSP input/output except key wrapping, and RAM zeroization by the procedural **“Power Cycle Host”** method. Clearing an HTML input cannot be relabeled as that module zeroization procedure. The certificate warns about minimum strength of generated and externally loaded/established SSPs.

**Actual §10/§11 review (complete archived policy, pp.31–38):**

- §5.3 prescribes a **Linux build workstation** with **Clang 17.0.6, Go 1.22.3, Ninja 1.12.1 and CMake 3.29.3**. Those are the policy's exact tools, not a recommendation to build whatever toolchain happens to be current.
- §11.1 specifies the source archive **`boringssl-1a089be69fdf568c6cf2cab05bd55f97e1f21025.tar.xz`** from Google's `chromium-boringssl-fips` storage, SHA-256 **`e4f1041b5b68da88ae9b00d9b8e2f38e2521f7becd75d61c27fc890b2de6e5a5`**. It says the archive's source set must have **no additions, deletions or alterations**. This is a prescribed **source-archive hash**, different from the PDF hash above; the prescribed archive was **not downloaded or verified** here. A GitHub-generated tarball at an apparently matching commit is not that exact tar.xz artifact.
- The policy creates a Clang CMake toolchain file, verifies/extracts the archive, then on rendered p.38 shows `cd boringssl`, `mkdir build && cd build`, **`ninja bcm.o`**. **Observed recipe gap:** that rendered block does not include a CMake/Ninja-file generation command, despite naming CMake/toolchain prerequisites. This is present in the visible document, not just a text-extraction omission. It must be reconciled against the exact archive and vendor guidance; this review does not silently invent a certified configure command from another release.
- Identity APIs must return **`FIPS_module_name() = BoringCrypto`** and **`FIPS_version() = 20240805`**. §11.2 prohibits Approved and non-Approved algorithms from **sharing keys/CSPs**, including keys generated by the other class's generation method. §11.3 says there is **no non-administrator role**.
- §10 differentiates startup tests from first-use CASTs: AES/GCM/DRBG/HMAC/hash/TLS/HKDF examples run at startup; listed RSA/ECDSA/shared-secret examples run before their first use. Asymmetric generation triggers pairwise tests. `BORINGSSL_self_test` or restart provides on-demand self-tests. On failure the module aborts with **SIGABRT** (most listed tests also write a diagnostic to stderr); recovery is restart, not catching an error in application UI and continuing to use the same module.

**Do not conflate the update stream with this validated stream.** Official upstream [`crypto/fipsmodule/FIPS.md`](https://github.com/google/boringssl/blob/main/crypto/fipsmodule/FIPS.md) says BoringSSL as a whole is not FIPS validated. Its separately described current update-stream build returns **`FIPS_version() = 0`**, and pending submissions/CAVP entries are not this module certificate. That document is additional engineering context, **not a replacement for §11 of the exact policy**. No validated `bcm.o` build, per-service indicator binding, Android integration or installation was performed here.

## 3. Engineering decision and remaining gates

1. The new default/public/XDC suite uses maintained primitives for the new adapter and bounded, authenticated browser file workflows. **No CMVP/FIPS validation is claimed for it.** WebCrypto's underlying provider is not identified or bound to one of these certificates.
2. A real FIPS-required deployment needs a separately scoped exact native module build and OE, complete policy/install/self-test review, correct approved services/indicators/entropy and key lifecycle. “Compile OpenSSL/BoringSSL to WASM,” “use an audited npm library” or “Android uses BoringSSL” is insufficient.
3. The alternative typed **Recovery vault** has now concretely migrated `src/lib/wallet.ts` CryptoJS/default-key/cookie APIs and secret pipe persistence. Explicit independently passworded v1/v2 GCM files, strict atomic validation and a consented read-only CBC/MD5 legacy path are tested in the actual typed UI. Legacy browser/file backups are untouched, never auto-read/deleted; valid CBC JSON is not authenticated. **The JeanOUINA SDK, transitive CryptoJS 3.1.9-1 and separately gated MonKey/ENS/wallet-variant work remain open**. Archived original codebases are not silently rewritten. No funded/secret-use/security-audit approval follows. See [typed source, formats, independent controls and real runtime evidence](../../../tools/recovery-review/README.md).
4. Android current-head picker/read-back and file-import execution remains required, as do all **8+8+3+1+1 = 21** actual native passes, zero failures/skips and five zero exits. Browser protocol doubles, Chromium screenshots and a previous APK's passing CI are not this deployment's native acceptance.

Other primary context: [CMVP overview](https://csrc.nist.gov/projects/cryptographic-module-validation-program), [FIPS 140-3](https://csrc.nist.gov/pubs/fips/140-3/final), [FIPS 140-3 transition](https://csrc.nist.gov/projects/fips-140-3-transition-effort). Algorithm standards (FIPS 197, FIPS 186-5, SP 800-38D/SP 800-132), test vectors and independent library audits answer different questions from CMVP module validation.
