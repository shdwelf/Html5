# Small-net proxy investigation — 2026-11-17

Private review note accompanying the "xena files" conversion. Investigates
proxying the gpub library over the small internet (nex / spartan / titan /
gemini / finger / gopher) and the Pluralsight open-source question. Sources
are listed at the end; nothing here is executed or shipped.

## Protocol set

| Protocol | Port | Transport | Request | Status codes | Uploads |
| --- | --- | --- | --- | --- | --- |
| gemini | 1965 | TCP + TLS (TOFU) | full URL, UTF-8 | 18 | limited (10/11 input) |
| spartan | 300 | TCP (no TLS) | hostname + path, ASCII | 4 | yes (data block) |
| titan | 1965 (shared with Gemini) | TCP + TLS | URL + size + mime | — | **yes — Titan *is* Gemini's push** |
| nex | 1900 | TCP | raw path, UTF-8 | 0 | no (separate nps port 1915) |
| gopher | 70 | TCP | selector | 0 | no |
| finger | 79 | TCP | username | 0 | no |

Interpreting the "titan push gemenii" phrase: **Titan is the push (upload)
side of Gemini** — same port 1965, same TLS, but the request carries a payload
authorised by client certificate instead of a password/token. So "push
Gemini" ≈ publish over Titan. There is no separate "gemenii" protocol.

## Proxy/server landscape (GitHub search results)

- **OrcVole/unseen-servant** (Rust, MIT) — security-first static server
  speaking exactly this set: Gemini, Titan, Gopher, Spartan, Nex and Finger
  from one content folder, mirrored to the web. No CGI, no proxying, no admin
  interface; Titan uploads are client-cert authorised against a named roster
  with capability and key-rotation windows. Cleartext protocols (Spartan,
  Nex, Finger, Gopher) are structurally excluded from gated trees rather than
  relying on runtime checks. ~11k lines, 647 tests, fuzzed parsers. This is
  the cleanest reference design for serving the library if ever wanted.
- **michael-lazar/spartan** — the spartan:// specification itself (port 300,
  ASCII plaintext, gemtext documents, `=:` input prompts, 4 status codes, no
  TLS). Same author runs the HTTP→Gemini proxy at portal.mozz.us and wrote
  Jetforce (Gemini server) and a PyGopherd fork.
- **laurentlegoux/spartan** — Spartan browser for MicroPythonOS (ESP32),
  useful detail level on URL parsing (default port 300, `?query` becomes the
  request data block, punycode IDN).
- **kevinboone.me Spartan server (C)** — ~1 MB RAM footprint; documents
  Spartan's tradeoff vs Gemini (no TLS → faster and retro-friendly, but no
  confidentiality or client auth).
- **lispnik/gopher** — Common Lisp client library covering
  gopher/gophers/gemini/spartan/finger with SOCKS5 proxy support (Tor) and a
  TOFU certificate store; shows how a multi-protocol client treats "proxy" as
  a transport concern, not a protocol gateway.
- **nightfall.city** — nex:// and nps:// specs (port 1900 get / 1915 post),
  the most minimal protocol in the set: `echo path | nc host 1900 > file`.

Key structural point: **Spartan, Nex, Finger and Gopher are cleartext with no
client authentication.** Anything gated (the review queue, private catalog
entries) must never be reachable over them — unseen-servant's structural
exclusion is the right pattern if any of this is ever built. For this repo
the offline reader and the offline APK remain the delivery path; the small
net would only ever mirror already-public static content.

## Pluralsight as open source

`github.com/orgs/pluralsight/repositories` — ~128 public repositories:

- **PSOperations** (Swift, Apache-2.0, 654★, archived Aug 2024) — framework
  for advanced NSOperations.
- **hydra** and **hydra-notifications** — real-time data replication platform
  ("unbundles" receiving/transforming/transport of streams) and a RESTful
  notification dispatcher; the only actively maintained engineering line.
- **intro-to-pytest** (Python, 399★, archived) — course companion.
- **classic-design-system** — maintenance mode; superseded by their TVA
  project (`pluralsight.github.io/tva`).
- **pluralsight-mcp-cookbook** (Python, MIT) — MCP server examples, updated
  Nov 2026.
- **pluralsight-projects** org — archived Oct 2024; the hands-on course
  "Projects" flow (fork → clone → push, verified by Pluralsight).

Pluralsight's GitHub presence is mostly archived course companions plus the
hydra data-platform family. Nothing relates to gpub, Gemtext, or the small
net — there is no integration surface for this repository, and nothing in
their licensing posture changes any plan here. If the question was "is
Pluralsight course material usable as open source": the repos themselves are
Apache-2.0/MIT licensed, but that covers only the code samples, not the
video/course content, which stays proprietary.

## Sources

- github.com/OrcVole/unseen-servant — protocol table, Titan auth model
- github.com/michael-lazar/spartan — spartan:// spec; mozz.us hub
- github.com/laurentlegoux/spartan — MicroPythonOS Spartan browser
- kevinboone.me/plugging_spartan.html — Spartan vs Gemini tradeoffs
- github.com/lispnik/gopher — multi-protocol client with SOCKS5
- nightfall.city/nex/info/specification.txt — nex:// and nps://
- github.com/orgs/pluralsight/repositories — repo inventory
- github.com/pluralsight-projects — archived Projects org
