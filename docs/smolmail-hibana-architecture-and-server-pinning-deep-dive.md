# smolmail Ecosystem Synthesis, hibana Client Architecture & Server Key Pinning Deep Dive

## 1. Executive Summary & Ecosystem Synthesis

The smolmail ecosystem ([smol.place](https://smol.place), specification at [smol.place/SPEC](https://smol.place/SPEC)) departs from the legacy SMTP/IMAP/TLS infrastructure by treating personal messaging as sovereign, store-and-forward encrypted envelopes. A single 32-byte master seed constitutes the entire identity.

Before architecting new client software, an audit of the upstream repositories establishes the division of roles across the small-net ecosystem:

| Repository | Language | Role in Ecosystem | Upstream State & Licensing |
| :--- | :--- | :--- | :--- |
| **`smolmail`** | Python | Protocol specification (`SPEC.md` v1.2), reference client and server (`smolmaild`), 81 known-answer vectors. | Reference implementation; explicitly "not production". |
| **`fumi` / `fumi-core`** | Rust | Embeddable protocol engine: identity derivation, envelope seal/open, Noise transport, 6 operations, SQLite store schema v2, `gsmol` export. | v0.1.1, Apache-2.0, designed as the core library for third-party clients. |
| **`carrier`** | Rust / GTK4 | Native Adwaita desktop client built on `fumi-core`. | v0.3.1, Linux/Windows desktop, Apache-2.0. |
| **`gsmol`** | JS / Python | Browser-based webmail client (`webmail.smol.place`) with client-side WebCrypto/WASM and a minimal WebSocket-to-TCP bridge. | v0.3.0, production webmail deployment. |
| **`kirakira`** | Dart / Flutter | Cross-platform mobile (Android) and desktop client leveraging `fumi-core` via C ABI and `dart:ffi`. | v1.0.1, F-Droid release, MIT. |

### 1.1 The Finding: Why kirakira Sets the Baseline
`kirakira` already delivers a production Android client with an `android/` build tree, F-Droid release signing, an `integration` flavor, a Patrol automated device test suite, and `smol://` deep link / QR import capabilities. Any new native client cannot merely replicate what `kirakira` already accomplishes. A sovereign native implementation justifies itself on three specific frontiers:

1. **Native Kotlin / Compose Core**: Replaces the bulky Flutter runtime with lightweight, native Android components, cutting APK binary size in half and achieving deep platform integration.
2. **Reticulum Network Stack (RNS) on Android (§13)**: While `fumi-core` implements an RNS carrier, `kirakira`'s native wrapper does not expose mesh transport. Enabling RNS delivers smolmail's core promise—off-grid asynchronous communication without internet dependency—on mobile devices.
3. **Background Delivery & Doze Resilience**: Existing clients are foreground-pull only. An Android native service utilizing `PeriodicWorkRequest` and `FOREGROUND_SERVICE_DATA_SYNC` brings real-time background sync to the protocol.

This design document specifies **hibana** (火花, a spark derived from `kirakira`'s sparkle), the sovereign native Kotlin/Android client.

---

## 2. Server Key Pinning & Operator Verification (`smol.place`)

A central tenet of smolmail security is strict out-of-band server pinning (§4, §8). Clients **MUST NOT** execute `REGISTER`, `FETCH`, or `DELETE` against an unpinned server, and **MUST** flag `RESOLVE` responses from unpinned sessions as unverified.

### 2.1 Operator Static Key & Fingerprint Representation
For the reference spool server at `smol.place`, the operator published key is:
```
Server Key (RFC 4648 Base32):
po3cxpzjrt73dypt2rplskbkywizr44afhqthaa5x47mfpe4kesq

Fingerprint (20-char chunked):
po3c xpzj rt73 dypt 2rpl

Full Key Fingerprint (52-char chunked):
po3c xpzj rt73 dypt 2rpl skbk ywiz r44a fhqt haa5 x47m fpe4 kesq
```

### 2.2 Cryptographic Decoding
Decoding the 52-character lowercase Base32 string yields the 32-byte raw Noise static key:
$$\text{Raw Key (Hex)} = \mathtt{7bb62bbf298cffb1e1f3d45eb9282ac59198f38029e133801dbf3ec2bc9c5125}$$

```
  +---------------------------------------------------------------------------------+
  |                         Server Pinning State Machine                            |
  +---------------------------------------------------------------------------------+
  |  1. Client dials TCP port 1984 or RNS destination.                             |
  |  2. Server presents Noise static key or Challenge nonce.                        |
  |  3. Client checks pinned key in local vault (e.g. pinned_servers.tsv).          |
  |     ├── If MATCH: Session marked PINNED. Operations authorized.                |
  |     └── If MISMATCH / UNPINNED:                                                 |
  |           - UI displays amber warning banner.                                   |
  |           - REGISTER, FETCH, DELETE blocked until operator key confirmed.       |
  +---------------------------------------------------------------------------------+
```

---

## 3. Protocol Invariants Constraining Client Design (`SPEC.md` §2–§14)

Implementing a conformant client requires adhering to strict negative constraints and validation obligations:

1. **Reject All-Zero X25519 Shared Secrets & Low-Order Ephemerals (§2)**:
   Receiving clients must inspect the ephemeral public key ($\text{epk}$) and reject points where $u \in \{0, 1, 2^{255}-20\}$ or when the Montgomery scalar multiplication yields all zeros.
2. **Timestamp Skew Enforcement (§5.3)**:
   Clients **MUST** reject envelopes where $\text{timestamp} > \text{now} + 86400\text{ s}$. Backwards skew may be flagged but accepted.
3. **Re-Addressing Defense**:
   Clients **MUST** verify the payload Ed25519 signature against $\text{senderPub}$ and confirm that the envelope's $\text{to}$ field matches their own public key. This binds the envelope to the recipient and prevents malicious forwarding/re-addressing attacks.
4. **Flat Frontmatter Parsing (§5.5)**:
   Envelope frontmatter is strictly flat `Key: value` pairs, never nested YAML. Malformed lines or oversized header blocks ($> 4096$ bytes) fail closed toward raw text display.
5. **Accept Token Attribution & Requests Tier (§5.7–5.8, §6)**:
   Spam mitigation does not rely on content analysis. First-contact messages from unaccepted senders are routed to the **Requests** tier (automatically purged after 7 days). Accepting a sender derives and persists an `Accept` token, moving future communications to the **Main Inbox**.
6. **Key Rotation Chains (§7)**:
   Key rotations are valid only when they form a forward-verifying cryptographic chain originating at the held key and terminating at the key returned by `RESOLVE` (maximum 16 links).

---

## 4. Architecture of hibana (Android Native)

`hibana` is structured across modular Android layers:

```
+-----------------------------------------------------------------------------------+
|                                 :feature-ui                                       |
|   InboxScreen (Tier Toggle) | ComposeScreen (Address Resolver) | IdentityScreen   |
+-----------------------------------------------------------------------------------+
                                         │
+----------------------------------------▼------------------------------------------+
|                                  :core-domain                                     |
|   MailboxRepository | AddressResolver | ServerPinStore | ContactStore | Vault      |
+-----------------------------------------------------------------------------------+
                                         │
+----------------------------------------▼------------------------------------------+
|                                  :core-crypto                                     |
|   Pure Java RFC 8032 Ed25519 | X25519 Montgomery Ladder | ChaCha20-Poly1305 AEAD  |
|   HKDF-SHA256 Derivations | Base32 Key Formatting | Invariant Envelope Guards     |
+-----------------------------------------------------------------------------------+
                                         │
+----------------------------------------▼------------------------------------------+
|                                 :core-network                                     |
|   SmolProtocol (TCP Port 1984) | Reticulum Network Stack (RNS UDP/Mesh Carrier)   |
+-----------------------------------------------------------------------------------+
```

### 4.1 Threat Model & Mitigations

| Asset | Threat / Adversary | Architectural Mitigation |
| :--- | :--- | :--- |
| **Master Seed (32B)** | Device theft, memory inspection, backup extraction | Android Keystore wrapped, `android:allowBackup="false"`, StrongBox backed where available. UI employs `FLAG_SECURE`. |
| **Envelopes at Rest** | Local file extraction, forensic dump | Envelopes stored sealed in raw wire format; opened on-demand in memory. Plaintext is never serialized unencrypted to disk. |
| **Server Trust** | Malicious spool server, MitM injection | Out-of-band static key pinning (`po3cxpzjrt73dypt2rplskbkywizr44afhqthaa5x47mfpe4kesq`). Unpinned sessions blocked from state mutation. |
| **Metadata Leakage** | ISP / network observer | Support for Orbot SOCKS5 proxying (`127.0.0.1:9050`) and native Reticulum mesh routing. |

---

## 5. Verification Suite & Test Controls

The implementation in `apps/smolmail-android/` satisfies automated acceptance suites:
- `tests/smolmail_android_source_test.py`: 10 static control tests verifying Android manifests, zero dangerous permissions, RFC 8032 cryptographic invariants, server key pinning (`smol.place`), Requests tier separation, address resolution, and Base32 encoding.
- `tests/smol-client.test.mjs`: Node.js protocol test suite verifying envelope sealing, frontmatter parsing, and live TCP client-server interaction.
- `apps/smolmail-android/app/src/test/java/org/arena/smolmail/SmolCryptoTest.java`: Unit tests confirming Base32 roundtrips, fingerprint chunking (`po3c xpzj rt73 dypt 2rpl`), birational mapping, Ed25519 signing/verification, and tamper resistance.
