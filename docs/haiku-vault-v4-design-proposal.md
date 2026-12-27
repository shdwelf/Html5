# Haiku Vault v4 — OpenPGP interoperability and FHE research proposal

**Status: design proposal only. Not implemented, not production-ready, and not a security certification.** This document does not change Vault v1, v2, or v3. It separates a practical OpenPGP/GnuPG interoperability path from a speculative fully homomorphic encryption (FHE) experiment; FHE is not a drop-in replacement for the vault’s at-rest encryption.

## 1. Compatibility and goals

- Preserve every existing v1/v2/v3 reader, writer, password rule, test vector, and byte format unchanged.
- Let a user protect a book/vault export for a recipient using a standard OpenPGP message that GnuPG can decrypt, without introducing a new custom cipher or putting secret keys in the application’s persistent storage.
- Provide a path to decrypt an explicitly selected OpenPGP message locally and import its plaintext payload into the existing Vault schema only after format validation.
- Keep the ordinary local password workflow and ordinary builds recipient-free. OpenPGP recipient encryption is opt-in and is never an implicit upload or publication step.
- Explore FHE only for an optional private-search/computation service over an encrypted index. Do not call that a stronger password vault, do not move the OpenPGP/AES-GCM key into FHE, and do not expose the book text to an untrusted evaluator.

## 2. Candidate OpenPGP transport profile

### 2.1 File forms

The transport should be a standard OpenPGP encrypted message, with either ASCII armor (`.asc`) or binary OpenPGP (`.gpg`/`.pgp`) accepted. The message's decrypted bytes contain a versioned application payload; no private HTML, JavaScript, or vault records are put in the OpenPGP packet metadata. This keeps GnuPG interoperability testable with ordinary commands instead of inventing a nonstandard PGP-like wrapper.

Candidate application payload, not yet frozen:

```text
HV4\0 || bounded canonical UTF-8 vault export
```

The application must parse and validate the inner payload as untrusted data after decryption: maximum byte size before parsing, strict UTF-8, duplicate-key rejection or a canonical serialization rule, schema/version allowlist, whole-collection validation, and atomic import. The payload must not be accepted merely because a filename or ASCII-armored header says “Haiku Vault.” Compression is out of the first interoperability milestone; if later added, it must be bounded and authenticated before decompression/JSON parsing. A hash can identify bytes but is not a signature or proof of authorship.

### 2.2 Recipient encryption and key handling

1. Require a user-selected public certificate and show its complete primary fingerprint and selected encryption subkey before encryption. Do not auto-fetch keys from a keyserver or infer identity from a display name/email address.
2. The user independently verifies the full fingerprint through a trusted channel. Importing a certificate or seeing a mathematically valid fingerprint does not establish that it belongs to the intended person.
3. Initially support one explicitly selected recipient per export. Multi-recipient export, hidden-recipient modes, key rotation, revocation handling, and recovery escrow require a separate threat-model decision. Recipient identities/packet structure may be visible to observers.
4. OpenPGP decryption must run in a dedicated worker or a native GnuPG workflow with a clear boundary. If the browser directly loads an OpenPGP secret key, it is an explicit one-session operation: no IndexedDB/localStorage/cookie/cache persistence, no automatic upload, and no copying of plaintext to a clipboard. Clear/unmount/page-hide must terminate work and discard references as far as the runtime allows.
5. The app never generates, requests, exports, or stores the recipient’s private key or passphrase. A public certificate is sufficient to encrypt, never to decrypt.
6. A successful decryption is not proof of sender identity. Signing is a separate future feature requiring a signing-key workflow and an independent verification UI; do not claim a signature when only encryption was used.

### 2.3 GnuPG compatibility is a gate, not an assumption

The candidate profile is deliberately not frozen to a particular packet version, public-key algorithm, symmetric cipher, S2K, AEAD/MDC construction, or OpenPGP.js default. Before selecting one, run and retain a cross-implementation matrix against the pinned application library and explicitly identified GnuPG builds:

| Writer | Reader | Required result |
|---|---|---|
| OpenPGP.js | GnuPG | GnuPG decrypts exact payload bytes and reports integrity success |
| GnuPG | OpenPGP.js | App decrypts exact payload bytes and rejects wrong keys/tampering |
| OpenPGP.js | OpenPGP.js | Round-trip plus malformed/oversized/wrong-key negatives |
| GnuPG | GnuPG | Native control, isolated temporary home only |

Record the complete fingerprints, software versions, packet features, cipher and integrity mode; use synthetic keys only in tests. Include legacy-key edge cases only if explicitly required. A profile is rejected if it silently downgrades integrity, accepts unauthenticated plaintext, or cannot distinguish an unsupported algorithm from a bad password/key. No owner key, secret keyring, personal vault, or production recipient is used in CI. No recipient-encrypted artifact is uploaded without a separate, explicit owner instruction and independent recipient verification.

The project already contains OpenPGP.js and a dedicated OpenPGP workbench, but their presence is not proof that this exact Vault flow is supported or safe. Re-audit the current pinned dependency and worker API at implementation time. The existing repository recipient-release policy requires a single public certificate plus independently verified full primary fingerprint for that CI workflow; do not pass a concatenated keyring as one certificate and do not reuse a build workflow as owner-decryption acceptance.

### 2.4 Migration and separation

- Existing password-only v3 exports remain readable by the unchanged v3 path.
- A v3-to-v4 conversion is explicit: decrypt/authenticate v3 locally, validate the entire current schema, then encrypt the validated bytes to a selected OpenPGP recipient. Preserve the old source file until the user verifies the new file can be decrypted by the intended GnuPG reader.
- Do not overwrite or rewrap the original v1/v2/v3 bytes. Never silently change encryption mode or create a recipient-encrypted copy during a normal save.
- If a future v4 password-only format is needed, give it its own explicit profile and independent crypto review; do not relabel the v3 AES-GCM format as new or claim that merely adding an OpenPGP outer layer strengthens v3’s password derivation.

## 3. FHE proposal: private search over a separate encrypted index

### 3.1 What problem FHE could solve

FHE can let a remote evaluator compute on ciphertext without learning the plaintext inputs. That is a *data-in-use* property for an agreed computation. It does not make the user’s unlocked device safe, authenticate a server’s answer, hide file size/query timing/access patterns by itself, or eliminate the need to protect the secret key. Homomorphic ciphertexts are intentionally malleable; integrity and result correctness require separate controls. The HomomorphicEncryption.org security guidance and the OpenFHE documentation both emphasize choosing a scheme and parameters for a defined workload rather than treating “FHE” as a generic cipher.

A bounded research target is optional private keyword search across a book corpus:

- Locally tokenize and normalize the book, split text into fixed-size document/chapter chunks, and build a compact inverted index.
- Encrypt posting bit-vectors or a bounded token dictionary under a client-held FHE key; upload only the encrypted index if and only if the owner later opts into a remote evaluator.
- Encrypt the query on the client; evaluate a fixed, reviewed equality/lookup circuit; return encrypted matching chunk identifiers; decrypt and display results locally.
- Keep the canonical book itself protected with the existing AES-GCM/OpenPGP file workflow. The FHE index is a derived, rebuildable sidecar and must not become the only copy or the vault’s source of truth.

This is an experiment, not a claim that ordinary FHE is a practical way to encrypt a full book for day-to-day opening. It may be much larger and slower than a local index. It also leaks at least the service endpoint, upload size, index dimensions, request timing/count, and possibly access patterns unless padded and separately protected. Padding and oblivious access are costly and outside this proposal’s first scope.

### 3.2 Candidate technologies and constraints

- Evaluate OpenFHE as a research implementation, not a browser dependency or production commitment. Its documented scheme families include BFV/BGV for integer arithmetic, CKKS for approximate real arithmetic, and FHEW/TFHE-family options for Boolean operations; choose only after a concrete query-circuit benchmark.
- Use the current HomomorphicEncryption.org security guidelines and parameter-selection tools; do not set parameters to `NotSet` or copy tutorial/demo parameters into production.
- Model key custody explicitly: the client alone holds the secret key; evaluator keys are public evaluation material; rotation/rebuild/revocation and backup recovery need documented flows.
- Do not decrypt evaluator outputs until request binding and size/schema checks pass. FHE does not prove that the evaluator ran the requested computation or returned a fresh/correct result. The prototype must compare results against a local oracle and include tampering/stale-result negatives.
- Keep all FHE data synthetic until an independent review approves a design and test corpus. No private memoir text or real book vault is a benchmark fixture.

### 3.3 FHE exit criteria

No production claim until all of the following are complete: a written leakage/threat model; independent cryptographic review of the selected scheme/parameters and key management; reproducible CPU/memory/storage/latency benchmarks on target devices; correctness tests against plaintext and a second implementation where feasible; adversarial tests for malformed ciphertext, wrong key, stale/forged results, and oversized evaluation; an update/rollback plan; and an owner decision that the privacy gain justifies the cost. FHE remains a separate experimental proposal until then.

## 4. Acceptance plan before any v4 implementation

1. Lock a precise inner schema and size limits, with v1/v2/v3 unchanged and negative cross-version dispatch tests.
2. Demonstrate the GnuPG ↔ OpenPGP.js matrix above using synthetic keys, exact-byte payloads, integrity/tamper negatives, expired/revoked/unsupported-key handling, and no network access.
3. Exercise a real browser worker lifecycle: explicit file pick, fingerprint confirmation, decrypt, schema validation, atomic import, cancellation, page hide, and clear. Assert no persistent secret storage and no requests.
4. Test actual generated `.asc` and `.gpg` files outside the app, including extraction/decryption in isolated temporary GnuPG homes and complete local read-back. Keep ordinary builds recipient-free.
5. Test file size and latency on representative low-end mobile hardware; desktop Chromium timing alone is not device acceptance.
6. Obtain independent security and rights review and keep owner decryption/restore verification separate from CI.
7. Re-run existing Vault v1/v2/v3 compatibility tests without edits to their fixtures or expected bytes.

## References

- [RFC 9580 — OpenPGP](https://www.rfc-editor.org/rfc/rfc9580)
- [OpenPGP.js project](https://github.com/openpgpjs/openpgpjs)
- [GnuPG download and dependency information](https://gnupg.org/download/index.html)
- [HomomorphicEncryption.org security guidelines](https://homomorphicencryption.org/security-guidelines/)
- [HomomorphicEncryption.org standard and security parameters](https://homomorphicencryption.org/standard/)
- [OpenFHE documentation](https://openfhe-development.readthedocs.io/)
- Existing local compatibility baseline: [`haiku-vault-v2-format-draft.md`](haiku-vault-v2-format-draft.md), [`haiku-vault-v3-lt-format-draft.md`](haiku-vault-v3-lt-format-draft.md), [`vaultfile.ts`](../src/lib/vaultfile.ts), [`recoveryVault.ts`](../src/lib/recoveryVault.ts), and [`openpgp-recipient-release-review-2026-11-17.md`](openpgp-recipient-release-review-2026-11-17.md).
