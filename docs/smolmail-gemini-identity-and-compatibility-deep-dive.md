# smolmail & Gemini: Identity Architecture, Address Resolution & Key Compatibility Deep Dive

## 1. Executive Summary & Small-Net Invariants

In the modern small-net ecosystem (Gemini, Titan, Spartan, Gopher, and smolmail), sovereign cryptography replaces Certificate Authority (CA) hierarchies and centralized user directories. Two distinct trust models dominate:

1. **Gemini TOFU (Trust-On-First-Use)**: Relies on TLS 1.2/1.3 client and server certificates. Identity is established by pinning the SHA-256 fingerprint of the self-signed X.509 DER leaf certificate upon initial contact.
2. **smolmail (smolmail/1, smol.place/SPEC)**: Rejects certificates, expiration dates, and transport negotiation entirely. Identity is a single, sovereign 32-byte master seed ($S$). The user's address *is* the Ed25519 public key (or a cryptographic mapping thereof). Sealed envelopes are encrypted end-to-end client-side using ephemeral X25519 key agreements and ChaCha20-Poly1305 AEAD before transmission to blind spool servers.

When interoperating across smolmail implementations (`bunshin`, `kirakira`, `gsmol`, `fumi`, and sovereign Android clients) and Gemini capsule hosts, subtle discrepancies in key derivation, signature computation, and address routing can cause servers to reject client keys or fail authentication. This deep dive documents the cryptographic root causes, address resolution specifications, and compatibility requirements.

---

## 2. Root Cause Analysis: Why Pinned Servers Reject Client Keys

A common failure mode observed when sovereign clients connect to smolmail servers (`100 CHALLENGE` followed by `AUTH <address> <sig>`) or Gemini hosts is authentication rejection (`401 Unauthorized: signature mismatch` or unrecognized key). Three distinct cryptographic defects account for these failures:

```
+----------------------------------------------------------------------------------------------------+
|                                      Ed25519 Root Cause Breakdown                                  |
+------------------------------------+---------------------------------------------------------------+
| Cryptographic Flaw                 | Consequence & Wire Impact                                     |
+------------------------------------+---------------------------------------------------------------+
| 1. Montgomery vs Edwards Point     | Inverting Montgomery u -> Edwards y via (u-1)/(u+1) mod P    |
|    Sign Recovery Failure           | drops the sign bit of x. For ~50% of seeds where x is odd,    |
|                                    | the derived public key is negated (-A), producing a mismatch. |
+------------------------------------+---------------------------------------------------------------+
| 2. Nonce Clamping in Signing       | Clamping r = H(prefix || M) mod L modifies r (clears bits     |
|    (Invalid R = r * B computation) | 0..2, sets bit 254). In RFC 8032, r is NOT clamped. S * B     |
|                                    | fails to equal R + k * A on standard server verifiers.        |
+------------------------------------+---------------------------------------------------------------+
| 3. Transport Pinning Mismatch      | TCP servers pin Noise static keys or challenge-response       |
|    (Noise vs TOFU vs Challenge)    | signatures, while Gemini hosts pin TLS X.509 fingerprints.    |
|                                    | Sending an Ed25519 raw key to an X.509 endpoint fails.        |
+------------------------------------+---------------------------------------------------------------+
```

### 2.1 The Edwards25519 Twisted Curve Equation
Ed25519 operates on the twisted Edwards curve over field prime $P = 2^{255} - 19$:
$$-x^2 + y^2 = 1 + d x^2 y^2 \pmod P$$
where $d = -121665 \cdot 121666^{-1} \pmod P$.

The standard base point $B = (x_B, y_B)$ is:
$$y_B = 4 \cdot 5^{-1} \pmod P$$
$$x_B = \sqrt{\frac{y_B^2 - 1}{d y_B^2 + 1}} \pmod P \quad (\text{with } x_B \text{ even})$$

### 2.2 Public Key Derivation (RFC 8032 §5.1.5)
From master seed $S$:
1. Compute $H = \text{SHA-512}(S)$.
2. Take first 32 bytes $h[0..31]$, clamp bits:
   $$a[0] \mathrel{\&}= 248, \quad a[31] \mathrel{\&}= 127, \quad a[31] \mathrel{|}= 64$$
3. Compute point scalar multiplication on Edwards curve:
   $$A = a \cdot B = (x_A, y_A)$$
4. Encode point as 32 bytes:
   Little-endian representation of $y_A$ with the highest bit (bit 255) set to 1 if $x_A$ is odd, or 0 if $x_A$ is even.

*Failure Mechanism*: Naive implementations attempt to reuse X25519 Montgomery ladders ($u = (1+y)/(1-y)$) to compute $u(a \cdot B)$ and invert back to $y = (u-1)/(u+1) \pmod P$. Because Montgomery ladders only track the $u$-coordinate, the sign of $x$ is lost. Half of all generated keys derive the incorrect point, causing pinned servers to fail to recognize the key.

### 2.3 RFC 8032 Signature Generation & Verification
Given message $M$ and challenge nonce $N_s$:
1. $r = \text{SHA-512}(\text{prefix} \parallel M) \pmod L$, where $L = 2^{252} + 27742317777372353535851937790883648493$.
2. Compute $R = r \cdot B = (x_R, y_R)$. Encode $R$ with its sign bit into 32 bytes.
3. Compute $k = \text{SHA-512}(R \parallel A \parallel M) \pmod L$.
4. Compute $S = (r + k \cdot a) \pmod L$. Encode $S$ into 32 little-endian bytes.
5. Signature is $64$ bytes: $\text{sig} = R \parallel S$.

*Verification Equation*:
$$S \cdot B \stackrel{?}{=} R + k \cdot A$$

In RFC 8032, $r$ is reduced modulo $L$ directly without clamping. Clamping $r$ alters the scalar, causing $R \neq r \cdot B$ and resulting in immediate signature rejection by Node.js `crypto.verify`, Rust `ed25519-dalek` (used in `bunshin` and `fumi-core`), and Python `cryptography`.

---

## 3. Server Trust & Pinning Models Across Carriers

Small-net messaging operates across three primary transport carriers, each with its own authentication and pinning semantics:

| Carrier | Carrier Architecture | Identity & Pinning Mechanism | Trust Model |
| :--- | :--- | :--- | :--- |
| **TCP Spool (smolmail)** | Direct TCP connection to Port 1984. | Challenge-response: Server emits random nonce $N_s$; client responds with `AUTH <address> <sig>`. Noise static key pinned out of band. | Blind Spool: Server cannot decrypt envelopes; authenticates mailbox ownership for retrieval. |
| **Gemini / Titan (TLS)** | TLS 1.2/1.3 session over Port 1965. | Client Certificate: Self-signed X.509 certificate presented during TLS handshake. Server pins certificate SHA-256 fingerprint. | TOFU: Certificate fingerprint pinned on first use. Protects transport channel; capsule sees Gemtext plaintext. |
| **Reticulum Mesh (RNS)** | Radio / packet mesh network. | Destination Hash: Public key hash *is* the wire destination. No external CA or DNS required. | Zero Pinning: Address and identity are the same 64 bytes. If it routes, it authenticates. |

---

## 4. Address Resolution vs. Fingerprint Routing

In smolmail, raw identity keys are 64-character hexadecimal strings (32 raw bytes). For human interaction, clients must support flexible address resolution rather than requiring raw fingerprints in compose dialogs.

### 4.1 Supported Address Formats

1. **Direct Hex Fingerprint**:
   `8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394`
   Direct 32-byte Ed25519 public key. Dispatches to configured default spool host.
2. **Explicit Fingerprint with Destination Host**:
   `8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394@bunshin.smol.place:1984`
   Extracts recipient public key and routes direct TCP delivery to the specified host and port.
3. **Local Contact Alias**:
   `alice`, `bob`, `team`
   Maps to local contacts database (`contacts.tsv` or local storage) containing alias, 64-hex public key, and host.
4. **Friendly Domain Address**:
   `user@domain.tld` (e.g. `randogoth@smol.place`)
   Resolved via Gemini capsule directory, finger protocol, or local alias directory.

### 4.2 Cross-Protocol Discovery over Gemini & Finger
A Gemini capsule hosting a smolmail identity exposes public key resolution via:
- **Gemini Well-Known**:
  `gemini://host/.well-known/smolmail?user=<username>`
  Returns `text/gemini` containing the 64-hex public key and spool port.
- **Finger Protocol (RFC 1288, Port 79)**:
  `finger username@host`
  Returns user `.plan` containing smolmail public key fingerprint block:
  ```
  smolmail: 8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394@spool.smol.place:1984
  ```

---

## 5. Small-Net Ecosystem Compatibility Matrix

The smolmail ecosystem features multiple interoperable clients, servers, and gateways:

```
                          +------------------------+
                          |   bunshin Server       |
                          |   (Rust, TCP & RNS)    |
                          +-----------+------------+
                                      |
         +----------------------------+----------------------------+
         |                            |                            |
         v                            v                            v
+-----------------+          +-----------------+          +-----------------+
| kirakira Client |          | gsmol Client    |          | smolmail-android|
| (Flutter/Rust)  |          | (JS/WebSocket)  |          | (Sovereign APK) |
+-----------------+          +-----------------+          +-----------------+
         |                            |                            |
         +----------------------------+----------------------------+
                                      |
                                      v
                          +------------------------+
                          | Gemini / Capsule Host  |
                          | (Identity & Discovery) |
                          +------------------------+
```

### 5.1 Server Implementations
- **`bunshin` (Rust)**: The production smolmail spool server. Supports concurrent dual-carrier operation: direct TCP (Port 1984) and Reticulum Network Stack (RNS) radio mesh. Strictly enforces RFC 8032 Ed25519 signature verification on `AUTH` commands.
- **`tools/smallnet-server` (JavaScript)**: Multi-protocol server suite hosting Gemini (1965), Titan (1965), Spartan (300), Gopher (70), Finger (79), and smolmail spool (1984).

### 5.2 Client Implementations
- **`kirakira` (Flutter/Rust)**: Cross-platform mobile (Android APK via F-Droid) and desktop client based on `fumi-core`. Features sovereign 32-byte seed backup, envelope decapsulation, and background spool sync.
- **`gsmol` (JS/Python)**: Webmail-style browser client utilizing a lightweight WebSocket-to-TCP bridge. Renders frontmatter headers, verifies Ed25519 signatures, and decapsulates envelopes in pure WebAssembly/JavaScript.
- **`fumi` / `carrier` (Rust)**: Terminal client (`fumi`) and Adwaita GTK4 desktop client (`carrier`) powered by `fumi-core`.
- **`apps/smolmail-android`**: Sovereign Android native client implementing single-seed identity generation, master seed import/export, address resolution, and challenge-response authentication.

### 5.3 Gateway & Microblogging Services
- **`pneumatube` (Python/Rust)**: Bidirectional SMTP bridge converting standard email into smolmail sealed envelopes and vice-versa.
- **`smolboid` (Rust)**: Decentralized microblogging engine publishing cryptographically signed `twtxt` feeds over smolmail spools.

---

## 6. Implementation Summary & Verifications

The Android smolmail client and protocol test suite incorporate:
1. Pure Java RFC 8032 Ed25519 Twisted Edwards curve arithmetic ($x^2 + y^2 = 1 + d x^2 y^2$) guaranteeing public key sign bit preservation ($A = a \cdot B$) and valid signature generation ($S = r + k \cdot a \pmod L$).
2. Sovereign identity management: Generating fresh 32-byte master seeds, importing existing seeds from hex, and exporting seeds for cross-client backup.
3. Address resolution: Composing to aliases, `user@host`, `hex@host`, or raw 64-hex fingerprints with target host routing.
4. Acceptance test suite (`tests/smolmail_android_source_test.py` and `tests/smol-client.test.mjs`) validating cryptographic invariants, protocol framing, and CI workflow constraints.
