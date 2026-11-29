# Zen Wallet / BIP-39 Haiku / Haikuie — maintained research tools

These three library entries use a shared maintained implementation, **not an unchanged republication or certification of the imported wallet code**. The original `Zen_Walletv1.html`, `HAIKU_WALLETv3.html` and `HAIKUIEv6.html` remain untouched under `apps/`. The source/output receipts identify them. The old Haikuie script was flattened onto a single line containing `//` comments, leaving much of its engine commented out. The legacy Zen/Haikuie unlock flow also displayed an unlocked app before authenticating saved data. Neither behavior is carried forward.

## Runnable scope

- Fresh native-WebCrypto 128-bit entropy, canonical bundled English BIP-39 wordlist, and standard 12-word checksum generation/validation. No default password, `Math.random` fallback, wordlist paste/download, cookie or login.
- A cancellable search of at most 10,000 candidates / five seconds. All work is local; stale asynchronous results are discarded on cancellation, clearing or changed settings. A match is not promised.
- A syllable-count and line-ending **heuristic**, not verified grammar or poetic quality. Conditioning mnemonics on that heuristic changes their distribution and leaves remaining entropy unmeasured. **Do not use these tools for funds.** No address derivation, balances or wallet-device compatibility is claimed.
- At most 20 session records, retained in memory only. Explicit removal, clear/lock, page departure and restored back/forward-cache pages clear in-memory UI state. JavaScript cannot guarantee physical memory erasure of immutable strings.
- Real encrypted file export and authenticated, bounded import. Wrong passwords, damaged envelopes, bad checksums, duplicate/unknown records or oversized files fail before replacing session state. Labels from imported records are not rendered as markup.
- No network, telemetry, accounts, localStorage, IndexedDB, cookie access, seed piping, secret-bearing self-HTML export, automatic persistence or automatic backup. Closing/reloading loses unsaved research. A download request is not proof that a saved backup exists; test your independent saved copy.

## File interoperability

New exports use the existing repository `haiku-vault-v1.` + Base64(version 1 | salt 16 | IV 12 | AES-GCM ciphertext/tag) format, with **PBKDF2-HMAC-SHA256 at 120,000 iterations** and native WebCrypto AES-256-GCM. This is legacy format compatibility, **not** a modern KDF recommendation or security audit. Exports require at least 12 nonblank passphrase characters and fresh random salt/IV. Payload is `{"schema":1,"records":[{"mnemonic":"…"}]}`. No passphrase is embedded. See `docs/haiku-vault-format-draft.md` in the source repository for the generic envelope specification.

A user-selected file import can additionally read:

1. Haikuie legacy JSON `{s,i,c}`: PBKDF2-SHA256 / 100,000, AES-GCM.
2. Zen legacy JSON `{cipher:"AES-256-GCM",salt,iv,ciphertext}`: PBKDF2-SHA256 / 125,000, AES-GCM.

Those two fixed envelopes may contain the legacy record arrays or their exact documented seed-line TXT export headers. Each mnemonic is independently checked against the canonical list/checksum before any replacement. Legacy haiku strings/date fields are discarded, not trusted. Other envelopes, arbitrary text and unsupported wallet formats are refused, not guessed or partially imported. Existing cookies are **never** read, written, deleted or migrated automatically. HAIKU_WALLET variants using different KDF/envelope parameters require a separate explicit importer review.

Imports are limited to 64 KiB; all data stays on this page unless you explicitly download a file. A storage provider offered by the OS file picker may be a cloud service: select an on-device destination for local-only storage.

Build/check: `node scripts/build-backlog-apps.mjs [--check]`. Core vectors, malformed inputs, cancellation, independent AES-GCM decoding and real browser downloads are regression-tested. This is local/Chromium evidence, not an APK, hardware-wallet, external security or physical-device certification.
