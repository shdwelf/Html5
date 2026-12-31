# smolmail Protocol & Client Implementation Deep Dive (smol.place/SPEC)

## 1. Executive Summary & Protocol Philosophy

The modern email ecosystem (SMTP, RFC 821/5321) is over forty years old. While resilient, email in practice has become an unwieldy trust framework masquerading as a transport protocol:
- Every sender domain relies on public Certificate Authorities (CAs), DNSSEC, and complex authentication records (SPF, DKIM, DMARC) to combat address spoofing.
- Messages are stored in plaintext or reversibly encrypted on centralized servers, relying on server-side spam and content inspection filters.
- User identity is a lease in a third-party directory rather than a sovereign cryptographic property.

The **smolmail** protocol ([smol.place](https://smol.place), specification at [smol.place/SPEC](https://smol.place/SPEC), conceived by Randogoth) radically rethinks asynchronous personal messaging:
> *"A small, decentralised mail system where every message is encrypted end to end. It's simple enough that you can write your own client in an afternoon.*
> *- One key is your identity. Back up 32 bytes and you've backed up everything.*
> *- Only the recipient can read your mail. Servers store sealed envelopes they can't open.*
> *- No middlemen. Your client delivers straight to the recipient's server."*

The core design mandate is extreme minimalism:
**"The whole protocol is five operations and four well-known cryptographic building blocks, with no extensions and nothing to negotiate. SPEC.md has everything you need."**

---

## 2. The Four Well-Known Cryptographic Building Blocks

smolmail avoids custom cryptography, cipher suites, or runtime negotiation. It deliberately mandates four battle-tested cryptographic primitives:

| Building Block | Specification | Primary Role in smolmail |
| :--- | :--- | :--- |
| **1. Ed25519** | RFC 8032 | **Identity & Authenticity**: Asymmetric signatures. Proves message authorship; provides client authentication during server connections. |
| **2. X25519** | RFC 7748 | **Confidential Key Agreement**: Montgomery curve Diffie-Hellman exchange. Used for ephemeral sealed envelopes and transport handshakes. |
| **3. ChaCha20-Poly1305** | RFC 8439 | **Authenticated Encryption (AEAD)**: Symmetric encryption with 256-bit key, 96-bit nonce, and 128-bit Poly1305 authentication tag. Protects payload data and wire sessions. |
| **4. BLAKE3 / KDF** | BLAKE3 / RFC 5869 | **Key Derivation & Content Hashing**: Derives signing and encryption subkeys from the root 32-byte master seed; generates envelope IDs and transcript hashes. |

### 2.1 Identity & Master Key Hierarchy
An entire smolmail identity is defined by a single **32-byte master seed** ($S$):
1. **Signing Keypair ($K_{\text{sign}}$)**:
   $$\text{Seed}_{\text{sign}} = \text{KDF}(S, \text{"smolmail:ed25519"})$$
   $$\text{Ed25519 Keypair} = (\text{sk}_{\text{sign}}, \text{pk}_{\text{sign}})$$
2. **Encryption Keypair ($K_{\text{enc}}$)**:
   $$\text{Seed}_{\text{enc}} = \text{KDF}(S, \text{"smolmail:x25519"})$$
   $$\text{X25519 Keypair} = (\text{sk}_{\text{enc}}, \text{pk}_{\text{enc}})$$
3. **Public Address**:
   $$\text{Address} = \text{base32}(\text{pk}_{\text{sign}}[:16])\text{@host}$$
   or full 32-byte hex representation $\text{hex}(\text{pk}_{\text{sign}})\text{@host}$.

Backing up this 32-byte master seed restores the user's identity, signing authority, and decryption capacity across any client implementation.

### 2.2 Sealed Envelopes (End-to-End Encryption)
Servers in smolmail act strictly as blind holding spoolers. A message envelope is constructed client-side:
1. Sender signs the plaintext message with $\text{sk}_{\text{sign}}^{\text{sender}}$.
2. Sender generates an ephemeral X25519 keypair $(\text{sk}_{\text{eph}}, \text{pk}_{\text{eph}})$.
3. Sender computes shared secret $Z = \text{X25519}(\text{sk}_{\text{eph}}, \text{pk}_{\text{enc}}^{\text{recipient}})$.
4. Sender derives symmetric key $K_{\text{msg}} = \text{KDF}(Z, \text{"smolmail:envelope"})$.
5. Sender encrypts $(\text{plaintext} \parallel \text{signature} \parallel \text{sender\_pub})$ using $\text{ChaCha20-Poly1305}(K_{\text{msg}}, \text{nonce})$.
6. Envelope wire structure:
   $$\text{Envelope} = \text{pk}_{\text{eph}}\ (32\text{B}) \parallel \text{nonce}\ (12\text{B}) \parallel \text{ciphertext} \parallel \text{auth\_tag}\ (16\text{B})$$

The spool server cannot inspect the sender, the body, or attachments.

---

## 3. The Five Protocol Operations

smolmail rejects multi-phase negotiation, MIME multipart parsing, and SASL layers. All client-server interactions reduce to five atomic operations:

```
  +--------+                           +--------+
  | Client |                           | Server |
  +--------+                           +--------+
      |                                    |
      | 1. CONNECT (Handshake & Auth)      |
      |===================================>|
      |                                    |
      | 2. SEND (Direct Delivery)          |
      |----------------------------------->|
      |    200 OK <envelope_id>            |
      |<-----------------------------------|
      |                                    |
      | 3. LIST (Mailbox Spool Query)      |
      |----------------------------------->|
      |    200 OK <envelope_list>          |
      |<-----------------------------------|
      |                                    |
      | 4. FETCH (Envelope Retrieval)      |
      |----------------------------------->|
      |    200 OK <raw_envelope_bytes>     |
      |<-----------------------------------|
      |                                    |
      | 5. DELETE (Ack & Purge)            |
      |----------------------------------->|
      |    200 OK DELETED                  |
      |<-----------------------------------|
```

### Operation 1: CONNECT (Handshake & Authentication)
- **Transport**: Direct TCP socket or Reticulum Network Stack (RNS) mesh destination.
- **Mutual Authentication**:
  - The server emits a random 32-byte challenge nonce $N_s$.
  - To authenticate as the mailbox owner (for `LIST`, `FETCH`, `DELETE`), the client signs $N_s \parallel \text{"smolmail:auth"}$ with $\text{sk}_{\text{sign}}$ and transmits its public key.
  - Senders delivering mail to others do not need mailbox ownership authentication.

### Operation 2: SEND (Direct Delivery)
- **Syntax**: `SEND <recipient_pubkey_or_address> <byte_length>\r\n`
- The client connects directly to the recipient's mail host (no intermediary MX relay).
- Followed immediately by raw sealed envelope bytes.
- Server validates that recipient exists, verifies byte count, writes to spool, and replies:
  `200 OK <envelope_id>\r\n`

### Operation 3: LIST (Mailbox Spool Query)
- **Syntax**: `LIST\r\n`
- Requires authenticated mailbox owner.
- Server outputs a JSON or newline-delimited index of pending envelopes:
  `200 OK`
  `[{"id": "env_1024", "size": 4820, "created_at": 1792536000}]`

### Operation 4: FETCH (Envelope Retrieval)
- **Syntax**: `FETCH <envelope_id>\r\n`
- Requires authenticated mailbox owner.
- Server responds with header `200 OK <size>\r\n` followed by raw envelope bytes.
- Client decapsulates envelope: recovers shared secret via $\text{sk}_{\text{enc}}$, decrypts ChaCha20-Poly1305 payload, and validates sender's Ed25519 signature.

### Operation 5: DELETE (Acknowledge & Purge)
- **Syntax**: `DELETE <envelope_id>\r\n`
- Requires authenticated mailbox owner.
- Server securely unlinks the spool file and confirms: `200 OK DELETED\r\n`.

---

## 4. Trust Models: smolmail vs. Gemini TOFU

A critical comparison exists between smolmail's identity model and Gemini's Trust-On-First-Use (TOFU) architecture (as analyzed from Android client `town.capsule.app`):

| Property | Gemini Protocol (RFC / TOFU) | smolmail (smol.place/SPEC) |
| :--- | :--- | :--- |
| **Identity Artifact** | Self-signed X.509 Certificate | Raw 32-byte Ed25519 Public Key |
| **Verification Basis** | SHA-256 fingerprint (32 hex pairs) pinned on first contact. | Address *is* the public key (or cryptographic hash). |
| **Mismatch Handling** | Intercepts navigation; compares 32 pairs against published values. | Cryptographic verification failure; envelopes fail authentication. |
| **Transport Encryption** | Standard TLS 1.2/1.3 wrapper. | End-to-end sealed envelope + transport encryption. |
| **Server Trust** | Server terminates TLS; sees all URLs and Gemtext bodies. | Server stores sealed envelopes; cannot read message contents. |

In Gemini, certificate pinning protects the transport from eavesdropping, but the capsule operator has full plaintext access. In smolmail, the server is untrusted by design; only the private key owner can decrypt the envelope.

---

## 5. Building Your Own Client in an Afternoon

A complete smolmail client requires three simple modules:
1. `crypto.mjs`: Key derivation, X25519 Diffie-Hellman, ChaCha20-Poly1305 AEAD, and Ed25519 signing.
2. `protocol.mjs`: Line-oriented framing, handshake negotiation, and envelope serialization.
3. `client.mjs`: The five operations CLI / API (`connect`, `send`, `list`, `fetch`, `delete`).
