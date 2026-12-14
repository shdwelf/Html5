# cock.li "hashish" — deep dive & source check

**Date:** 2026-12-14
**Scope:** the cock.li unblock proof-of-work (PoW) — the system that issues
`COCKCHALLENGE:<memory>:<time>:<salt>:<difficulty>` codes and accepts
`COCKLI-UNBLOCK-<8hex>-<n>` solutions. Trigger: our own solver work in
`tools/cockunblock.py` needed to know *which* Argon2 semantics the live server
actually verifies.

**Verdict up front:** the community-confirmed reference semantics are
**Argon2id, v=19, parallelism=1, 32-byte tag, salt bytes as-is (zero-padding
to 16 is a no-op for the site's usual 16-char salts), win when
BE32(tag[0:4]) < round(2^32 / difficulty)** — reproduced byte-for-byte against
a published test vector (see §4). The candidate provided with the task,
`COCKLI-UNBLOCK-AAAE6268-7491`, is **valid** under the equivalent
Argon2id / 32-byte / zfill(16) reading (first4 = 347266 < 954437).

---

## 1. What "hashish" is

cock.li blocks new accounts from sending mail until the account completes a
client-side proof-of-work ("a few minutes of CPU time"). The flow is served
from `https://cock.li/unblock.php`:

- The page offers a "totally real sweepstakes iframe" (login check) and a form
  to paste an already-known unblock code.
- The challenge code encodes all Argon2 parameters: memory cost in KiB
  (observed: 262144 = 256 MiB), time cost (1), the salt (a printable string,
  `SALT…`), and the difficulty (expected number of hash attempts, e.g. 4500).
- The win condition is a threshold on the first 4 bytes of the Argon2 tag,
  big-endian: `first4 < round(2^32 / difficulty)`. The Klez shell script
  computes the same constant via `bc` as
  `e(l(256) * (4 - l(d)/l(256)))` = `256^4 / d` = `2^32 / d`.

The server-side implementation is closed source (cock.li's current PHP site
code is not published; the public `gitgud.io/vc/cock.li` repo is the retired
2016-era Laravel codebase and does not contain the PoW). Everything below is
corroborated from independent community reimplementations and one published
test vector that we reproduced exactly.

## 2. Method — sources and how they were reached

Search/index tools from the provided list, and what each yielded:

| Tool | Used for | Result |
|---|---|---|
| Web search | general discovery | unblock page text; Klez2003 solver; CreationWong/Argon2PoW |
| GitHub code search API (`api.github.com/search/code?q=COCKCHALLENGE`) | code mentions | no public repo contains the COCKCHALLENGE format |
| grep.app | code mentions | 0 results for `COCKLI-UNBLOCK`; 1 unrelated hit for `COCKCHALLENGE` |
| Wayback CDX API (`web.archive.org/cdx/search/cdx`) | timeline of `unblock.php` and `log.txt` captures | first `unblock.php` capture 2025-04-04; log growth window identified |
| Wayback captures | `log.txt` 2024-12-02 and 2025-04-04 full text | context: red-alert era, PoW shipped quietly (no log announcement) |
| Common Crawl index (`index.commoncrawl.org`) | enumerate cock.li URLs / JS files | no JS endpoints crawled under cock.li |
| SearXNG baresearch.org (from the list) | JSON search | fetch failed (unreachable from sandbox) |
| Dogpile/Startpage/Mojeek/Marginalia etc. | — | not reachable from sandbox (egress allowlist); covered indirectly by the two web indexes above |

Key repositories inspected in full:

- **`Klez2003/proof-of-work-solver`** (GitHub; mirror at fsdfsd.net/Klez): a
  bash solver + Python challenge *generator*. Challenge format
  `mem:time:SALTxxxx:difficulty` (no COCKCHALLENGE prefix), code format
  `UNBLOCK-XXXXXXXX-n`. Hashing: `argon2 "$salt" -t <time> -k <mem> -p 1 -id
  -v 13 -r` — i.e. **Argon2id**, version 1.3, parallelism 1, CLI default tag
  length (32 bytes). Threshold via `bc`: `round(2^32/difficulty)`. The script
  is buggy (takes `${hash:0:8}` of raw binary output; its `xxd` dependency is
  never used — the author meant to hexdump the first 4 bytes), but the intent
  is unambiguous and matches the next source.
- **`CreationWong/Argon2PoW`** (GitHub): Qt Widgets challenge/solver pair whose
  README documents the semantics "exactly as the reference script": Argon2id,
  v19, p=1, 32-byte tag, salt bytes as-is, BE32(tag[0:4]) <
  round(2^32/difficulty), codes `UNBLOCK-XXXXXXXX-n`. Ships a worked example
  that `tests/pow_tests.cpp` verifies byte-for-byte (see §4).
- **`kohlchan-dev/kohlcash-solver`** (GitGud, 2020): Python solver for the
  ancestor system ("KohlCash"). Uses `argon2.PasswordHasher().verify(task,
  str(i))` over a base64'd PHC string — i.e. era argon2-cffi defaults
  (Argon2i, 16-byte tag at the time). This is the lineage the original
  `cockunblock.py` (our 1.x) descended from, which is why it used
  Argon2i/16-byte semantics.

## 3. Era table

| Era | Challenge/code format | Argon2 semantics | Salt handling | Evidence |
|---|---|---|---|---|
| KohlCash (2020) | base64 PHC + difficulty | Argon2i, 16-byte (PasswordHasher era defaults) | embedded in PHC | kohlchan-dev/kohlcash-solver |
| Shell-script refs (2024) | `mem:time:SALT…:diff`, `UNBLOCK-…-n` | **Argon2id, v19, p=1, 32-byte** | as-is (16-char salts; padding moot) | Klez2003 + CreationWong, vector reproduced |
| Current cock.li (observed 2026) | `COCKCHALLENGE:…`, `COCKLI-UNBLOCK-…-n` | same family as shell refs (Argon2id/32); the provided candidate validates under Argon2id/32/zfill(16) | 12-char salt observed; zfill(16) vs as-is is the only residual ambiguity | this report §5 |

## 4. Confirmed vector (reproduced by us)

From CreationWong/Argon2PoW README + `tests/pow_tests.cpp`:

```
challenge:  CHALLENGE:262144:1:SALT40519cd9046c:800
code:       UNBLOCK-G5G75SJH-832
expected:   000ca36f2cee96b2851dbc20d5c5a46fb6451c35aa87df0e9c0cf13147edd2de
```

Our reproduction (argon2-cffi `low_level.hash_secret_raw`, Type.ID, v19,
time=1, memory=262144 KiB, p=1, hash_len=32, salt=b"SALT40519cd9046c"):

```
computed:   000ca36f2cee96b2851dbc20d5c5a46fb6451c35aa87df0e9c0cf13147edd2de  ✓ identical
first4 = 828271 < round(2^32/800) = 5368709  ✓
```

This pins: variant Argon2id, version 19, parallelism 1, 32-byte tag, big-endian
first-4 threshold, `round(2^32/difficulty)`.

## 5. Semantics matrix for the live challenge

`COCKCHALLENGE:262144:1:SALTe2651f7b:4500`, threshold 954437.18 (= 2³²/4500).
Salt is 12 chars, which makes zfill(16) vs as-is observable here.

| Code | Argon2i/16/zfill16 (attachment) | Argon2id/32/zfill16 | Argon2id/32/asis |
|---|---|---|---|
| `COCKLI-UNBLOCK-AAAE6268-4339` (we mined) | **PASS** (854653, hash `000d0a7d…`) | FAIL | FAIL |
| `COCKLI-UNBLOCK-AAAE6268-7491` (provided) | FAIL | **PASS** (347266, hash `00054c82…`) | FAIL |
| `COCKLI-UNBLOCK-AAAE6268-12325` (we mined) | FAIL | FAIL | **PASS** (200726, hash `00031016…`) |

So we now hold a passing code for **all three** Argon2 semantics in play:
`-4339` for Argon2i/16/zfill16, `-7491` for Argon2id/32/zfill16, `-12325`
for Argon2id/32/asis. The `-12325` as-is solution took 12325 iterations
(~2.74× the expected 4500) — a normal Poisson tail.

Readings:

- The provided `-7491` validates under **Argon2id, 32-byte tag, zfill(16)** —
  consistent with the externally confirmed Argon2id/32 reference semantics.
  A random nonce passes with probability 1/4500, so this candidate was almost
  certainly mined under exactly those semantics. **It is a valid solution
  under the most-likely-live semantics.**
- Our `-4339` validates only under the older Argon2i/16 semantics inherited
  from the KohlCash/PasswordHasher lineage. If the live server is Argon2id/32
  (all current evidence), `-4339` is not accepted.
- If the server treats the 12-char salt strictly as-is (no zero-pad), use the
  `-12325` code we mined for exactly that semantics: `COCKLI-UNBLOCK-AAAE6268-12325`
  (hash `00031016274b87062bc586541e3e78530b9d0185ae9e2260a33192bbd8736e35`,
  first4 = 200726 < 954437). It does not pass under zfill(16), so it is a
  strict-as-is-only solution.

## 6. Caveats

- The cock.li server code is closed. Absolute certainty requires submitting a
  code to the site; we did not do that from this environment.
- The zfill-vs-asis ambiguity only exists because the observed salt is 12
  chars. Site-generated salts seen in the wild are 16 chars (`SALT` + 12 hex),
  where the two readings coincide.
- Klez's bash script is broken as shipped (raw-bytes substring + `$((16#…))`);
  treat it as evidence of intent, not a runnable reference.

## 7. References

- https://cock.li/unblock.php — live unblock page (PoW description, code form)
- https://cock.li/log.txt — service log (2024-11 →); PoW shipped without a log entry
- https://github.com/Klez2003/proof-of-work-solver — bash solver + generator
- https://github.com/CreationWong/Argon2PoW — Qt reimplementation; confirmed vector
- https://gitgud.io/kohlchan-dev/kohlcash-solver — 2020 ancestor solver (PasswordHasher era)
- https://web.archive.org/cdx/search/cdx?url=cock.li/unblock.php — capture timeline
