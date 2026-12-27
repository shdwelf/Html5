---
description: Complete authorized app and hardware backlog tranches with real tests and explicit gates
agent: agent
---

## Owner-provided task

Work in shdwelf/Html5. Goal: make the maximum safe, verifiable progress toward completing the repository’s documented app-restoration backlog. Do not stop at an overview or another plan: inspect the current repository state, implement the highest-priority actionable work, run its tests, and update the backlog records to reflect only what the evidence supports.

Start by reading:

- .github/copilot-instructions.md
- docs/backlog/README.md and docs/backlog/queue.json, including executionContract and activeWorkstreams
- .github/instructions/pi-hardware-research.instructions.md for the separate hardware task
- docs/app-restoration-backlog.md
- docs/app-restoration-backlog.json
- docs/document-workshop-research.md
- the current GitHub Actions checks relevant to files you change

Treat old receipts and backlog counts as historical until checked against the current commit. Re-audit the current code and task status; do not assume old “remaining” items are still open or completed.

Execution:
1. Identify the largest safe, self-contained, unfinished tranche that can be completed in this task. Prefer useful working functionality over placeholder pages or backlog prose.
2. Preserve original imports and provenance. Work from canonical source files, regenerate only necessary derived artifacts, and add focused regression tests for each fix.
3. For each task, verify real behavior with the strongest available tests: unit/contracts, actual Chromium workflows, package extraction/runtime checks, and Android build/instrumentation where the environment supports them.
4. Run relevant repository checks and report exact commands, outcomes, skips, and environment limitations. Do not describe syntax checks, mocks, old CI, or a generated package as runtime/device acceptance.
5. Update docs/app-restoration-backlog.md and .json only where the current evidence justifies a status change. Keep incomplete items, unknowns, privacy/security reviews, physical-device work, and remote publication gates explicitly open. Do not publish the private source inventory or private data.
6. If the task is too large for one change, deliver the completed tranche and leave a specific, ordered remainder with paths and acceptance criteria. Do not silently drop tasks or inflate app counts.

Required safety and scope:

- Do not scan networks, bypass DRM/restrictions, execute unknown imported binaries, or claim external services were tested when they were not.
- Do not publish private/personal sources, secrets, or recipient data. Preserve exact-recipient, reduced-permission, and ciphertext-only gates.
- Do not weaken existing Android completion requirements, origin/picker/read-back checks, security limits, or tests to make a run pass.
- Do not alter source files merely to make generated copies agree; identify and update the canonical source, then rebuild.
- Do not create a duplicate Android DjVu app that is just an alias of existing functionality. First validate the canonical public/apps/djvu-reader app and its Android launcher packaging. Propose a separate app only if it provides materially distinct, tested behavior.
- For OpenPGP recipient encryption, the workflow .github/workflows/html5-offline-launcher-build.yml accepts exactly ONE public certificate plus its independently verified full primary fingerprint and an explicit matching profile. Never commit keys or place key material in workflow YAML. Do not pass a concatenated keyring as a single recipient. Do not run recipient encryption or upload unless the owner explicitly requests it and a single intended certificate/profile/fingerprint has been independently verified. Never request or transmit private keys or passphrases.
- Do not use the GitHub workflow as a substitute for tests or as proof of owner decryption. Keep ordinary builds recipient-free.

At the end, summarize:

- files changed and the functional result;
- tests/builds run with exact pass/fail/skip counts;
- any workflow or Android results and the exact commit/run they apply to;
- what remains open, why, and the next concrete tranche.

## Current checkout constraints and ordered remainder

- Work only on existing branch **`arena/74f27a74-html5`**. Do not create,
  rename, switch to or push another branch; never force-push. Preserve concurrent
  worktree changes. If a cloud environment cannot work on this branch in place,
  report that limitation instead of creating a `copilot/*` branch.
- Also read `docs/backlog/README.md` and `docs/backlog/queue.json`. The original
  normalized register is **30 done + T9.3 declined**; do not reopen/re-close it.
  Re-audit the baseline **196 artifacts / 177 pending reviews**; these are not
  unique-app counts. Keep the full mixed/private inventory ignored/local.
- The confirmed order is **GCWizard → complete cipher-suite → legacy typed
  Recovery CryptoJS/default-key/cookie migration**, then dependency-bound
  utilities and wallet variants. All three now have local-only implementations
  and tests; verify them, then take the queue's next bounded utility task. The
  typed vault migration includes explicit independent passwords, memory-only
  pipes/queue, strict whole-collection validation, selected-only consented CBC
  legacy import and saved offline v1 decryptor execution. It does not migrate
  the separate old Banano SDK/transitive CryptoJS/MonKey path or archived apps.
  Keep all public/rights/native/independent-security gates open; local tests are
  not exact-head CI or device acceptance.
  Preserve original payloads; use actual operations and independent vectors,
  real downloads/re-imports, negative controls and 320px Chromium flows.
- The actual **439**-record CTF local runtime is implemented in
  `tools/ctf-database/`. Keep all supplied records and inert text-only solutions;
  run both CTF test files. Its source-rights/provenance, public packaging and
  applicable native-release gates remain open. Do not count it as a public app.
- Preserve catalog identities **107 public / 111 network / 2 private** and
  independent **39+68** volumes after the reviewed Sneakers GRASP dossier promotion. Retain
  the **100,000,000-byte** source-APK cap, three independent smoke gates and
  **21 actual WebView cases (8+8+3+1+1), zero failures/skips, five zero exits**.
  Historical PR266 success is not acceptance of new edits.
- Do not repeat completed disposable Fusion/Server/Oracle labs as new progress.
  Persistent encrypted GEE/real guest installs/import/build/publish/readback,
  physical phone/messenger/printing acceptance, private exports, independent
  security/rights review and remote publication retain their documented gates.
  Approvals true do not establish phone technical readiness. Record a precise
  blocker once and continue the next executable task rather than invent proof.
- Exclude operational handoff/evidence docs from public Wiki/SITE-K corpora.
  Regenerate only affected artifacts. Never upload the mixed source inventory,
  local review dataset, private archives or secrets as CI diagnostics.

**Autopilot is an authenticated Copilot UI setting, not a repository flag.**
This prompt does not send itself, activate the linked private conversation or
prove an agent acknowledged it. Select Autopilot in your signed-in UI, retaining
**Assisted** tool approvals and the existing-branch working context. Do not
select Allow all or disable safeguards merely to automate backlog execution.

## Current continuation: execute both workstreams, not another completion claim

This prompt alone is not dispatch evidence. An actual PR269 `@copilot` request
was posted, and the owner supplied a **read-only** acknowledgement: no in-place
checkout/terminal, changes or tests. That is not a repository-capable running
implementation session, Autopilot activation or backlog completion. Respect its
validation/concurrency hold and the actual checkpoint recorded in the queue. A remote session cannot
see uncommitted working-tree changes. Use a repository-capable Agent session on
the existing branch in place, or explicitly report missing files/access. Do not
create a cloud-agent branch, issue, PR or external message merely to simulate
handoff. At startup acknowledge the actual repository/branch/HEAD, preserve dirty
changes, name the selected task IDs and identify the required tests/open gates.

Run a small preflight, then implement rather than spend the whole turn repeating
old receipts or rewriting backlog prose:

```sh
git status --short
git branch --show-current
git rev-parse HEAD
node scripts/audit-app-source-inventory.mjs --out .cache/app-backlog/source-inventory-current.json
node --test tests/backlog-handoff.test.mjs tests/pi-research-policy.test.mjs
```

Keep the full mixed/private inventory ignored. These are preflight/instruction
checks, not a completed utility, fresh hardware research or device acceptance.

**Capability check:** inspect the tools available in THIS session. A read-only
Copilot chat cannot apply patches or execute tests, and a mode label/repository
attachment does not grant those tools. Report that specific limitation once;
do not infer it for a different repository-capable local agent, claim tests ran,
or recursively replace implementation with another handoff. When actual local
write/terminal tools are available, execute the queue in place.


### A. App implementation — nextExecutableTask is still authoritative

Take `dependency-bound-utilities-portals` next unless the latest owner instruction
explicitly changes priority. Choose one complete authorized source from the
ignored audit, identify local functions versus real service/dependency gates,
pin legitimate dependencies/licenses and implement useful runtime behavior.
Retain source hashes and all real tools; do not replace a complete app with a
branded shell or fabricate live APIs. Run its actual unit/independent-vector and
Chromium operation/error/cancellation/mobile checks, with real exports/imports
for the features it supports. Local-only output
stays local until rights/privacy/security/public/native gates are met. If one
source is blocked, record the exact blocker once and take the next unblocked
source. Keep the wallet/ENS/Banano variants and all owner/environment gates open.

The first bounded utility, `apps/hacker-dice-mystic-8-ball`
(47,383 bytes; SHA256
`8fb4346da59402cf73edc89832d5398b2e21141501e16e05b62f3c8a053fcbc7`),
is now **implemented-locally-release-blocked**. It retains the complete 3D/CSS
utility and a pinned, separately preserved canvas variant. The compatible
MIT Three.js r128 package is localized through the exact `three-r128` npm alias;
the shared modern Three dependency is unchanged. Original CDN byte equality
is NOT claimed. See `firstCandidate.localEvidence` and
`tools/utility-restoration/README.md`: **17 Dice Node + eight shared i18n / 15
actual Chromium cases** pass locally, not remotely or on a physical/native host.
The owner-priority offline English/German/Spanish UI tranche uses `i18n.mjs` and
96 complete authored keys per language. Preserve text-only translation,
URL/browser negotiation/English fallback and presentation-only session changes;
never translate source/custom answers, licenses, CSV/UTC schemas or cryptographic
wordlists. This is Dice-only, not all apps or independently reviewed translations. Re-run its maintained
build/check/tests if you change it; do not restore it again as unimplemented.
Do not invent an unsupported import feature, physics/fairness/prediction claim
or rights/public-release approval. All those gates remain separate.

The second complete utility, `apps/quine_viewer (1).html` (58,077 bytes; SHA256
`8f28725c34a5aae0caf91f4e6b7d3eab8c0ac17bcbf81f624f93adeb7b804785`),
is now **implemented-locally-release-blocked**, not static-only. Read
`secondCandidate` and the Quine section of `tools/utility-restoration/README.md`.
Original DOM/CSS/all tool routes, real AST module compiler and HTML/CSS/assets,
separate-consent opaque previews, saved offline project exports and clean compiler
self-download work with exact pinned dependencies/notices. **25 Node / 16 actual
Chromium workflows** pass on original synthetic projects. The unsafe original
runtime and user/private projects were never executed. Preserve archive/CRC/path/
module/output bounds, hard 8-second worker termination and stale-state/URL cleanup;
the yielding 15-second preview timer/Stop and CSP are NOT hostile-code CPU/memory,
WebRTC, self-navigation or browser-bug containment. No full Vite/SSR/Node/plugin
fallback, independent security, rights/public/native/device approval is implied.

The same dependency task's pinned `nextCandidate`, **ACME Labs**
`apps/acme_suite_quine.html` (498,003 bytes; SHA256
`ff4de047984c96ae42c71bf37f660b8086d19bf004f52a77f20cb1ade62342b0`),
is now **implemented-locally-release-blocked** as the complete retained local
suite, not just the original internal computational fixture or a launcher.
Read `tools/utility-restoration/acme-suite.md`, `acme-source-review.json` and
`nextCandidate.retainedSuite`. The advertised 23-tool label means **23 registry
rows /17 routes /six manual-only rows**, not 23 completed upstream ports. Keep
all original literal/manual/sample/globe/lyric data and attribution; six manual
rows and unsupported security/server/native/fake_ids operations stay honest.

The complete immutable module was reviewed/data-parsed and its retained shell
patched with exact guards. Original **Cloudflare** beacon/fonts/preconnect/
modulepreload/storage/unsafe runtime never executes. Legitimate adopted React/
DOM/Scheduler/Lucide/Tailwind/parser inputs and full notices are locked separately:
**nine packages /95 files**, full Feather MIT and upstream-pinned Acorn AUTHORS.
The linux-x64 host compiler has a separate pre-build exact optional-package SRI/
all-member binary identity check, not full native source/reproducibility/security
approval. No build may silently refresh locks or use an unreviewed host fallback.

The retained suite's **19 Node /21 actual Chromium** controls cover real bounded
math/date/calendar/text/byte operations, three independent buffers/dated notes,
atomic 2 MiB plaintext collection JSON (so maximum-size Unicode buffers really
round-trip), single UTF-8/binary files, structural DeCSS source text (NOT a
sanitizer), fixed safe SVG, stored lyrics, honest Moon/globe/Canvas/clock demos
and explicit SecurePage/http_ping/server refusals. Actual completed exports,
exact readback/offline reboot, pristine repeated self-export, unchanged four-
second worker termination, stale/read/clipboard/speech/frame/input/Stop/clear/
route/background cleanup and 320px labels/modal/keyboard controls are required.
The separate eight static inspector /22 core /five computational fixture cases
are not extra UI workflows. Preserve failed receipts and actual root-cause fixes;
never weaken an assertion, deadline, full-source/data retention or native gate.
Original runtime was never executed; no independent rights/security/accuracy/
language/full-native-source/public/device approval or app count follows.

**Confirmed owner order:** ACME UI dependencies/licenses → complete retained
suite integration → **hardware research next** → outstanding independent reviews/
approvals. The first two are now scoped local implementations; continue the
separate hardware workstream below, not another unchanged status/handoff. Keep
all rights/security/native/public gates open and never self-certify independent
authority. Other dependency sources/wallet/ENS/Banano work remains tracked, not
silently completed by these three local utilities.

### B. Hardware research/engineering — separate and still unfinished

Latest owner order: **chip sourcing + actual whitepapers/technical documents +
BOMs for all356 entries FIRST → remaining native schematics → bounded VLSI/VHDL
→ NI → MATLAB → actual bootable GEE QCOW2/ISO**. This supersedes older first-SKU
or schematic-first defaults. Read `docs/catalogues/pi-component-evidence.json`
and the generated all356 component prerequisites/report. Partial labels, source
transcriptions and stock leads are not full procurement BOMs. Do not enable the
deferred renderer. Hold PR274 for the owner's hardware-schematic merge condition;
green CI is not completion or independent engineering approval.

Execute `pi-hardware-price-shipping-eagle` as a separate workstream. Read its
scoped instructions and maintained tools README, the price/design/source-lock
ledgers, `validation.json`, `design-source-matrix.csv` and `research-backlog.csv`.
Do not replace hardware research with app work, or vice versa.

- **All 356 entries / 29 groups** remain in scope, quantity **one per named entry**;
  new versus used/refurbished/open-box, actual seller consolidation, BOTH
  **Kingshill VI 00850** and **Frederiksted VI 00840**. Do not ask this scope again.
  Historical/DIY/unresolved/module/carrier/kit rows and named identities stay.
- The existing workbook is complete row accounting, NOT complete investigation.
  Start from live validation counts: the retained handoff has only 33 new priced
  entries, one used and one open-box, no accepted landed total and two original
  Blueberry EAGLE pairs; **354 native designs are not delivered**. Do not relabel
  integrity tests, grouped OR/mixed-condition queries or filenames as completion.
- Continue actual per-model condition queries and primary seller/configuration/
  stock/price/currency/MOQ checks, using the requested Dogpile/SearXNG/BareSearch/
  LibreSearch/Utilibre methods with honest failure records. `searx.space` is a
  directory; then investigate **GitHub followed by Archive.org** for source gaps.
- Keep sold/out, bulk/from/accessory floors, wrong variants, delayed/quote-only
  offers and unresolved date/currency/configuration conflicts out of eligible
  item subtotals. Seller-coverage baskets are alternatives, not additive one-of-
  each allocations; do not double-count included modules or conditions/currencies.
- **Unknown is not zero.** Published tariffs and ZIP-only indicative displays are
  not validated shipping quotes. Leave freight/tax/duty/brokerage/insurance/
  forwarding/landed totals blank where unknown; preserve both destination gaps.
  No orders/payments/accounts, seller messages, forwarding bookings, full
  recipient address/contact submissions or connected-app writes/uploads.
- Establish exact revision, authoritative native schematic/BOM and per-file/
  embedded-library rights before legitimate CAD conversion/reconstruction.
  PDFs, Allegro, reduced/carrier references, pinouts, module footprints and
  mechanical STEP are not full EAGLE designs. Do not invent proprietary circuits.
  Pin commit/root tree and original file hashes, preserve upstream bytes/notices,
  and source complete orderable parts with stock/MOQ/packaging evidence.
- `audit_eagle.py` exit0 is NOT EAGLE opening, ERC/DRC, implicit-supply/value/
  footprint/function or manufacturing approval. Four-layer Blueberry is
  **UNTESTED** per its author. Run real CAD/engineering checks only when the
  sources, permission and toolchain allow; otherwise retain precise blockers and
  continue other rows, without fake designs or approved substitutes.
- After new evidence, regenerate CSV/XLSX/report/backlog using the isolated,
  hash-pinned requirements and maintained `tools/pi-research/build.py` / `--check`;
  run `python3 -W error::ResourceWarning tests/test_pi_research.py -v` and
  `node --test tests/pi-research-policy.test.mjs`. Do not replay one-shot cache
  writers, rewrite historical observation dates or loosen tests to conceal drift.

### Checkpoint and completion rule

At the end of each actual tranche report task IDs, current HEAD plus uncommitted
changes, canonical sources changed, useful implementation/new evidence IDs,
exact commands and pass/fail/skip counts with scope, retained outputs, remaining
blockers and the next executable tranche in EACH workstream. Update the active
queue/app records or hardware evidence/backlog only where results justify it.
Keep the terminal original register and historical receipts unchanged.

For long-running local work use reconnectable GNU Screen with actual job/attach/
detach evidence where applicable. A local ledger watcher is **not autonomous web
research** and a stopped turn is not a promise that research continues remotely.
Full supplied-document/OCR, physical phone/messenger/printing, persistent GEE,
rights/security/recipient and remote-publication acceptance remain explicit gates;
subset conversions, local tests and old native CI do not close them. No new
acquisition/publication/private export is authorized merely by saying “complete”.

**Do not declare the whole backlog complete while an active task or required
acceptance gate remains unresolved. Finish unblocked work; report blocked work
truthfully instead of silently dropping it or treating blocked as done.**
