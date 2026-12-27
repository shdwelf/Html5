# Haiku Vault v3 with external LT recovery sidecar

**Status:** v3 is the local authenticated envelope/sidecar implementation, not a
cryptographic certification. It uses asynchronous WebCrypto `SubtleCrypto` for
PBKDF2. Existing v1/v2 envelope framing/readers remain unchanged. On
2026-11-17, after adding bounded audio attachments under the separate
`typed-recovery-vault/2` inner schema, `npx tsc --noEmit` passed, the focused
Vault/Recovery Vitest set passed 58/58, and the real Chromium Recovery suite
passed 14/14. The browser suite builds and exercises its reviewed TypeScript
route; the full Vite production build and the repository-wide `npm test` were
not rerun after the audio change. The earlier Sneakers dossier/Black Box and
Greeran deterministic results are separate historical checks.

A full `npm test` run on 2026-11-17, before the final async-WebCrypto KDF
revision, completed with **2,190 passed, 25 failed, 24 skipped** across 2,239
Node tests (the Vitest phase completed before them). The failures include
public-app-inventory mismatches, stale Pi research hashes, and a generated
CyberChef archive mismatch in the broader worktree; this is not a clean
full-suite result. The changed v3 code was revalidated afterward with its
focused Vault/Recovery and browser acceptance suites, but the entire suite was
not rerun after that change. This format is local-file interoperability work, not a
cryptographic certification or a broad-device performance/security audit.

## Goals and boundaries

- Use a separately versioned v3 authenticated envelope. Never reinterpret or
  rewrite v1/v2 bytes.
- Apply LT to the UTF-8 bytes of the **complete encrypted v3 envelope text**,
  including its public `haiku-vault-v3.` prefix. The sidecar never contains
  plaintext JSON.
- Keep redundancy in a separate `haiku-vault-v3-parity.` file. Import may
  reconstruct the envelope from that sidecar, but must still perform normal
  password derivation and AES-GCM authentication before JSON parsing.
- A SHA-256 binding is an accidental-corruption and content-binding check, not
  a MAC. The sidecar is not trusted; authenticated decryption is the final
  acceptance gate.

## V3 envelope

Text form:

```text
haiku-vault-v3.<canonical padded Base64(salt || IV || ciphertext || GCM tag)>
```

V3 derives a 32-byte key with PBKDF2-HMAC-SHA256 at 600,000 iterations through
asynchronous WebCrypto `SubtleCrypto`; the reader/writer fail closed if
`crypto.subtle` is unavailable. V3 requires at least 16 password characters.
The iteration count is fixed by v3 and is not a caller-controlled file
parameter. The older v1/v2 formats remain at their historical 120,000
iterations and are unchanged. The 600,000 setting adopts the current OWASP
Password Storage Cheat Sheet recommendation for PBKDF2-HMAC-SHA256 as a
new-format baseline; that is password-storage guidance, not a cryptographic
certification or a device-performance benchmark. Focused headless Chromium
acceptance completes the v3 envelope/sidecar scenario in roughly 2.5–3.1
seconds on this test runner, but this is not representative device calibration. Salt is
16 fresh CSPRNG bytes; IV is 12 fresh CSPRNG bytes; cipher is AES-256-GCM with
its 16-byte tag. [OWASP Password Storage
Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html),
reviewed 2026-11-17. The authenticated plaintext frame is:

| Offset | Length | Meaning |
|---:|---:|---|
| 0 | 4 | ASCII `HV3\0` |
| 4 | 1 | Codec: `0` = formatted UTF-8 JSON; `1` = one-member 7z/LZMA2 payload |
| 5 | 4 | Original JSON byte length, unsigned big-endian |
| 9 | remainder | JSON bytes or the codec-1 archive |

Codec 1 uses the same bounded single-member validation and decoder as v2. The
v3 magic is distinct and included in the GCM-protected frame. A decoder rejects
v1/v2 dispatch, unsupported codec IDs, noncanonical Base64 and over-limit
input before JSON acceptance. Maximum JSON is 16 MiB; maximum 7z payload is 32
MiB; the app currently caps a textual v3 envelope import at 64 MiB.

## Typed payload schemas and audio attachments

The v3 frame and cipher did not change for audio support. The existing
`typed-recovery-vault/1` JSON payload remains the default when there are no
attachments. `typed-recovery-vault/2` adds a strict `audioAttachments` array
beside the existing `items` array; historical arrays and schema `/1` still
parse. Each attachment carries a safe filename, detected audio MIME type, byte
length, SHA-256 content ID, Base64 bytes, and optional creator/source/license
notes. The digest is rechecked after GCM authentication. Attribution/rights
metadata are user-entered provenance, not a rights determination.

Only bounded local WAV, MP3, FLAC and audio Ogg (Vorbis/Opus) are accepted.
The current cap is eight attachments and 4 MiB total; MIME labels and filename
extensions are checked against content signatures. No media bytes are sent to a
network service, persisted in browser storage, or automatically played. A
user-requested extraction produces a plaintext download. While attachments are
present, the UI refuses v1/v2 and plaintext text export; the app also rejects
attachment payloads encrypted under v1/v2. Item-only compatibility import
helpers fail closed rather than silently dropping attachments. Audio bytes are
ordinary encrypted JSON data: v3 compression may not reduce them, and LT
sidecar duplication can increase the saved size substantially.

The owner clarified that koto audio is a test input only, not book content. A
candidate 30-second koto recording and its CC BY 3.0 provenance are recorded in
[`research/haiku-vault-audio-attachments-2026-11-17.md`](research/haiku-vault-audio-attachments-2026-11-17.md).
The test suite currently uses only synthetic Ogg-signature bytes; it does not
bundle or validate that public recording.

## Sidecar text and binary format

Text form:

```text
haiku-vault-v3-parity.<canonical padded Base64(binary sidecar)>
```

All integers are unsigned big-endian. Binary sidecar header is 56 bytes:

| Offset | Length | Meaning |
|---:|---:|---|
| 0 | 4 | ASCII `HV3P` |
| 4 | 1 | Sidecar format version `1` |
| 5 | 3 | Reserved; must be zero |
| 8 | 32 | SHA-256 of the complete UTF-8 v3 envelope text |
| 40 | 4 | Envelope text byte length |
| 44 | 4 | Source block size; exactly 65,536 bytes |
| 48 | 4 | Source block count `K = ceil(length / blockSize)` |
| 52 | 4 | Declared packet count `K + max(8, K)` |

Each packet record has an 8-byte record header followed by a body and 32-byte
packet digest:

| Record field | Length | Meaning |
|---|---:|---|
| packet ID | 4 | Increasing ID in `[0, packetCount)` |
| record length | 4 | Body plus 32-byte digest length |
| degree | 2 | Count of source indices; range `1..K` |
| source indices | `4 × degree` | Strictly increasing unique indices in `[0, K)` |
| payload | 65,536 | XOR of selected zero-padded source blocks |
| packet digest | 32 | SHA-256 of `degree || indices || payload` |

The first `K` packets are systematic degree-one source blocks. The remaining
`max(8,K)` packets use a robust-soliton LT degree distribution with `c=0.1`
and `delta=0.5`; packet index choices are made from a fresh CSPRNG-derived
32-bit seed. The seed is not required to decode because source indices are
stored in every record. The robust-soliton parameters and all limits are fixed
by this format version, not supplied by the file.

A damaged packet digest causes that record to be treated as an erasure. A
truncated final record is also omitted. Other malformed framing is rejected.
The peeling decoder must recover all blocks; the reconstructed envelope must
match the header SHA-256 and then independently pass AES-GCM authentication.
A SHA-256 mismatch, insufficient equations, invalid framing, wrong password or
tampered envelope is a hard failure; no partial records are imported.

## Limits and cost

- Block size: 64 KiB; maximum source blocks: 1,024.
- Packet count: `K + max(8,K)`, at most 2,048.
- Binary sidecar: at most 96 MiB; textual import: at most 128 MiB.
- Textual v3 envelope import: at most 64 MiB.
- Systematic source packets make the complete sidecar independently
  reconstructible, at the cost of duplicating the encrypted envelope plus LT
  redundancy. This intentionally trades sidecar size for simple, useful
  recovery. LT recovery is probabilistic when packet records are missing; the
  final SHA-256 and AES-GCM checks prevent accepting an incorrect reconstruction.
- The current UI requests two downloads (envelope and `.haikuvault-parity`).
  The user must keep both files together and verify that the browser saved both.
  Import accepts either the envelope or the sidecar; the sidecar path rebuilds
  the envelope before authenticated decryption.

## Compatibility and verification

V1 and v2 formats, magic, KDF, readers, compression settings and test vectors
are unchanged. V3 has its own `haiku-vault-v3.` prefix and `HV3\0` authenticated
frame; v1/v2 readers must reject it. `test/vaultfile-v3.test.ts` checks an
independent Node AES-GCM frame/vector, v3 round-trip, separate-sidecar recovery,
corrupt-packet erasure recovery, a deterministic fixture with 25% of packet
records omitted (including one systematic source), binding-hash failure,
wrong-password failure, codec-1 round-trip and version dispatch. The 25% case
is a recovery fixture, not a packet-loss guarantee; other erasure patterns can
leave the peeling decoder without enough equations. `test/recovery-vault-migration.test.ts`
checks the application import boundary for both the v3 envelope and parity
sidecar. `test/recovery-audio-attachments.test.ts` covers bounded audio shape,
provenance, hashes, and exact-byte envelope/sidecar recovery. `test/recovery-wallet-ui.test.tsx`
and `tests/recovery-wallet-browser.mjs` cover the paired browser downloads,
attachment import, explicit plaintext extraction, sidecar import, and
independent decryption path. The audio browser fixture is synthetic and is not
an actual music recording.
