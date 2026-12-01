# CASEFILES — kr0me corp & Rodger Ramrod under Ghidra-WASM

> **Follow-up status (editorial reference 2026-11-17, not a runner clock):** this is an older implementation record. [Current research](document-workshop-research.md) and [the current all-files local receipt](../artifacts/document-workshop/ramrod-all-files-review.json) supersede its original no-acquisition boundary. The user supplied `cdfwps.rar`; exact size/MD5/SHA-1 matched locally and SHA-256 was measured. Passive private inspection identified MAIN.EXE as MZ + LE; the original DOS chain reached **initial graphics** in separate js-dos/DOSBox-WASM, with no external requests/browser errors. No target Ghidra import/decryption or all-level/complete-edition/safety acceptance is claimed. **READ.ME forbids full-version redistribution**: all 34 files + four original directories are preserved unchanged in the refreshed ~112 MB player (old 23-file build is historical). Archive, extracted files and player remain ignored private cache, not public Git/CI assets. The bundled Windows DOSBox/SDL host was never executed. CASEFILES still refuses RAR, keeps local input unverified and preserves all ZIP/member limits. The canonical demo remains restricted; unrelated Railroad Runner and eXoDOS metadata are not recovery fallbacks.

*Built 2026-09-13 · page: `casefiles.html` · controller: `js/casefiles.js` ·
data: `js/krome-catalog.js` · headless proof: `tools/verify_casefiles.mjs`*

This session continued the Ghidra lab work ("run Ghidra on the Rodger Ramrod
archive, and on Kr0meCorp software"). It shipped a second analysis app next to
`ghidra-lab.html`, plus the research that pins both dossiers to verifiable
bytes.

## What "Kr0meCorp" turned out to be

The GeoCities hacking link pages of 1998 (mirrored at OoCities,
`timessquare/lair/6606/hacks1.html`) index **kr0mecorp** as
*"Retrocomputing, Hacking, Cyberpunk resources"*, linking to
`http://members.tripod.com/~retrotech/`. The Wayback Machine's capture of that
index (5 Dec 1998) renders the site title **`-=# KR0ME CORP #=-`**, and its
catalogue page (`files.html`, 8 May 1999) reads:

> **PUBLIC RELEASES** — Tools coded by Njord, from Kr0me BBS

followed by sections: public releases (phAse Zero, Euthanasia, Death Scythe,
DeShadow, Brazen, EtherMail, Thetahedron, Pin-G), **IP SPOOFERS** (Erect97,
Spoofit, SIRC, IRCSEQ, IPSTUFF, DrSpewfy, WinSpoof), **SCANNERS** (CHA0SCAN,
7th Sphere PORTSCAN, PSCAN, SCAN, WSCAN), **CONSPIRACY**, **CYBERTEK** (the
Cybertek zine library mirrored from l0pht.com), **PGP** (anonymity/nym papers,
"our PGP public key"), and the nuke-era tools of the Armory (`netwar.html`):
winnuke, c2myazz, boink, land, teardrop, newtear, nestea, jolt, synk4 — plus
`staog.zip` (the first Linux virus), `pwlview.zip` (the .PWL weakness),
`winGateScan95`, ICQ attack tools, and `kr0menfo.zip`, the group's own info
file. Footer: *"Copyright © 1995-98 Kr0me Corp - All rights reserved."*

## Historical recovery problem, and the hash-gated answer

The build sandbox can reach `github.com`, `api.github.com` and
`registry.npmjs.org` only — `web.archive.org` and `archive.org` are egress-
blocked, and the platform's page-fetch proxy returns text, not binaries. So
no Kr0me Corp zip and no Rodger Ramrod exe could be pulled into the sandbox
byte-exactly, and hand-transcribing ~200 SHA-1 base32 digests was ruled out as
error-prone (a single wrong character would silently poison the corpus).

The design that survived contact with reality:

* the repo carries the **capture manifest** (name, timestamp, compressed
  WARC length, kind, the site's own descriptions) — short, safe-to-transcribe
  fields only;
* the page itself fetches the **expected SHA-1 from the Wayback CDX index at
  recover time** (`/cdx/search/cdx?url=…&timestamp=…&limit=1`), fetches the
  raw capture (the `id_` variant), hashes it with WebCrypto and shows a
  ✓/✗ verdict before anything reaches the disassembler;
* recovery runs **in the user's browser**, where those hosts are reachable.
  The lab stays serverless and the analysis stays local, exactly like the
  virus lab's "nothing uploaded" contract.

## Rodger Ramrod — pinned provenance (from the archive.org metadata API)

| copy | item | size | md5 | sha1 | access |
|---|---|---|---|---|---|
| shareware ZIP | `msdos_Rodger_Ramrod_1996` | 8,433,873 B (16 files) | `d09be88736b388ea4dbb0887db8adfec` | `40154b55114302155ea19ffeb63102e7959ed98f` | **stream_only** |
| eXoDOS repack | `exov5_2` → `eXo/eXoDOS/Rodger Ramrod (1996).zip` | 8,433,873 B | **same metadata md5** — no fresh local byte comparison | same | metadata-only lead; **not** a current recovery fallback |
| uploader-described full RAR | `cdfwps` (item date 1996; folder `[1997]`) | 78,051,394 B (34 files) | `37c882b3e8b740c2ca5e6466dca947fc` | `aa7393ee651214879e1fcc3710772a6c285f8ea9` | public item; uploader mark **not permission**; matching supplied copy inspected privately; RAR unsupported in CASEFILES |

The older `resources/src-62-rodger-ramrod-html5-app.md` documents a **demo**
`rodger/` manifest (`RRR.BAT → STKRUN.EXE → MAIN.EXE`, `RRR.DAT`, `READ.ME`,
`*.DWM`). Its sizes and inferred loader choices are **not** a fresh inspection
of either candidate, nor the `cdfwps` listing. [Current full-candidate listing](https://archive.org/download/cdfwps/cdfwps.rar/)
includes MAIN.EXE **1,007,839 B**, RRR.DAT **22,196,140 B** and RRR2.DAT
**265,609,506 B**, plus a Windows DOSBox wrapper. These began as listing metadata; the later private supplied-copy inspection verified sizes, read the launch/config/legal files and used only DOS game files in separate WASM. No game bytes are bundled into CASEFILES.

The current page requests **only the canonical demo ZIP**, gates on exact
length/SHA-1 before bounded selected-member extraction, and has no eXoDOS or
full-RAR fallback. A real-mode MZ could use `x86:LE:16:Real Mode`; an actual
mapped PE32 can use `x86:LE:32:default`. LE/LX/NE protected-mode images need an
appropriate loader, **not just a language dropdown**. The later supplied MAIN.EXE has an LE secondary header at 11,408; no target decompiler import established a complete protected-mode mapping. A refused fetch leaves no recovered-member
actions. Authorized local inputs remain unverified; RAR and oversized input
are explicitly refused rather than presented as COM disassembly. Ghidra-WASM
is not the separate js-dos gameplay runtime.

## What ships in the repo

* `casefiles.html` + `css/casefiles.css` — the CASEFILES app (cases: kr0me
  corp / Rodger Ramrod / demo.exe), tabs DOSSIER · DISASSEMBLY · GHIDRA C ·
  TECHNIQUES · HEX·ENTROPY · RESEARCH.
* `js/krome-catalog.js` — 199 Wayback captures of `~retrotech` with capture
  timestamps, the 12 linked-but-never-captured files, curated notes for the
  tools worth a Ghidra session, the full Ramrod dossier numbers, method and
  references.
* `js/casefiles.js` — recovery console (CDX digest → capture → SHA-1 gate →
  fflate unzip → member sniffing), MZ/PE loader math, decompile plumbing with
  a RETF-padding terminator for tiny DOS images.
* `tools/verify_casefiles.mjs` — headless proof (all checks pass): catalog
  integrity, RFC-4648 base32 ↔ SHA-1 vectors, MZ entry math on `demo.exe`,
  a synthetic zip → `unzipSync` → member → disassembly → **real
  `ghidra_decompiler.wasm` decompilation** of the member (50 lines of C).
  Run: `node tools/serve.mjs 8099 & node tools/verify_casefiles.mjs 8099`.
* `index.html` dock link + `sw.js` precache (v16): `casefiles.html`,
  `js/casefiles.js`, `js/krome-catalog.js`, `css/casefiles.css`, `demo.exe`.
  (`vendor/fflate/index.mjs` was already precached.)

## Historical implementation verification (not current target acceptance)

* `tools/verify_casefiles.mjs` — **ALL CHECKS PASSED** (catalog 199/199,
  base32 vectors, MZ math, zip round-trip, 2 real wasm decompiles).
* `tools/verify_ghidra.mjs` — still **21/21** functions decompile on the
  virus corpus (no regression).
* `tools/check-dom-ids.mjs` (lab) + an equivalent ad-hoc id contract check
  for `casefiles.html` — all controller ids exist in the markup.
* `tools/smoke_pipeline.mjs` — pipeline clean.
* `vitest run` cannot start in this sandbox: `node_modules` is not installed
  (`@vitejs/plugin-react` unresolvable) — pre-existing, unrelated to these
  changes; the `tools/` harnesses above are the lab's own gate and they pass.

## Honest limits

* At the original implementation stage, sandbox egress prevented byte-exact recovery here. The later **user-supplied Drive archive** changed Ramrod acquisition status only; it did not establish a Kr0me Corp recovery, target Ghidra decompilation, redistribution right or full-game completion. The CASEFILES browser still uses its own unchanged hash-before-parser canonical gate.
* Twelve files the site linked (`phAse-0.zip`, `euthan.zip`, `scythe.zip`,
  `deshadow.zip`, `ether.zip`, `theta.zip`, `pin-g.zip`, `spoofit.zip`,
  `ctelec1/3.zip`, `radcommo.zip`, `ciasws.zip`) were never captured with
  HTTP 200 — the dossier lists them as unrecoverable rather than inventing
  stand-ins.
* Late captures (1999–2000) whose CDX mimetype came back `text/html` are
  flagged `!` in the library: Tripod was serving error pages by then, and the
  SHA-1 gate is expected to refuse them — which is the gate working, not
  failing.
