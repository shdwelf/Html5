# Smolmail for Android (smolmail/1)

Sovereign Android client for the **smolmail** protocol (SPEC 5.1–5.3), implementing zero-negotiation, single-seed asynchronous encrypted messaging for the small-net.

## Cryptographic Architecture (SPEC 5.1–5.3)

- **Single Master Seed**: A 32-byte Ed25519 identity key (`masterSeed`) generates all subkeys.
- **Birational Equivalence**: The recipient's 32-byte Ed25519 public key (their public address) is mapped directly to a Montgomery Curve25519 point:
  $$u = (1 + y) / (1 - y) \pmod{2^{255} - 19}$$
- **Key Agreement**: Ephemeral X25519 keypair computes an ECDH shared secret with recipient's Montgomery point.
- **Key Derivation**: HKDF-SHA256 with `salt = epk || recipient_identity`, `info = "smolmail/1 seal"`.
- **Zero-Nonce AEAD**: ChaCha20-Poly1305 with 12 zero-bytes nonce (`b"\x00" * 12`), safe because ephemeral key is strictly single-use per message.
- **Authenticated Additional Data (AAD)**: `MAGIC[4] || ENVELOPE_VERSION[1] || recipient[32] || epk[32]`.
- **Signature Context Binding**: Sender Ed25519 signs `smolmail/1 msg || to || epk || head`, preventing re-addressing attacks.
- **Padding & Bounds**: Envelope total size is padded to multiples of 1024 bytes (`PAD_TO = 1024`), capped at 768 KiB (`MAX_ENVELOPE = 768 * 1024`).
- **RFC 822 Frontmatter**: Metadata block delimited by `---\n` ($\le 4096$ bytes, max 64 headers).

## Features

- 📬 **Inbox**: Spool sync and offline storage of decrypted, signature-verified messages.
- ✉️ **Compose**: Hex address validation, RFC 822 frontmatter injection, envelope sealing, and direct spool dispatch.
- 🔑 **Identity Management**: Master seed backup, public key address export, and spool server configuration (host and port).
- 🔒 **Zero Telemetry**: No tracking, no background analytics, `allowBackup=false`, only `INTERNET` permission for spool sync.
