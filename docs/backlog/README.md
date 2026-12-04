# Active backlog and Copilot handoff

**The whole backlog is not complete.** The normalized original register is
terminal (**30 done + T9.3 declined**); later follow-ups, source reviews and
owner/environment/security gates remain. Do not reopen/re-close old tasks to
inflate progress. `queue.json` is the executable continuation, not a list of
177 supposedly unique missing apps.

## What this continuation actually did

- Re-audited the preserved source slice: **196 artifacts, 177 pending reviews**
  (54 general + 45 dependency + 27 security + 22 private + 29 placeholders).
  The older **193/173** accounting remains a historical snapshot, not current
  inventory. Current catalogs are still **106 public / 110 network / 2 private**
  with independent **38+68** offline volumes. The full mixed/private inventory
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

## Activate in your own Copilot session

The supplied Copilot conversation redirects to **Sign in to GitHub** from this
environment. No authenticated browser/session-control tool is available here.
No message was sent, no new Copilot task was created, and the private session's
current mode is unknown. A repository file cannot change its mode or enqueue
work. Do not commit the private conversation URL or session identifier.

In your signed-in Copilot UI:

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
   > and test the next unblocked task in docs/backlog/queue.json. Verify the
   > delivered GCWizard, complete cipher suite and typed Recovery tranche;
   > do not stop at a plan or reopen terminal tasks.
   > Preserve source/privacy/rights/native gates and explicitly report owner
   > blockers. If this environment cannot keep the existing branch in place,
   > report that limitation instead of creating another branch.

5. Confirm that Copilot acknowledges the repository, branch and executable
   task, then inspect its actual session/commit/CI progress. A pasted prompt,
   issue assignment or empty task-list response alone is not completion.

Official behavior reference (documentation, not session access):
[Using Copilot in the cloud on GitHub](https://github.com/github/docs/blob/3421f75d5e87feaf828182081a02725b6c43ba24/content/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-on-github.md).
Cloud task/issue assignment normally branches from a base; it does not attach
instructions to an existing private chat. No alternate task was created behind
the owner's back or outside the fixed-branch contract.

## Validation and next step

```sh
node --test tests/backlog-handoff.test.mjs tests/ctf-database.test.mjs
node tests/ctf-database-browser.mjs
node tools/ctf-database/build-local.mjs
node tools/ctf-database/build-local.mjs --check
node --test tests/wikiinajar.test.mjs
```

Final scoped local validation (not the entire repository):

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

**Next executable task: bounded dependency utilities.** Remaining queue items must produce concrete
implementations and evidence, not another status-only backlog round. The
original 31-task register, restricted/private sources and historical timestamps
remain unchanged. GitHub-reported clocks in `baseline.json` are literal remote
metadata, not rewritten to match an editorial/session label.
