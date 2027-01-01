# Small-Net Protocol Hosting & Engineering Guide: Titan, Spartan, Finger, Gopher, Gemini, and Smolmail

## 1. Executive Summary & Philosophy

The "Small-Net" (or "smol-net") represents a conscious movement away from the hyper-centralized, telemetry-saturated, JavaScript-heavy modern Web. In its place is a federation of minimalist, line-oriented, text-first network protocols designed for longevity, low resource overhead, extreme privacy, and sovereign self-hosting.

This guide provides an architectural comparison, protocol wire specification analysis, security review, and unified reference implementation guide for hosting the six pillars of small-net computing:

1. **Finger (RFC 1288)** — The original status and directory query protocol (Port 79).
2. **Gopher (RFC 1436)** — Hierarchical menu and document retrieval system (Port 70).
3. **Gemini (v0.16.1)** — TLS-mandated, Gemtext document protocol with Trust-On-First-Use (TOFU) certificates (Port 1965).
4. **Titan** — Solderpunk's bi-directional upload and editing extension for Gemini over TLS (Port 1965/1966).
5. **Spartan** — Michael Lazar's zero-TLS, minimalist input/output protocol designed for line-oriented and retro devices (Port 300).
6. **Smolmail (smolmail/1)** — Randogoth's zero-negotiation, single-seed asynchronous encrypted messaging spool over TCP (Port 1984).

---

## 2. Protocol Matrix & Technical Comparison

| Feature | Finger (RFC 1288) | Gopher (RFC 1436) | Gemini (v0.16.1) | Titan | Spartan | Smolmail (SPEC 5.1-5.3) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Default Port** | 79 | 70 | 1965 | 1965 / 1966 | 300 | 1984 |
| **Transport** | Plain TCP | Plain TCP | TLSv1.2+ mandatory | TLSv1.2+ mandatory | Plain TCP | Plain TCP (Optional TLS/Noise) |
| **Request Framing** | `<query>\r\n` | `<selector>\r\n` | `<URL>\r\n` ($\le 1024$ B) | `titan://...;size=...;mime=...\r\n<data>` | `<host> <path> <length>\r\n[data]` | Command-driven (`EHLO`, `AUTH`, `LIST`, `RECV`, `SEND`, `DELE`) |
| **Response Framing**| Raw text + close | Gophermap items + `.\r\n` | `<STATUS> <META>\r\n<BODY>` | `<STATUS> <META>\r\n` | `<STATUS> <META>\r\n<BODY>` | `<STATUS> <META>\r\n[BINARY]` |
| **Payload Upload** | None | Limited (CSO/Ph query) | None (Input query only) | Yes (`size=<N>` streaming bytes) | Yes (`<length>` streaming bytes) | Yes (`SEND <to> <size>\r\n<bytes>`) |
| **Default MIME** | `text/plain` | Item Type chars (`0`, `1`, `i`, `h`) | `text/gemini` | `text/gemini` or custom | `text/gemini` | Wire Envelope (`SMOL\x01...`) |
| **Auth Model** | None | None | TLS Client Certificates | Token or Client Cert | Custom / None | Ed25519 Challenge-Response |
| **Crypto Primitives**| None | None | TLS (ECDHE, AES-GCM, ChaCha20) | TLS | None | Ed25519, X25519, ChaCha20-Poly1305, HKDF |

---

## 3. Deep Protocol Analysis

### 3.1 Finger (RFC 1288)
Finger is the simplest possible text service:
```text
Client -> Connects on TCP port 79
Client -> Sends "\r\n" or "<username>\r\n"
Server -> Returns user directory, or user's .plan / .project text
Server -> Closes connection (FIN)
```
- **Security Considerations**: Finger historically suffered from user enumeration attacks. Sovereign implementations return public workstation cards and system status while filtering system accounts (`root`, `daemon`, `nobody`).

### 3.2 Gopher (RFC 1436)
Gopher models resources as menus (directories) and files:
```text
Client -> Connects on TCP port 70
Client -> Sends "<selector>\r\n" (e.g. "/\r\n" or "/notes.txt\r\n")
Server -> Transmits lines starting with item type characters:
          '0' : Text file
          '1' : Gopher submenu / directory
          'i' : Informational inline text (display string only)
          'h' : Web URL link
          '3' : Error condition
          Ends with ".\r\n"
Server -> Closes connection
```

### 3.3 Gemini (v0.16.1)
Gemini strikes a deliberate balance between Gopher's simplicity and the Web's capabilities:
- Every connection requires TLS.
- CA hierarchies are discarded in favor of **TOFU (Trust On First Use)**; self-signed domain certificates with long expiration dates are the norm.
- Zero cookies, zero headers, zero content negotiation.
- Request is limited to 1024 bytes.
- Response header is exactly 2-digit status code + space + meta + `\r\n`.

### 3.4 Titan (Upload Extension)
Titan allows writing and updating Gemini capsules directly without relying on SSH, FTP, or rsync:
```text
titan://<host>[:<port>]/<path>;size=<bytes>;mime=<mimetype>[;token=<token>]\r\n<raw_bytes>
```
- Client establishes a standard TLS connection.
- Client sends the Titan URI with semicolon-delimited parameters (`size`, `mime`, optional `token`).
- Client streams `size` bytes of raw payload.
- Server validates permissions and writes the file atomically, returning standard Gemini status `20 text/gemini`.

### 3.5 Spartan
Spartan addresses the critique that Gemini's mandatory TLS makes it too heavy for vintage microcomputers (Commodore, Amiga, CP/M, MS-DOS) and low-power IoT microcontrollers (ESP8266, RP2040):
```text
Client -> Connects on TCP port 300
Client -> Sends "<host> <path> <data_length>\r\n"
          If data_length > 0, client immediately streams data_length bytes.
Server -> Responds with:
          "<status_code> <meta>\r\n[body]"
          Status 2: Success (meta = MIME type)
          Status 3: Redirect (meta = target URL)
          Status 4: Client error (meta = error message)
          Status 5: Server error (meta = error message)
Server -> Closes connection
```

### 3.6 Smolmail (smolmail/1)
Smolmail provides asynchronous sovereign email for the small-net:
- A single 32-byte master seed generates all identity keys.
- **Birational Equivalence**: The recipient's 32-byte Ed25519 public key (their smolmail address) is converted directly to an X25519 public key via Montgomery curve mapping $u = (1+y)/(1-y) \pmod{2^{255}-19}$.
- **Sealing**: An ephemeral X25519 keypair computes an ECDH shared secret, deriving a ChaCha20-Poly1305 key via HKDF-SHA256 (`info="smolmail/1 seal"`).
- **Binding**: Sender Ed25519 signs `smolmail/1 msg || to || epk || head`, preventing re-addressing attacks.
- **Envelope Wire Format**: Padded to multiples of 1024 bytes up to 768 KiB cap.
- **Spool Protocol**: 5 operations over TCP (`EHLO`, `AUTH`, `LIST`, `RECV`, `SEND`, `DELE`).

---

## 4. Multi-Protocol Reference Architecture

The sovereign small-net suite (`tools/smallnet-server/`) organizes all services around a single shared content capsule:

```
tools/smallnet-server/
├── server.mjs          # Master multi-protocol daemon
├── finger.mjs          # RFC 1288 Finger engine
├── gopher.mjs          # RFC 1436 Gopher engine + dynamic Gophermaps
├── gemini.mjs          # Gemini TLS server with TOFU cert generation
├── titan.mjs           # Titan upload/editing engine over TLS
├── spartan.mjs         # Spartan protocol server (GET & POST)
├── capsule/            # Shared content repository
│   ├── index.gmi       # Shared root document
│   ├── about.gmi       # System & node architecture
│   ├── steven.gmi      # Steven Greeran portfolio card
│   └── plan.txt        # Finger .plan text
└── certs/              # Auto-generated sovereign EC certificates (prime256v1)
```

Running the full suite:
```bash
node tools/smallnet-server/server.mjs
```

---

## 5. Security & Hardening Checklist

1. **Path Traversal Shield**:
   All file selectors across Gopher, Gemini, Spartan, and Titan must be normalized using `path.normalize()` and stripped of leading `../` components, asserting `targetFile.startsWith(capsuleDir)`.
2. **Buffer Overflow & Resource Bounds**:
   - Request lines bounded to 1024 bytes (Gemini/Titan) or 4096 bytes (Spartan/Gopher).
   - Envelope sizes strictly capped at 768 KiB (`MAX_ENVELOPE = 768 * 1024`).
   - Frontmatter blocks strictly capped at 4 KiB with max 64 headers.
3. **Cryptographic Invariants**:
   - Small-order Montgomery $u$-coordinates ($\{0, 1, P-1\}$) rejected explicitly.
   - Decrypted padding bytes strictly verified to be zero (`\x00`).
   - ChaCha20-Poly1305 AAD strictly binds `MAGIC || ENVELOPE_VERSION || to || epk`.
