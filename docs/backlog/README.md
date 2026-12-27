# Active backlog and Copilot handoff

**The whole backlog is not complete.** The normalized original register is
terminal (**30 done + T9.3 declined**); later follow-ups, source reviews and
owner/environment/security gates remain. Do not reopen/re-close old tasks to
inflate progress. `queue.json` is the executable continuation, not a list of
177 supposedly unique missing apps. The current reviewed catalog after the owner-approved Sneakers dossier and Steven Greeran support resume promotions is **108 public / 112 network / 2 private**, split
across the reviewed **40/68** offline volumes. Older receipts below retain their
recorded counts from the dates they were produced. The read-only issue-to-owner
reconciliation for Linear ENS-1–ENS-12 is in
[`linear-owner-scope-map-2026-11-17.md`](../linear-owner-scope-map-2026-11-17.md);
it does not replace this queue or imply external issue changes.

## Latest owner engineering order — overrides default queues

**Chip sourcing + whitepapers/technical documents + BOMs for all356 entries FIRST
→ remaining hardware schematics → bounded VLSI/VHDL → National Instruments →
MATLAB → Earth Enterprise bootable QCOW2/ISO.** This latest owner instruction
supersedes the earlier schematic-first/app/SKU defaults. PR274 remains unmerged;
CI does not satisfy the owner's schematic-before-merge condition. The exact order
is in `queue.json` → `currentOwnerSequence.explicitEngineeringOrder`.

The [component sourcing report](../catalogues/pi-research/component-research-report.md)
and [356-row prerequisites](../catalogues/pi-research/component-coverage.csv)
retain actual chip-document/BOM findings and unresolved identity/MPN/population/
quantity/rights/lifecycle/stock gaps. Family labels and parsed tables are **not
complete procurement BOMs**. Datasheets, product briefs and module descriptions
are distinct from actual whitepapers. Source/extraction caches stay ignored;
original BOM notices are retained. All356 entries remain open. The interrupted
schematic-renderer draft is preserved only as disabled, never-run/tested text.

The new component projection adds **eight real outputs** (seven CSVs/report)
and seven workbook sheets: **44 outputs /32 sheets**, not the historical36/25.
Current supplemental evidence has **80 sources /58 byte-and-pin-verified files /
29,998,675 bytes**,130 platform labels,25 typed technical references (two actual
whitepaper references), three parsed tables/132 lines and five distributor
observations. Only two tables/90 lines match catalogue rows; the42-line TINY200r3
table remains unmatched. Broad index-derived labels are not independently
audited per board. Quantity, revision, wildcard MPN, MOQ and encrypted/restricted
source problems stay visible. These counts are not completed sourcing/BOMs.
The `componentResearchCheckpoint` keeps the new build/validation separate from
all historical price/HDL receipts and leaves PR274's merge gate false.

The [historical bounded HDL handoff](../../tools/pi-hdl/README.md) uses the two actual
retained Blueberry native schematic/board pairs and models only **18 U2/U3/U4
digital-buffer lanes** on the four-layer design. The 356-entry /29-group catalogue
and native-source bytes are unchanged. **125 manually sourced pin assignments**
match the CAD: 107 have matching explicit nets and 18 have no explicit net in
either file, which is not an intentional-NC approval. All375 BOM placements,
15 raw value-text differences and five explicit MPN placements remain visible.
No full-board conversion, NI device project, MATLAB result or physical chip is
claimed. Grounded-OE power-up/contention and ADV7611 reset sequencing remain
specific engineering findings, not circuit fixes.

Historical bounded HDL checkpoint: **37 offline HDL controls, four actual Yosys regression cases,
two SAT contracts/two generic syntheses and 76 hardware-integrity cases pass**.
The original real-tool test failure is retained: three `$scopeinfo` debug entries
were mistaken for gates; they now remain in the raw netlist and are counted
separately from zero functional board cells. One GHDL test class was **skipped
locally because GHDL is absent**. CI requires actual GHDL compile/elaborate/
simulation and both tool suites with no missing-tool skips; a Verilog proof is
not a VHDL, NI, MATLAB or physical-design receipt. All36 generated hardware
handoff outputs were rebuilt and match; that is not a fresh stock/quote check.

The immediate [Thomas Guide correction](../thomas-guide-street-atlas-review.md)
is also retained: an authentic indexed street atlas, **not a terrain render or
Terraink poster**. Exact restricted book editions and legacy digital listings
were found; no complete licensed map, official SVG or public redistribution
permission was acquired. The bounded research stays outside public app corpora.

GEE remains a separate later execution gate. Current preflight has about4GiB
free, no Docker/QEMU/ISO tools and no `/dev/kvm`. The historical disposable install
receipt is not an installed retained image; no encrypted/persistent/boot-tested
QCOW2 or ISO, USGS import or published globe has been delivered by this tranche.

## Current execution contract: finish work, not just the handoff

The ready-to-run prompt is
[`.github/prompts/complete-backlog.prompt.md`](../../.github/prompts/complete-backlog.prompt.md).
`queue.json` now names **two separate active workstreams** and a tested
`executionContract`. Neither replaces or inflates the other:

| Workstream | Next task | Required next result |
| --- | --- | --- |
| App restoration | `dependency-bound-utilities-portals` | A complete authorized utility with pinned dependencies, useful real runtime operations and independent/unit/Chromium evidence, or a precise retained blocker followed by the next unblocked source |
| Hardware research/engineering | `pi-hardware-price-shipping-eagle` | Finish all356 chip/document/BOM source prerequisites first; preserve exact seller/condition/shipping gaps; only then legitimate CAD work where sources/rights/toolchain permit. Regenerate the full356-row handoff without claiming gaps are done |

The settled hardware scope is **356 entries / 29 groups**, one unit per named
entry, new versus used/refurbished/open-box, actual-seller consolidation and
BOTH **Kingshill VI 00850 / Frederiksted VI 00840**. Do not re-ask it. Read
[the scoped Copilot instructions](../../.github/instructions/pi-hardware-research.instructions.md),
[maintained tool guide](../../tools/pi-research/README.md),
[partial research report](../catalogues/pi-research/pi-hardware-research-report.md)
and [live validation](../catalogues/pi-research/validation.json) for current counts. Row coverage, grouped searches,
ZIP-only displays and limited XML audits are not completed investigations,
validated landed costs, orderable BOMs or EAGLE ERC/DRC/manufacturing acceptance.
Missing/proprietary source designs and owner-dependent quotes remain explicit.
No orders, seller communications, recipient submissions or uploads are authorized.

At startup read the actual branch/HEAD/dirty worktree and preserve concurrent
edits. Follow the latest owner priority; otherwise start the queue's existing
`nextExecutableTask`. Implement/test a bounded tranche, record exact new work,
commands/pass/fail/skip counts and scope, leave precise blockers open and continue
unblocked tasks. Another status-only round or unchanged workbook is not progress.
The private inventory stays ignored; the original terminal register, old receipt
timestamps, app identities and strict release/native gates remain unchanged.

**Dispatch state:** an actual `@copilot` backlog request was posted on
[PR #269](https://github.com/shdwelf/Html5/pull/269#issuecomment-7457906164).
The owner supplied Copilot's acknowledgement: repository/metadata **read-only**,
no in-place checkout/terminal, no code/backlog edits or tests, and agreement to the
fixed-branch/concurrency hold. This is acknowledged coordination, **not a running
implementation session**. The Arena agent continues locally. No linked private
chat access, cloud task/branch, Autopilot setting or tool grant is claimed.
A remote checkout cannot read uncommitted files; keep concurrent work reserved
until a committed checkpoint/explicit hold release, never disable Assisted gates
or manufacture a cloud branch merely to simulate progress.

## Sneakers recovery-package reconciliation — 2026-11-17

The supplied complete-recovery ZIP was checked against the existing Xena manifest
and script wrappers; hashes match and the 29 scripts were only compared as data.
Its 147 rendered graphics, 65 script-context `.CLP` palette assignments and
source-driven storyboard add documentary/visual evidence, not a runtime-verified
reproduction or a new implementation task. See
[`backlog-execution-round-77-2026-11-17.md`](../backlog-execution-round-77-2026-11-17.md)
and the refreshed [Sneakers archive/Ghidra wiki source](../github-wiki/Sneakers-Archive-and-Ghidra.md).
No backlog item was marked done or reprioritized: the owner's all356 chip-source,
technical-document and BOM prerequisite remains first; app restoration and
hardware work stay separate. Recovered `.EXE`, `.GRP`, scripts and pipeline remain
inert; the raw `.GL`/`.EXE` restriction is unchanged.

## Current retained-suite tranche — ACME local implementation, hardware next

The [complete retained ACME adaptation](../../tools/utility-restoration/acme-suite.md)
now preserves the real full catalog/header/card/list/router/manual-history shell,
all **23 rows /17 route positions /six manual-only rows** and supplied literal
manual/globe/lyric/sample data. It is not a branded launcher or a full upstream
Unix/X11/server/security port. Original dependency/runtime/startup/compiled CSS,
beacon/fonts/preloads/storage and unsafe operations are never executed.

Legitimate adopted JS/CSS/full notices are locked for **nine packages /95 files**,
including full Feather MIT and upstream-pinned Acorn AUTHORS. A separate linux-x64
native-esbuild package/binary SRI/member identity lock is checked before bundling,
not described as a complete native source/Go/third-party or vulnerability audit.
Actual bounded math/date/calendar/text/byte tools, three buffers/dated notes,
atomic plaintext files/collections, safe SVG/source-text CSS removal, finite
lyrics, honest illustrations/Canvas/clock and explicit security/network/native
refusals are wired in the real retained suite.

**19 focused Node /21 actual Chromium workflows pass, zero failures/skips**,
separate from eight static inspector /22 core /five computational fixture cases.
They cover actual operations and all manuals/routes, completed real files/exact
readback/offline reboot, maximum-size Unicode buffer collection round trips,
pristine repeated session-free export, the unchanged four-second deadline, real
Canvas pixels/clock, stale/cancel/route/background ownership and 320px keyboard/
labels/native-modal focus. Initial 17/20 and later 20/21 failures and exact fixes
remain in the suite guide/queue; no byte/width/deadline/native gate was weakened.
Output is ignored/local only; no source artifact is uploaded as CI diagnostics.
The combined current regression passed **247 selected Node /76 actual Chromium /55
Python cases**, zero failures/skips, plus **five local builds /15 freshness /six
package checks** and the refreshed bounded-evidence offline hardware rebuild. All 50 recorded
commands exited zero; YAML/frontmatter, nine shell blocks, JSON/syntax and original
source/register identities were checked separately. Exact commands and receipts
are in `currentLocalRegression`; the pre-hardware-update **247/76/49** suite
checkpoint is retained in `retainedSuiteCheckpointRegression`, and historical
4a4/core evidence in `computationalCheckpointRegression`. Neither is repurposed
as acceptance of later edits. The intermediate **247/76/52** hardware snapshot
is separately preserved in `boundedEvidenceCheckpointRegression`; the three
additional current hardware cases exercise per-source chronology, not new stock.

PR **#271 is already merged**, source head
`4a4fd50cf411af5c7e81cba0dde5eac39909aa6d`, merge
`bcf4f1d13ab18ec67e9907e70bb3bc0f280c4444`, with its two applicable checks passed.
That is the historical core checkpoint, not CI for these later UI edits; do not
merge it again. Read actual current branch/HEAD/PR/checks before any new operation.
Read-only Copilot coordination grants no concurrent write/merge/new-branch task.

**Confirmed order:** UI dependency/notices review → complete retained local suite
→ **hardware research next** → outstanding independent reviews/approvals. The
first two are implemented locally. The dependency task and all original-app
rights, independent security/privacy/compiler/accuracy/language, full native
source, public/device/actual-host/owner gates remain open; tests do not supply
those authorities. Other source/wallet variants remain tracked. No catalogs,
196/177 source-review accounting or terminal register counts changed.

## Owner-priority tranche — offline multilingual Dice UI

The reusable `tools/utility-restoration/i18n.mjs` now drives **English / German /
Spanish** Dice/8-Ball UI with **96 complete keys per language**: visible and
accessible labels, placeholder, safety/rights text, current status/errors, history
headings and display decimals. URL/browser preferences negotiate regional tags
with English fallback; a labelled live selector needs no storage/network/API.

This is **Dice/8-Ball only**, not library-wide translation. Original/custom answers,
license text, CSV schema/values, UTC request timestamps and other-app wordlists
are unchanged. Switching during a pending die/oracle operation changes no RNG,
timer/token, typed input or record. Hostile/Unicode strings stay inert text.
Translations are authored, **not independently linguistically reviewed**. The
first German mobile run exposed real select overflow; the real control was fixed
without weakening the 320px assertion. Failed receipts are retained.

The now-merged multilingual checkpoint passed **205 Node cases** (13 files, including
17 Dice, eight shared i18n and eight **static** ACME inspector cases), **50 actual
Chromium workflows** (9 GCWizard + 10 cipher + 15 Dice + 16 Quine), and **49 Python
hardware-integrity cases**, zero failures/skips. Four utility builds/12 freshness
checks, six local package/catalog checks and the unchanged 33-output hardware
rebuild are separate zero-exit controls. Read its exact commands/receipt paths in
`multilingualCheckpointRegression`; these totals overlap the focused results and are not
added to historical totals below. They do **not** establish ACME runtime,
library-wide translation, new hardware prices/quotes/designs, independent
rights/security/language review or current exact-head native acceptance.

**PR #269 is merged** at earlier head
`b91b3063604e943a4e2b0895a63e9465bee7c1d3`, merge
`d342043471db12add1294ea9fbb7889497a6b8dc`: 24 successful checks / seven explicit
skips / no pending or failed checks. The initial Android/RSA failures are retained;
failed-only reruns of the unchanged head passed (jobs 146093275347 / 146093279562),
without an established code root cause/fix or weakened gate. The remote receipt
never certifies current/new edits. GitHub timestamps are literal external metadata,
not new acquisition dates or an override of the editorial reference clock.
No recipient encryption/upload was run.

## Historical computational checkpoint — before retained-suite integration

PR **#270 is merged** at `da3b29ab14f614badb9020de05d990b02a4eec9f`
(merge `ebdc69060d0173439eafcc77c0a1fe9c1d6e6a66`) after its two applicable
checks passed. It delivered the scoped multilingual UI/inert ACME review, not
new Android or independent language/security acceptance. The actual checkpoint
comment is recorded in `copilotHandoff.checkpointCoordination`; i18n edits are
complete, read-only Copilot coordination continues and local ACME edits remain
reserved against concurrent work. No new remote implementation session started.

The [next authored ACME core](../../tools/utility-restoration/acme-core.md) now
implements **actual exact fractions/semiconvergents, bounded exact factoring,
strict Gregorian/ISO dates, 78-column calendars, monotonic countdown state,
Unicode/line/byte transforms, toy shuffle, literal highlighting, palindrome and
escaped inert HTML output**. No new third-party runtime, original bundle execution,
raw markup, fake live HTTP or Base64 “encryption” is used. A fixed four-second
worker client owns cancellation, stale IDs/listeners, termination and URL release.

**22 core Node cases / five actual Chromium computational-worker workflows pass,
zero failures/skips**, including independent algorithms and an actual completed
HTML export/byte readback/offline reboot preserving leading/trailing Unicode text.
A real original synthetic infinite worker is terminated by the unchanged deadline;
a subsequent job succeeds. The initial 20/2 unit receipt (one unreduced expected
fraction and a real wrapper-newline defect) is retained; exact parser/file-readback
controls were added, not weakened. Detailed bounds/independent controls are in the
guide. These five are **not** adapted-suite UI/browser/lifecycle/native acceptance.

That checkpoint's aggregate controls were **227 selected Node cases / 14 files**, **55 actual
Chromium workflows** (the unchanged 50 utility UI workflows plus five original
core fixtures) and **49 Python hardware-integrity cases**, zero failures/skips.
Its exact commands/receipts are in `computationalCheckpointRegression`, including four
builds/12 freshness checks, six package checks and the retained 33-output hardware
check. Counts overlap focused controls and never add to historical totals.
The first aggregate retry also caught a real Quine mobile pointer/navigation
race (15/16): the closing sidebar could still hit-test over the compiler button.
A controlled two-second transition reproduced a `DIV#dropzone` hit, then passed
with the existing real-hit predicate plus visible compiler-view receipt. No forced
DOM click, fixed sleep, larger timeout or weaker consent/preview/mobile assertion
was introduced. Failed and positive/negative focused receipts remain in the queue.
Those receipts predate the retained-suite integration described above and do not
certify it. Six manual-only rows and security/rights/public/native gates remain
open; the independent 356-row Pi research/design/BOM workstream is incomplete.

## Earlier implementation evidence — recheck before relying on it

- Re-audited the preserved source slice: **196 artifacts, 177 pending reviews**
  (54 general + 45 dependency + 27 security + 22 private + 29 placeholders).
  The older **193/173** accounting remains a historical snapshot, not current
  inventory. That earlier validation snapshot recorded **106 public / 110 network / 2 private**
  and **38+68** offline volumes; the current 108/112/2 and 40/68 counts are recorded at the top of this handoff. The full mixed/private inventory
  stays ignored and is not copied into these instructions.
- Implemented the actual **439-record CTF local runtime repair** under
  [`tools/ctf-database/`](../../tools/ctf-database/README.md): source hash pins,
  guarded missing-comma/misplaced-tail repairs, data-only AST extraction, safe
  text rendering, real search/filter/sort/details and JSON/standalone downloads.
  No source snippet, uploader challenge or analytics runtime executes. Original
  imported bytes are unchanged. Mandatory Node/Chromium tests are in the queue.
  The output is ignored/local only; public source-rights/provenance, packaging
  and native-release gates are still open. This is not an extra catalog app.
- Reverified PR263/264/265/266 are merged and retained the actual prior
  disposable GEE and 21-case native receipts in `baseline.json`. Those are
  historical exact-head results, **not acceptance of this continuation**.
- Added the ready-to-use task prompt
  [`.github/prompts/complete-backlog.prompt.md`](../../.github/prompts/complete-backlog.prompt.md).
  It contains the owner-provided task and tells Copilot to implement/test ready items rather than stop after planning,
  while keeping rights, accounts, devices, printing and persistent VMs gated.

## Ordered utility implementation (local review only)

The confirmed order is **GCWizard → complete cipher suite → typed Recovery**.
The first two retain and repair the complete supplied payloads; the third now
migrates the live typed vault and secret-pipe state. No new
catalog identities, public release, recipient exports or Android assets:

| Exact local command | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| `node --test tests/gcw-restoration.test.mjs` | 14 | 0 | 0 |
| `node --test tests/cipher-restoration.test.mjs` | 64 | 0 | 0 |
| `node tests/gcw-restoration-browser.mjs` (actual Chromium) | 9 | 0 | 0 |
| `node tests/cipher-restoration-browser.mjs` (actual Chromium) | 10 | 0 | 0 |

That is **78 distinct Node cases and 19 Chromium workflows**, separate from
historical CTF/integrated/native receipts below. Complete selection/provenance,
32-operation controls, independent Enigma/PROJ fixtures, clipboard/error tests,
real download/re-import/offline reboot and stale-read/audio cancellation are in
[`tools/utility-restoration/README.md`](../../tools/utility-restoration/README.md).
The 38-item cipher index is reference-only; historical/synthetic machine limits
are visible. Original source files, catalog counts and release gates are
unchanged. Scoped CI includes these commands; local results are not an
exact-head remote run.

### Typed Recovery migration (third in the confirmed order)

The actual `/bip39-haiku-workbench.html#codebase=suite` vault UI now uses explicit
independent passwords and authenticated TXT/v1/v2 files. CryptoJS/default-key/
cookie vault writers/loaders and automatic plaintext pipe/queue persistence
are removed. Legacy CBC files or one selected old browser backup need separate
consent/key-mode selection and complete validation; originals are never
silently read, overwritten or deleted. Cross-source generation/mounted guards,
strict BIP-39/address validation, mandatory CSPRNG and a blank hash-CSP v1-only
native-WebCrypto decryptor are exercised in the real production bundle.

| Exact local command | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| `npx vitest run --maxWorkers=2` (40 files) | 383 | 0 | 0 |
| `node --test tests/recovery-migration-contract.test.mjs` | 4 | 0 | 0 |
| `node tests/recovery-wallet-browser.mjs` (actual Chromium) | 12 | 0 | 0 |

TypeScript and default/Honolulu/Berlin build freshness checks pass. The 116-case
focused subset and 43 new migration/UI cases are **included** in 383, not added
again. See [full commands, independent fixtures, implementation, failed initial
probes and limits](../../tools/recovery-review/README.md). The v1 typed entry and
saved decryptor work from `file://`; v2 needs its separate local codec on a
same-origin HTTP(S) host, never a CDN fallback. The inbox toggle is no longer
covered by the codebase switcher.

This remains **implemented-locally-release-blocked**. No new catalog/XDC/APK,
physical Android/host acceptance, custody or independent security/rights claim.
The separate old Banano SDK still brings transitive CryptoJS 3.1.9-1; MonKey,
ENS and other-wallet reviews remain open. Existing user backups may remain
sensitive and are not destructively cleaned up. **Next: bounded dependency
utilities**, then wallet variants, under their existing gates.

### First dependency utility delivered locally — Dice/8-Ball

The complete `apps/hacker-dice-mystic-8-ball` source (47,383 bytes, SHA256
`8fb4346da59402cf73edc89832d5398b2e21141501e16e05b62f3c8a053fcbc7`)
is now **implemented-locally-release-blocked**. Both it and the separate canvas
variant stay unchanged. The guarded ignored-output builder preserves all seven
dice, both rendering paths, 18/9 supplied oracle pools, custom answers, statistics,
history and real exports. It fixes unsafe answer HTML/CSV, startup order and stale
completion/reset/clear/mode/background/resource races. The exact MIT Three r128
npm alias and full notice are local; shared modern Three is unchanged. No claim
of original CDN byte equality, physics/fairness/prediction or cryptographic use.

**17 Dice Node + eight shared i18n cases / 15 actual Chromium workflows pass, zero failures/skips** (the original 16/11 receipt is historical):
independent face/EV/CSV controls, actual WebGL pixels/context loss and CSS,
inert hostile strings, synthetic late-callback/lifecycle fixtures, real CSV and
session-free self HTML downloads/reboot, no startup network/storage and 320px UI.
[Commands, limits and source/dependency pins](../../tools/utility-restoration/README.md#dice8-ball-first-bounded-dependency-utility).
These are local working-tree checks, not independent security/rights, public or
native/device acceptance. The 196/177 source-review accounting is unchanged.

### Second dependency utility delivered locally — Quine Viewer

The pinned `apps/quine_viewer (1).html` (58,077 bytes, SHA256
`8f28725c34a5aae0caf91f4e6b7d3eab8c0ac17bcbf81f624f93adeb7b804785`)
is now **implemented-locally-release-blocked**, with every original tool route
and DOM/CSS retained through bounded authored adapters. The unsafe original
runtime was read statically, **never executed**. Exact local dependencies/full
notices, ZIP/CRC/path checks, real reachable-module TSX/React compiler, HTML/CSS/
asset inlining, separate-consent opaque previews, saved project exports, noopener
tab and clean compiler self-download are implemented—not a source-listing shell.
**25 Node / 16 actual Chromium workflows pass** on original synthetic projects,
including completed exact-byte downloads and offline reopen, 8-second worker
termination, yielding 15-second preview expiry, stale/cancel/option/lifecycle
controls and 320px UI. Normal fixtures have no unexpected network/error/CSP/storage
activity; the deliberate restriction/error controls assert their expected child
failures. [Full limits, commands and honest security/compiler scope](../../tools/utility-restoration/README.md#quine-viewer-second-bounded-dependency-utility).

The preview is trusted-project-only, **not hostile-code CPU/memory/WebRTC/self-
navigation/browser-bug containment**. Original source rights, independent
security/privacy/compiler review, public packaging and native/device/host gates
stay open. Nothing is added to the public catalog or pending-source accounting.

The **dependency task remains in progress**. Its new pinned `nextCandidate` is
`apps/acme_suite_quine.html` (498,003 bytes, SHA256
`ff4de047984c96ae42c71bf37f660b8086d19bf004f52a77f20cb1ade62342b0`).
The later [complete retained local adaptation](../../tools/utility-restoration/acme-suite.md)
now implements the suite shell and repaired useful operations with legitimate
exact dependencies/notices and actual files/Chromium tests; the original unsafe
runtime stays unexecuted. Six rows are still manual-only; demos/refusals are not
full upstream/security/server/native ports. Read the current local section and
`nextCandidate.retainedSuite`, not the historical computational-only receipt,
for precise source/notices/host-identity scope and remaining independent gates.
Never substitute a launcher, fabricate services, lose hardware work or reopen
delivered utilities as unimplemented.

A pasted message about a **read-only Copilot chat** does not describe the tools
of every agent. This repository-capable Arena session performed the local Dice
and Quine implementations/tests. Copilot has since received the PR request and
the owner supplied its read-only acknowledgement, but no repository-capable
Copilot execution or grant of tools occurred. Check actual session capabilities
once, then execute here where writes and a terminal exist instead of recursively
passing the same prompt around.

## Hardware follow-up — concrete but still incomplete

The earlier **PI0001** follow-up **C0267–C0273** remains historical: unavailable/
empty/noisy exact-condition attempts plus two retired/reference primary pages,
not buyable stock despite copied IN STOCK prose. Its 353/273 source/check receipt
and 49-case integrity run are preserved in `boundedFollowups` and the historical
computational/retained-suite regression, never relabelled as new research.

The new **PI0001 /PI0002** tranche adds **eight source/check records C0274–C0281**,
**three excluded offer leads O0303–O0305**, three actual sellers and **two official
identity-documentation-only design dispositions**. Current totals are **361
sources /305 offers-or-leads /281 checks /85 sellers**. Separate Model B condition
attempts have honest service/empty/noisy outcomes; all three Utilibre chunks were
read. Pridopia original Model A is GBP20/OOS with condition unstated. Two partial
Model B pages show Used prices but retain date/configuration/ready-stock gaps;
default mainland postage is not either USVI quote. No old fact or ID was replaced.

Pinned current/historical Raspberry Pi documentation/index/notices were byte/
Git-blob/SHA256 verified and read. Design dispositions move 39→41 (pending 317→315),
**not** native designs: still two original pairs /354 missing. Archive.org fallback
is pending under the configured network restriction, not falsely recorded as
queried or absent. Documentation licensing is not blanket circuit approval.

**55 Python /three corpus-policy Node cases**, build and all 33-output offline
freshness checks pass, zero failures/skips. Eligible offers/subtotals, zero
accepted destination quotes/landed totals/orderable BOMs/ERC/DRC/approvals and all
356 rows/both ZIP gaps remain unchanged. Reference labels stay 2026-11-17 without
invented retrieval timestamps. Per-source recorded review dates can now differ
from the catalogue reference; a separately receipted retrieval timestamp is
preserved, never silently inferred or discarded. Neither clears stock/date
conflicts. [Exact IDs, limits and next rows](../../tools/pi-research/README.md#current-bounded-original-pi-1-ab-follow-up).

## Historical post-Quine / pre-i18n validation

These pre-i18n local regressions used base
`8128bd2b8f5d72a87045b31465434cee894fa21b` plus the then-working implementation,
later committed as `b91b3063604e943a4e2b0895a63e9465bee7c1d3`. They do not certify
subsequent edits, a remote checkout, every repository test or a native device.
They are preserved under `previousLocalRegression` in `queue.json`; the newer
`currentLocalRegression` and the following scoped tranche supersede their totals.

| Completed check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Combined selected Node suites (11 files) | 186 | 0 | 0 |
| Actual Chromium: GCWizard + cipher + Dice + Quine | 46 (9+10+11+16) | 0 | 0 |
| Python hardware invariants/static CAD/output controls | 49 | 0 | 0 |

The **25 Quine unit cases and 3 shared download-observer cases are included in
186**, not additional cases. The 16 Quine browser workflows are included in 46.
The earlier 160/30/48 baseline below is not added to these current totals.

```sh
node --test tests/quine-restoration.test.mjs tests/dice-ball-restoration.test.mjs tests/utility-downloads.test.mjs tests/gcw-restoration.test.mjs tests/cipher-restoration.test.mjs tests/backlog-handoff.test.mjs tests/pi-research-policy.test.mjs tests/ctf-database.test.mjs tests/wikiinajar.test.mjs tests/webxdc-packages.test.mjs tests/recovery-migration-contract.test.mjs
node tests/gcw-restoration-browser.mjs
node tests/cipher-restoration-browser.mjs
node tests/dice-ball-restoration-browser.mjs
node tests/quine-restoration-browser.mjs
python3 -W error::ResourceWarning tests/test_pi_research.py -v
PYTHONPATH=.cache/pi-prices/lib python3 tools/pi-research/build.py --check --source-dir .cache/ordered-utilities/quine-viewer/absent-native-source-control
```

All **33 hardware output contents**, retained byte hashes and manifest inputs
match the offline rebuild, including the deliberately absent source-directory
control. This is data integrity, not new stock, destination quotes, real EAGLE
opening or ERC/DRC. The seven new hardware source/check outcomes are separately
identified above; they added no eligible offer or design.

All **four** utility builds and **12** freshness checks (default, Honolulu and
Berlin for each) exit **0**. Six independent companion/catalog/launcher checks
also exit **0**, retaining **106 public / 110 network / 2 private** apps. Exact
commands/results are in
`.cache/ordered-utilities/quine-viewer/{build-checks-receipt,package-checks-receipt}.json`;
test logs are in the same review directory. Quine's fresh local `index.html` is
**5,066,237 bytes**, SHA256
`1fc150f58d0bba0c10ef4ed1c1538d5827f168a6fff00fb510d61899370ea271`.
Rebuild rather than relying on an ignored cache in a later checkout.

Static parsing also passes for **two workflows / nine Bash run blocks**, both
instruction/prompt front-matter records, 23 edited/new JavaScript modules, six
Python modules and 15 JSON records; six immutable source/register byte identities,
output/provenance identities and diff hygiene pass. The latest 320px Chromium
screenshot was visually inspected. These checks add no runtime/device cases.
The static receipt is `.cache/ordered-utilities/quine-viewer/static-checks-receipt.json`.

The workflow definition now includes Quine unit/browser/build paths and bounded
public-fixture log upload; **no new workflow was dispatched**. Historical remote
checks for the committed base do not exercise these dirty changes. No new APK,
physical-device/actual-host, rights/security approval, public catalog entry,
recipient upload or external Copilot dispatch is claimed. The dependency task
and separate hardware task both remain open, with the next tranches pinned above.

## Earlier pre-Quine validation — historical local baseline

On existing branch `arena/74f27a74-html5`, base HEAD
`8128bd2b8f5d72a87045b31465434cee894fa21b` plus uncommitted changes:

- **160 Node cases, zero failures/skips**, including the **16 Dice cases and 3
  independent saved-download observer controls** (not extra totals), earlier
  GCWizard/cipher controls, current handoff/policy/CTF/wiki/XDC and typed Recovery
  contracts. Exact invocation is `firstCandidate.localEvidence.combinedNodeCommand`
  in the queue; log `.cache/ordered-utilities/dice-ball/regression-node-final.tap`.
- **30 actual Chromium workflows: 9 GCWizard + 10 cipher + 11 Dice**, all zero
  failures/skips, via `node tests/{gcw,cipher,dice-ball}-restoration-browser.mjs`
  (run each exact filename separately, not a shell expansion passed as one test).
  Final logs: `.cache/ordered-utilities/dice-ball/{gcw,cipher,dice-ball}-browser-final.tap`.
- **48 Python hardware integrity cases, zero failures/skips**, via
  `python3 -W error::ResourceWarning tests/test_pi_research.py -v`. These are
  unchanged-source regression checks, not fresh stock/shipping/CAD research.
- All three local utility builders and Honolulu/Berlin freshness checks pass.
  Backlog companion preparation/check, browser-catalog check and launcher
  `--check --profile public|network|private` each exit **0**. The explicit
  six-command receipt is `.cache/ordered-utilities/dice-ball/package-checks-receipt.json`;
  public/network/private identities remain **106/110/2**. This is not an APK build.
- Two workflow YAML documents / nine embedded run blocks, prompt/scoped front
  matter, edited JSON/JS, diff hygiene and immutable source/register hashes pass.

The initial cipher browser regression failed a premature saved-file size read.
Its completed saved file was later full size; a real CDP completed-event/exact-
byte observer now replaces filename-only polling in all three suites. Existing
size/content/reopen assertions and the five-second bound are retained. The failed
receipt is `.cache/ordered-utilities/dice-ball/cipher-download-race-failed.tap`,
not accepted as a pass. The initial grouped package-check shell also returned
nonzero without a failing-command diagnostic; only the explicit per-command
zero-exit receipt is accepted. No launcher/runtime gate was weakened to obtain it.

No remote CI/Copilot dispatch, native/device/actual messenger-host, independent
security/rights, new app publication or recipient upload was claimed by that
pre-Quine baseline. Quine was not implemented then; its later local results are
separate above. Other dependency utilities, wallets, hardware investigation and
all release gates remain unfinished. Historical receipts do not certify later code.

## If you later use a repository-capable Copilot session

An earlier private-conversation access probe required **Sign in to GitHub**;
that historical observation is not a fresh session check. That earlier handoff
was instructions-only; the later PR269 request and owner-provided read-only
acknowledgement are recorded above. No cloud implementation task/branch or
Autopilot setting was created. A repository file cannot grant tools or change a
mode; a remote session cannot see uncommitted local edits. Do not commit private
conversation/session locators. This is optional setup guidance, not a request to
repeat the already-acknowledged read-only handoff while local work can continue.

In a signed-in repository-capable Copilot UI:

1. Open the intended conversation. If it only supports ordinary chat, use the
   repository-capable session context; attaching a repository as reading
   material alone is not a working checkout.
2. In **Mode**, choose **Autopilot**, keeping **Assisted** tool approvals.
   Autopilot is not permission to select Allow all or skip owner/safety gates.
3. Select `shdwelf/Html5` and existing branch **`arena/74f27a74-html5`** as the
   working context. The environment must edit this branch **in place**. If it
   can only create a `copilot/*` branch, do not start that workflow; use a local
   Copilot Agent checkout of the existing branch instead.
4. Paste the complete prompt file, or send:

   > Execute `.github/prompts/complete-backlog.prompt.md` for shdwelf/Html5 on
   > existing branch arena/74f27a74-html5. Read docs/backlog/queue.json. Implement
   > and test the next unblocked task in docs/backlog/queue.json; also retain
   > its separate pi-hardware-price-shipping-eagle workstream and read the
   > scoped hardware instructions. Verify relevant existing GCWizard/cipher/
   > Recovery controls, then implement actual bounded utility and research work;
   > do not stop at a plan, confuse row accounting with research completion,
   > or reopen terminal tasks. Preserve source/privacy/rights/native gates and explicitly report owner
   > blockers. If this environment cannot keep the existing branch in place,
   > report that limitation instead of creating another branch.

5. Confirm that Copilot acknowledges the repository, branch, actual HEAD/dirty
   state, selected task IDs and required tests/open gates, then inspect its actual
   session/commit/CI progress. A pasted prompt,
   issue assignment or empty task-list response alone is not completion.

Official behavior reference (documentation, not session access):
[Using Copilot in the cloud on GitHub](https://github.com/github/docs/blob/3421f75d5e87feaf828182081a02725b6c43ba24/content/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-on-github.md).
Cloud task/issue assignment normally branches from a base; it does not attach
instructions to an existing private chat. No alternate task was created behind
the owner's back or outside the fixed-branch contract.

## Validation and next step

### Earlier instruction-only handoff — historical local checks

At base HEAD `8128bd2b8f5d72a87045b31465434cee894fa21b` plus the uncommitted
handoff/research changes, these commands passed:

```sh
node --test tests/backlog-handoff.test.mjs tests/pi-research-policy.test.mjs tests/wikiinajar.test.mjs tests/webxdc-packages.test.mjs tests/ctf-database.test.mjs
python3 -W error::ResourceWarning tests/test_pi_research.py -v
PYTHONPATH=.cache/pi-prices/lib python3 tools/pi-research/build.py --check --source-dir .cache/copilot-handoff-continue/absent-native-source-control
```

- **58 Node cases and 48 Python cases**, zero failures/skips. This is not a
  whole-repository, browser, independent-security or native/device run.
- The retained-ZIP offline check matched all **33 generated output contents**,
  retained exact byte hashes and manifest inputs; no web stock/quote was refreshed.
- Static checks parsed **two workflows / nine run blocks**, both instruction/
  prompt front matter records and the edited JSON. JavaScript syntax, diff
  hygiene and immutable catalogue/original-register SHA256 checks passed.
- Ignored logs: `.cache/copilot-handoff-continue/{node-validation.tap,pi-unit.log,pi-offline-check.log}`.
  No workflow or Copilot session was dispatched, no new app was implemented,
  and no new hardware offer/design or publication/recipient approval is implied.

### Earlier app-handoff receipts — historical, not this update

```sh
node --test tests/backlog-handoff.test.mjs tests/ctf-database.test.mjs
node tests/ctf-database-browser.mjs
node tools/ctf-database/build-local.mjs
node tools/ctf-database/build-local.mjs --check
node --test tests/wikiinajar.test.mjs
```

Historical scoped local validation from the earlier app handoff (not the
entire repository and not fresh acceptance of later instructions or code):

| Exact command | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| `node --test tests/backlog-handoff.test.mjs tests/ctf-database.test.mjs` | 12 | 0 | 0 |
| `node --test tests/wikiinajar.test.mjs tests/backlog-apps.test.mjs` | 45 | 0 | 0 |
| `node --test tests/html5-recipient-inputs.test.mjs` | 8 | 0 | 0 |
| `node tests/ctf-database-browser.mjs` (actual Chromium) | 4 | 0 | 0 |

The first three commands cover **65 distinct Node cases**; the four Chromium
workflows are reported separately. The CTF seven-case unit suite is already
included in the first row, not added again. The recipient tests use **synthetic
shape-only inputs**, not real certificates, encryption or uploads. No APK
recipient workflow was dispatched and no owner-decryption claim is made.
The local builder/check is deterministic under the default, Pacific/Honolulu
and Europe/Berlin timezones. YAML and all four embedded shell run blocks parse
successfully using an ignored PyYAML installation; this is static validation,
not remote workflow execution. JavaScript syntax and diff hygiene also pass.

The earlier combined test invocation was interrupted and had a handoff wording
assertion failure (case-sensitive `Assisted` wording); it is not counted as
acceptance. The owner-provided prompt and regression now cover the required
single-certificate and canonical-DjVu safeguards, and the final reruns above
pass. An initial YAML check lacked the parser; the ignored dependency install
and subsequent static check succeeded. No native/runtime test was weakened.

The CTF suite exercises the **actual full supplied dataset**, hostile inert
snippets, filtering/sorting, real saved JSON/HTML, standalone file reboot and
320px layout. These are local browser results, not native acceptance or a
security audit. New operational queue/evidence files are explicitly excluded
from public Wiki/SITE-K corpora; no unrelated large delivery is regenerated.

**Next owner-ordered tranche: separate hardware research after the ACME retained-suite local checkpoint.** Remaining queue items must produce concrete
implementations and evidence, not another status-only backlog round. The
original 31-task register, restricted/private sources and historical timestamps
remain unchanged. GitHub-reported clocks in `baseline.json` are literal remote
metadata, not rewritten to match an editorial/session label.

### Subsequent hardware continuation before the business draft pack

PI0003/PI0004 C0282–C0296 added15 source/check records and four excluded offers,
not completed hardware procurement. That checkpoint had376 sources /309 leads /
296 checks /88 sellers /43 documentation-or-discovery dispositions and passed
57 Python /three policy Node /33-output offline checks. Those are historical
checkpoint counts, not current-tranche totals or procurement acceptance.

The subsequent PI0005–PI0008 tranche C0297–C0325 adds29 sources/checks,16
independent exact-condition queries and five excluded offers. At that checkpoint, price
ledger totals were **405 sources /314 offer-or-lead records /325 checks /91
sellers /49 method attempts**; design/documentation dispositions are **47**.
The separate carrier register has **eight sources /six conditional service
references /712 entry×destination input gaps**. Published USPS retail Flat Rate
prices are conditional tariffs, not box assignments, accepted freight or
landed quotes. All measured outer packages and accepted charges remain unknown.

That checkpoint's offline integrity run passed **63 Python cases /three hardware
policy Node cases** and checks all **36 output contents, retained byte hashes
and manifest inputs**; the workbook has25 sheets. The preceding247/76/55 full
retained-suite aggregate remains historical. No fresh full retained-suite
browser/CI receipt or native/rights/engineering approval is inferred.

All356 hardware rows remain open; no new eligible offer, validated destination
quote, landed total, orderable BOM or native design was added. Both USVI ZIPs
and the two original Blueberry pairs are unchanged. Source dates remain
editorial labels with no independent retrieval timestamps; chronology is not
globally resolved. See the Pi research guide for the scoped follow-up and gaps.

A separate [draft-only ACH banking addendum](../business-structure-pack/README.md)
now contains blank entity-banking and CalPERS verification worksheets. The ACH
standard replaces the prior CHIPS restriction for all five proposed entities,
including both nonprofits. It does not qualify a bank, verify any personal
case, complete the full formation pack or establish a manufacturing business.


### Current hardware checkpoint — Pi4 / Pi5 / Zero

PI0009–PI0013 **C0326–C0373** records48 new source/check records,20 separate
condition queries,14 new offer leads **O0315–O0328**, and six same-item refreshes
with earlier observations retained. Current totals are **453 sources /328
leads /373 checks /101 sellers /74 method attempts**. Three new USED merchandise-
only candidates are Sickle Pi4B2GB40 dollars, Pi4B8GB62.99 dollars (each with HDMI
adapter), and frost*byte ZeroW24.99 dollars. These are alternatives/stock statements,
not physical tests or USVI delivery offers. The prior Adafruit6007 current
eligibility is withdrawn for a future-banner conflict; its earlier observation
is not erased. Net eligible offers **40→42**; priced secondary rows **2→4**.

New sources use **2026-11-17 /recorded-source-review-date** with no independent
retrieval receipts. Future/cached update/banner conflicts, PiShop MPN/configuration
conflicts, a damaged camera clasp, sold listings, unresolved kits and refurbished/
variant/currency gaps remain excluded. Primary Baily is open-box, not refurbished.
No earlier source labels are blanket-redated; no refresh creates extra units.

Documentation/discovery dispositions **47→52 /304 pending**, not five delivered
circuits. Three bounded GitHub code queries were followed by actual Archive.org
queries, not global absence findings. The historical original-A/B fallback scope
remains unchanged. Zero **RP-008365 is mechanical rev1.2; RP-008366 is reduced
schematic rev1.3**; neither is native CAD/BOM. Native delivery stays two original
Blueberry pairs/354 missing; all engineering/rights gates remain open.

Carrier sources are now13 (five also in the price ledger; do not sum as unique),
with six unchanged conditional references and712 destination input gaps. New
Zero/W measurements are device-only; PiShop's USVI USPS-only policy is not a
quote. Source-specific carrier chronology and requirement-source chronology are
tested without redating the eight original sources. All unknown charges remain
blank, never zero.

The maintained **76 Python /three hardware-policy Node cases** and **36-output
offline retained-ZIP freshness check** pass, zero failures/skips; XLSX25 sheets.
These receipts do not certify full-suite/browser/remote CI, physical stock,
accepted freight/landed quotes, orderable BOMs or ERC/DRC/manufacturing approval.
All356 research rows stay open. Next bounded tranche: **PI0014–PI0016 /Pi400,
Pi500, Pi500+**, with exact keyboard/layout/RAM/kit identity, separate conditions,
primary seller/stock/MOQ evidence, both destination gaps and legitimate native
source/BOM/rights review. The separate business pack remains paused/incomplete.


The focused regression command
`node --test tests/business-banking-policy.test.mjs tests/pi-research-policy.test.mjs tests/backlog-handoff.test.mjs tests/gusd-research-guide.test.mjs tests/wikiinajar.test.mjs`
passes **56/56 Node cases, zero failures/skips**. This total includes the three
hardware-policy cases; they are not counted again as additional cases. One initial
handoff assertion still applied the historical zero-added-offers expectation to
the new tranche; it now explicitly targets the historical tranche by ID while a
separate test asserts the new three-added/one-withdrawn delta. No acceptance gate
was relaxed and no publication or full-suite/native receipt is inferred.


### Hardware research checkpoint — BearPi GD32F303 demo-source tranche

**Task:** `pi-hardware-price-shipping-eagle`\
**Branch/head at start:** `arena/74f27a74-html5` / `575add898917dc3a1a9aa3a6768d1ba55da6d171`\
**Scope:** PI0350 (`BearPi-IoT GD32F303`), continuing the owner's all-356 chip/document/BOM-first order; app-restoration work remains a separate stream.

Read-only GitHub API review pinned `BearPi/BearPi-IoT_GD_GD32F303` at commit
`1febedaddf5d30cc31f7ea74866d830c42726450`, root tree
`7fac0a2ac3f6f72b8388d420fdf228b5211470f2`, commit date as reported
`2019-12-12T03:02:52Z`. Independently checked repository tree membership, Git blob
SHA-1 and downloaded-byte SHA-256 for two files: the GCC demo linker script
(`3715` bytes; blob `ee4b90e08bae8b4d810947c7d0867ff52fdbec24`; SHA-256
`c78ef2630e18a59445cb059d1ca3be10cc7de45464b6e4f064a94323e3223f8a`) and its
running-LED README (`1914` bytes; blob `b4ac6fe45bbae7d894247e1f2596a1bbb75cdbde`;
SHA-256 `c2c2e8570346333ae4d34bfa5b1f162bb00cf86bdf50525c26a342027d9525a4`).
The linker target is `GD32F303RGT6` and declares 512 KiB Flash / 64 KiB RAM; the
README identifies the BearPi-IoT_GD32F303 board and PB0 LED. These are publisher
demo-target and board-association evidence only, not proof of the exact fitted
chip, package, revision or population. The repository does not supply an
accepted full assembly BOM in this review, and no silicon-manufacturer primary
source, current stock, lifecycle or procurement was established. No source code
was executed and no CAD was opened.

Added two pinned source records and the PI0350 candidate to
`docs/catalogues/pi-component-evidence.json`; regenerated its 44 projections and
manifest. The candidate remains explicitly incomplete: `exact_orderable_mpn_verified`
and complete sourcing are false, no typed technical-document or BOM record was
added, and PI0350 remains open. Current component roll-up: **356 entries / 29
groups / all 356 open; 132 sourced platform labels; 112 component source records,
90 byte-verified GitHub files / 72,876,889 bytes; 41 typed technical documents / 2
actual whitepapers; 3 parsed BOM tables (2 matched, 1 unmatched); 0 complete chip
sourcing / 0 complete procurement BOMs / 0 schematic prerequisites met**. These
are evidence counts, not completion.

**Checks:**

- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — succeeded;
  356 catalogue entries and 356 open backlog rows preserved.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed;
  all 44 output contents, retained hashes and manifest inputs match.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_components.py -v`
  — **42 passed, 0 failed, 0 skipped**.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_research.py -v`
  — **76 passed, 0 failed, 0 skipped**.
- `node --test tests/pi-research-policy.test.mjs` — **4 passed, 0 failed,
  0 skipped**.
- `git diff --check` — passed for tracked changes; the new untracked article was separately checked for trailing whitespace and link destinations.
- GitHub workflow **51400034545** (`.github/workflows/putty-android.yml`) — **success** on input HEAD `575add898917dc3a1a9aa3a6768d1ba55da6d171`; all 15 build/test/delivery/cleanup steps passed, including Android 15 emulator tests, signature/licence checks and 16 KiB ELF alignment. It delivered the 805,860-byte review APK and receipt update in commit `4a73e6a366c594d3c10f3d798d2961e342e372ad`; the workspace fast-forwarded to that commit without touching the other dirty files. The workflow YAML itself needed no correction and is unchanged.
- A first ambiguous CLI dispatch selected the separate `putty-android-review.yml` workflow instead; that unrelated review run failed at its delivered-APK verification step. No files were changed by it. The exact workflow ID for `putty-android.yml` was then dispatched and passed as recorded above.

A broader pre-existing handoff/wiki test pass is not claimed: the checkout's
uncommitted `docs/backlog/README.md` / inventory differs from stale hash constants
in `tests/backlog-handoff.test.mjs`, and the locally modified
`public/apps/wikiinajar/docs.json` has 373 records while
`tests/wikiinajar.test.mjs` expects 375. Those failures were observed without
changing those tests or those user-edited sources to force a pass.

**Next tranche:** inspect PI0351 ClockworkPi GameShell's strongest available
manufacturer/platform and revision-matched component evidence; distinguish an
unavailable upstream source from a verified absence, preserve exact source pins,
and do not proceed to further schematics before the all-356 sourcing/document/BOM
gate is actually met.
