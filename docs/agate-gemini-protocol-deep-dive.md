# Agate and the Gemini Protocol: Technical Deep Dive & Wiki in a Jar Architecture

## Executive Summary & Provenance

**Target Repository:** [`https://github.com/mbrubeck/agate`](https://github.com/mbrubeck/agate)  
**Author:** Matt Brubeck (`mbrubeck`)  
**Implementation Language:** Rust (edition 2021, `#![forbid(unsafe_code)]`)  
**Primary Purpose:** High-performance, asynchronous, static-file server for the Gemini hypertext protocol (`gemini://`)  
**License:** Dual-licensed under Apache 2.0 / MIT (tests under GPLv3+)  

This document provides a comprehensive technical investigation of `mbrubeck/agate`, the formal Gemini protocol specification (§1–§5), its line-oriented Gemtext presentation format (`text/gemini`), and the architectural engineering required to create a Gemini protocol edition of **Wiki in a Jar** (`gemini.wiki.in.a.jar`).

---

## 1. The Gemini Protocol Specification (§1–§5)

The Gemini protocol is an Internet application-layer protocol initiated in 2019 by Solderpunk. Positioned intentionally between Gopher (RFC 1436) and HTTP (RFC 7230–7235), Gemini delivers a privacy-first, line-oriented hypertext document space that strictly prevents user tracking, eliminates heavy client-side execution (no JavaScript, CSS, cookies, or DOM manipulation), and mandates modern cryptographic transport.

### 1.1. Transport Layer & Cryptographic Security (§1)
* **Default Port:** TCP port `1965` (recalling the year Project Gemini flew its first crewed mission).
* **Mandatory Transport Layer Security (TLS):** Plaintext TCP connections are prohibited. All Gemini transactions must occur over TLS (mandating TLSv1.2 and TLSv1.3).
* **Server Name Indication (SNI):** Clients must send the SNI extension during the TLS handshake, enabling multi-tenant virtual hosting on a single IP.
* **Trust On First Use (TOFU) & Long-Lived Certificates:** Unlike the Web PKI model reliant on centralized Certificate Authorities (CAs), Gemini prioritizes client-side TOFU certificate validation. Self-signed X.509 certificates are standard practice, frequently generated with century-scale expiration dates (e.g., year 4096).
* **Client Certificates for Stateful Sessions:** In place of cookies, HTTP headers, or URL session tokens, Gemini supports transient or persistent self-signed client certificates. A client certificate provides a persistent cryptographic identity across requests without leaking ambient tracking metadata across domains.

### 1.2. Transaction Lifecycle (§2)
Gemini transactions are strictly atomic, non-pipelined, and short-lived:
1. **Connection Setup:** Client opens a TCP connection to port 1965 and completes the TLS handshake with SNI.
2. **Request:** Client transmits a single URL string followed by CRLF (`\r\n`):
   ```text
   gemini://example.org/path/to/resource.gmi\r\n
   ```
   * Maximum request length: **1024 bytes** (plus 2 bytes for CRLF).
   * URL must be absolute and specify the `gemini://` scheme.
   * Userinfo (`user:pass@`) and URI fragment identifiers (`#section`) are strictly disallowed in request URLs (servers must reject them with status `59 BAD REQUEST`).
3. **Response Header:** The server transmits a two-digit status code, a single space (`U+0020`), a meta string (up to 1024 bytes), and CRLF:
   ```text
   <STATUS> <META>\r\n
   ```
4. **Response Body:** If the status code begins with `2` (SUCCESS), the response body is transmitted immediately after the header CRLF. No chunked transfer encoding, compression framing, or multi-part boundaries exist; raw payload octets stream directly to the TLS socket.
5. **Connection Termination:** The server terminates the transaction by initiating a clean TLS closure and closing the underlying TCP socket.

### 1.3. Two-Digit Status Codes (§3)
Status codes consist of exactly two decimal digits:

| Code Range | Category | Description & `<META>` Usage |
| :--- | :--- | :--- |
| **`1x`** | **INPUT** | Client prompt required. `<META>` is prompt text to present to user. |
| `10` | Input | General input string requested. Response URL re-requested with `?query`. |
| `11` | Sensitive Input | Sensitive/passphrase input requested (client must mask input). |
| **`2x`** | **SUCCESS** | Resource found. `<META>` is the MIME media type (e.g., `text/gemini; charset=utf-8`). |
| `20` | Success | Normal response body follows. |
| **`3x`** | **REDIRECT** | Redirection. `<META>` is the new target URL. |
| `30` | Temporary Redirect | Temporary redirect (cache duration undefined). |
| `31` | Permanent Redirect | Permanent redirect (clients should update bookmarks). |
| **`4x`** | **TEMPORARY FAILURE** | Temporary server or upstream error; client may retry. |
| `40` | Temporary Failure | General temporary failure. |
| `41` | Server Unavailable | Server overloaded or down for maintenance. |
| `42` | CGI Error | Dynamic backend execution failed. |
| `43` | Proxy Error | Upstream proxy error. |
| `44` | Slow Down | Rate limiting triggered; `<META>` indicates wait duration in seconds. |
| **`5x`** | **PERMANENT FAILURE** | Permanent error; client should not retry without modification. |
| `50` | Permanent Failure | General permanent failure. |
| `51` | Not Found | Requested resource does not exist. |
| `52` | Gone | Resource deleted or hidden dotfile access rejected. |
| `53` | Proxy Request Refused | Server refuses to act as an open proxy for foreign hosts. |
| `59` | Bad Request | Malformed URL, missing host, or fragment/userinfo present. |
| **`6x`** | **CLIENT CERTIFICATE** | Client certificate required for access. |
| `60` | Client Certificate Required | Any valid client certificate accepted. |
| `61` | Certificate Not Authorized | Certificate provided is not authorized for this resource. |
| `62` | Certificate Not Valid | Certificate expired, not yet valid, or corrupt. |

---

## 2. Gemtext Document Specification (`text/gemini`) (§5)

Gemtext is a line-oriented, text-first presentation format designed for reader autonomy. Parsing is performed strictly line-by-line without multi-line token buffering:

* **Text Lines:** Any line not matching one of the prefixes below is rendered as regular text. The client handles wrapping and font selection. No inline bold, italic, or HTML tags exist.
* **Link Lines (`=>`):** Hyperlinks must occupy their own distinct line.
  ```text
  => [URL] [Optional whitespace-separated label]
  => gemini://example.org/docs/index.gmi Documentation Index
  => /media/diagram.png Architecture Diagram
  ```
* **Heading Lines (`#`):** Exactly one to three `#` characters:
  ```text
  # Heading 1 (Document Title)
  ## Heading 2 (Major Section)
  ### Heading 3 (Subsection)
  ```
* **Unordered List Items (`* `):** A single asterisk followed by a space:
  ```text
  * First item
  * Second item
  ```
* **Blockquotes (`> `):** A greater-than symbol followed by a space:
  ```text
  > Quoted passage from reference material.
  ```
* **Preformatted Code Blocks:** Toggled by three consecutive backticks. Optional alt-text follows the opening fence:
  ```rust
  fn main() {
      println!("Hello Gemini");
  }
  ```

---

## 3. Deep Dive: `mbrubeck/agate` Implementation Architecture

Matt Brubeck's `agate` is built to serve static Gemini content with zero runtime bloat, zero native dependencies outside of standard Rust crates, and strict memory safety.

### 3.1. Asynchronous Event Loop & Concurrency (`src/main.rs`)
* **Tokio Runtime:** Agate runs on multi-threaded Tokio async I/O (`tokio::net::TcpListener` and `tokio::net::UnixListener`).
* **Fixed-Buffer Request Parsing:** Agate avoids dynamic heap allocations for requests by using a fixed stack buffer:
  ```rust
  let mut request = [0; 1026];
  ```
  It reads from the TLS stream until CRLF is encountered or 1026 bytes are read. If more than 1024 bytes of URI precede CRLF, it immediately terminates with `59 BAD REQUEST`.
* **Path Traversal Shielding:** Path segments are percent-decoded and examined via `std::path::Path::components()`:
  ```rust
  match components.next() {
      None => (),
      Some(Component::Normal(c)) => path.push(c),
      Some(_) => return self.send_header(NOT_FOUND, "Not found, sorry.").await,
  }
  if components.next().is_some() || decoded.ends_with(path::is_separator) {
      return self.send_header(NOT_FOUND, "Not found, sorry.").await;
  }
  ```
  This prevents `%2F`, `..`, Windows drive letters, or UNC prefixes from escaping the content root.
* **Dotfile Shielding (`52 GONE`):** By default, if any segment of the requested path starts with `.`, Agate responds with status `52 GONE` (`"If I told you, it would not be a secret."`), protecting `.git`, `.env`, and private files unless `--serve-secret` is enabled or explicitly matched in `.meta`.

### 3.2. Automatic Certificate Authority & Multi-Tenant SNI (`src/certificates.rs`)
* **`rcgen` Integration:** If `--hostname example.org` is provided and no certificate exists, Agate automatically generates a self-signed X.509 certificate with Subject Alternative Name (SAN) and an expiration date set to `4096-01-01`.
* **CertStore Layout:**
  ```text
  .certificates/
  ├── cert.der             (Default fallback cert)
  ├── key.der              (Default fallback private key)
  └── example.org/
      ├── cert.der         (Domain-specific certificate)
      └── key.der          (Domain-specific key, mode 0400)
  ```
* **TLS Engine:** Uses `tokio_rustls` with `rustls::server::ServerConfig`. Client authentication is disabled by default; SNI resolver `CertStore::resolve` selects the certificate matching the client's SNI hostname.

### 3.3. Sidecar Configuration (`.meta`) & MIME Resolution (`src/metadata.rs`)
Agate uses `.meta` files to configure MIME types, language tags, and status overrides using glob patterns:
```ini
# Match all German gemtext files
**/*.de.gmi: ;lang=de
# Override MIME type for raw data
data.bin: application/octet-stream
# Issue custom permanent failure without touching disk
legacy/*: 52 Resource permanently removed from archive.
```
* Parsed via `configparser::ini::Ini` into `PresetMeta`:
  - `PresetMeta::Parameters(String)` — appends parameters (e.g. `;lang=en-US`) to guessed MIME type.
  - `PresetMeta::FullMime(String)` — replaces MIME type completely with status `20`.
  - `PresetMeta::FullHeader(u8, String)` — immediately emits status code and meta string without opening file.

### 3.4. Directory Indexing Engine
When a directory is requested without `index.gmi`, Agate checks for `.directory-listing-ok` (or `--allow-directory-listings`). If permitted, it generates a clean Gemtext index:
```gemini
# Preamble text from .directory-listing-ok
=> subfolder/ subfolder/
=> document.gmi document.gmi
=> image.png image.png
```

---

## 4. Architectural Comparison: Gemini vs. HTTP/1.1 vs. Gopher

| Property | Gopher (RFC 1436) | Gemini Protocol | HTTP/1.1 & HTTP/2 |
| :--- | :--- | :--- | :--- |
| **Port** | TCP 70 | TCP 1965 | TCP 80 (HTTP), 443 (HTTPS) |
| **Encryption** | None (Plaintext) | Mandatory TLS 1.2+ (TOFU) | Optional / Standard (Web PKI CAs) |
| **Request Framing** | Item selector + CRLF | Absolute URL + CRLF (max 1024 B) | Multi-line headers, methods, bodies |
| **Response Framing** | Item-type byte per line | Two-digit status + meta + CRLF | Status line + headers + chunked body |
| **Document Format** | Gophermaps (Tab-delimited) | Gemtext (`text/gemini`, line-based) | HTML5, CSS3, ECMAScript, DOM |
| **Inline Media** | No (Separate items) | No (Explicit link lines) | Yes (`<img>`, `<video>`, CSS background) |
| **Client State** | None | Client Certificates (TOFU) | Cookies, Authorization, Headers, WebStorage |
| **Extensibility** | Gopher+ (obsolete) | Strict status codes, MIME types | Unlimited headers, content negotiation |

---

## 5. Design & Engineering: `gemini.wiki.in.a.jar`

To bridge **Wiki in a Jar** and the repository documentation library into the Gemini ecosystem, we establish two architectural targets:

1. **Static Capsule Generator (`export-capsule.mjs`):** Translates all repository markdown documentation, wikitext pages, and media assets into a directory tree (`dist/gemini-capsule/`) with `index.gmi`, `.directory-listing-ok`, and `.meta` files ready to be served natively by `agate`.
2. **Standalone Gemini Wiki Server (`gemini.wiki.in.a.jar` & `server.mjs`):** A self-contained, zero-dependency server capable of executing either as a Java JAR (`java -jar gemini.wiki.in.a.jar [port]`) or via Node.js runtime, speaking genuine Gemini TLS on port 1965/1966, dynamically rendering wikitext/markdown to `text/gemini`.

### 5.1. Wikitext / Markdown to Gemtext Conversion Matrix

| Wikitext / Markdown Construct | Gemtext Output (`text/gemini`) | Notes |
| :--- | :--- | :--- |
| `[[Main Page]]` / `[Main Page](Main_Page.md)` | `=> /Main_Page.gmi Main Page` | Normalized to relative `.gmi` route |
| `[[wiki:Page\|Display Label]]` | `=> /Page.gmi Display Label` | Explicit link title preserved |
| `[[img:photo.png\|Sample Photo]]` | `=> /media/photo.png [Image: Sample Photo]` | Gemtext links require dedicated line |
| `[[djvu:doc.djvu\|Research Report]]` | `=> /media/doc.djvu [DjVu Document: Research Report]` | Direct binary download link |
| `= Document Title =` / `# Title` | `# Document Title` | Level 1 Gemtext heading |
| `== Section ==` / `## Section` | `## Section` | Level 2 Gemtext heading |
| `=== Subsection ===` / `### Subsection` | `### Subsection` | Level 3 Gemtext heading |
| `* Bullet item` | `* Bullet item` | Direct 1:1 mapping |
| `{{{ preformatted code }}}` | Toggle code fence (preformatted block) | Preformatted toggle block |
| `'''Bold Text'''` / `**Bold Text**` | `Bold Text` | Formatting stripped per Gemtext rule |
| `''Italic Text''` / `*Italic Text*` | `Italic Text` | Formatting stripped per Gemtext rule |

---

## 6. Implementation Summary

The Gemini integration suite is implemented across:
* `docs/agate-gemini-protocol-deep-dive.md` — This comprehensive technical deep dive.
* `tools/gemini-wiki/gemtext.mjs` — Pure wikitext and markdown to `text/gemini` converter.
* `tools/gemini-wiki/export-capsule.mjs` — Static Gemini capsule generator with Agate `.meta` sidecars.
* `tools/gemini-wiki/server.mjs` — Standalone Node.js TLS Gemini protocol server.
* `tools/wiki-workspace/java/org/html5/wiki/GeminiWikiServer.java` — Java standard-library Gemini server for `gemini.wiki.in.a.jar`.
* `tests/gemini-wiki.test.mjs` — Automated unit and integration test suite validating Gemtext conversion, URL handling, path traversal defense, and live Gemini TLS wire protocol execution.
