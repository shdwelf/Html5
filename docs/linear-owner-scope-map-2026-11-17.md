# Linear-to-owner backlog scope map — 2026-11-17

## Purpose and authority

This is a read-only reconciliation of the connected Linear **Ensō (ENS)** team
against the repository's current owner-directed backlog. It does not replace the
canonical owner scope in [`docs/backlog/queue.json`](backlog/queue.json), the
active backlog register in [`docs/backlog/README.md`](backlog/README.md), or the
issue's acceptance criteria. No Linear issue, assignment, status, project, or
comment was changed during this pass.

The live Linear workspace returned 12 unarchived team issues: eight nonterminal
(ENS-1–4 and ENS-9–12), four completed (ENS-5–8), and none canceled. The four
onboarding records (ENS-1–4) are Linear setup prompts, not repository tasks.
Open implementation issues are unassigned in the retrieved records. ENS-5–8 are
associated with project **Html5 Backlog Resume**, whose description is rounds
73–74; that project is not the complete repository backlog. ENS-9–12 are not
attached to that project. Linear timestamps for ENS-9–12 are later than this
review date; they are anomalous relative to the session date and were not used
to infer chronology or priority.

## Broader repository backlog audit

The active queue is not a single list of interchangeable app tasks. It has seven
registered task families: GCWizard, cipher suite, CTF database, and legacy
Recovery migration are implemented locally but release-blocked; dependency-bound
utilities/portals is the app-restoration workstream's current in-progress task;
other-wallet/ENS/Banano variants require security review; and the Raspberry Pi
hardware task is partially researched, not complete. The queue defines two
separate active workstreams: app restoration and `pi-hardware`. Existing local
implementations, historical test receipts, source-row counts, and working-tree
changes are not public release or owner-gate acceptance. The latest owner
engineering order in `currentOwnerSequence` takes precedence over the app
workstream's default next task, without deleting or conflating either stream.

## Owner scope that must remain visible

The current explicit engineering order is:

1. Finish chip sourcing, correctly typed whitepaper/technical-document review,
   and complete BOMs for **all 356 entries / 29 groups**.
2. Only after that gate, continue legitimate native schematics and engineering
   checks where source, rights, and toolchain permit.
3. Then bounded VLSI/VHDL → National Instruments → MATLAB → an actually bootable
   Earth Enterprise QCOW2/ISO.

The settled hardware comparison scope is one unit per named entry, new versus
used/refurbished/open-box condition retained as actually observed, real seller
(not marketplace) identity, and both destinations: Kingshill VI 00850 and
Frederiksted VI 00840. Component identity/revision, full orderable MPN, package,
ratings, population, source/license, lifecycle, MOQ/stock and actual shipping
charges stay explicit; incomplete rows remain open. No purchase, seller contact,
account action, or recipient-address submission is authorized. PR #274's
owner-dependent merge gate remains unmet; green CI or partial source coverage is
not a substitute.

After hardware research, a separate offshore-PCB-hosting association document
pack is requested but remains draft-only: jurisdiction is undecided and nothing
has been filed. This additional owner request does not close or replace the
hardware work.

App restoration is a distinct workstream. The queue still names
`dependency-bound-utilities-portals`; it is not a substitute for the latest
owner engineering order. Rights, privacy, independent-security, public-release,
remote-host, and physical-device gates remain separately controlled.

## Issue mapping

| Linear issue | Observed state | Relationship to the owner's full scope | Disposition / next boundary |
|---|---|---|---|
| ENS-1 — Get familiar with Linear | Todo | Workspace onboarding only; no repository or hardware scope. | Leave as platform setup, not a backlog acceptance item. |
| ENS-2 — Connect your tools | Todo | Workspace onboarding only. | Do not treat connected integrations as permission for external transactions or uploads. |
| ENS-3 — Import your data | Todo | Workspace onboarding only. | Not a substitute for the private/local repository inventory or source-review gates. |
| ENS-4 — Set up your teams | Todo | Workspace onboarding only. | No owner engineering deliverable. |
| ENS-5 — Backlog resume round 73 | Done | Historical audit/checkpoint. | Keep terminal; do not reopen or count as completion of the current 356-entry source gate. |
| ENS-6 — Drive PR packet for PR #215 | Done | Historical backup handoff. | Keep terminal; no new backup/upload was requested here. |
| ENS-7 — Linear notes sync | Done | Historical project/document/issue synchronization for rounds 73–74. | Keep terminal; its project notes are not the full queue. |
| ENS-8 — S5 offline incident snapshot in Planet Viewer | Done | Completed app-restoration item, unrelated to hardware sourcing. | Keep terminal; local-only snapshot acceptance does not satisfy current hardware or external-capture gates. |
| ENS-9 — Zotero ↔ MCP bibliography sync | Backlog; blocked in its description on connector/egress | Bibliographic workflow, not the all-356 hardware prerequisite. Current enabled-app list has no Zotero connector, and the sandbox cannot reach Zotero API/local Zotero. | No live sync is currently evidenced. Preserve as blocked; use no credential, do not send data, and do not claim the repo research bibliography was synchronized. |
| ENS-10 — Port greader GPUB reader to Android APK | Backlog | Separate Gempub/Android app work; no direct coverage of the owner’s hardware engineering order. | Its description records missing Android SDK/NDK/toolchain and upstream-host egress constraints. Do not claim APK build/device acceptance. A local format reader or format notes do not close it. |
| ENS-11 — DjVu vs GPUB compression shootout | Backlog | Nearest match to the current book-format research, but not to owner hardware sourcing. The chronology already records format distinctions; the Linear issue's planned same-source size/quality experiment is not established by that prose. | Do not mark complete based on conceptual comparison. Requires one lawful born-digital source, reproducible outputs/sizes, fidelity/reflow/searchability/image comparison, and retained experiment evidence; respect source licensing. |
| ENS-12 — Browse/select Xena wrappers from ZIP bundles | In Progress | Separate Android/Sneakers app restoration scope. It overlaps only a narrow project area and does not represent the 356-entry hardware order. The current issue includes ZIP LZMA, encrypted ZIP, static GRASP previews, separate ACE import, and Vault v3 parity. | Keep In Progress. Local Vault v3 format/implementation is recorded, but Android LZMA/encryption/rendering/ACE and exact-head CI acceptance remain open. Keep raw `.GL`/`.EXE` rejection and never execute recovered code. Round 77 reconciled new archive evidence without changing this acceptance or closing the issue. |

## Coverage gaps and sequencing

- **No Linear issue currently tracks the owner’s all-356 chip/document/BOM
  prerequisite, both-destination quote scope, or the owner-gated PR #274 merge.**
  The repository queue is the source of truth for this work; do not invent an
  issue or imply that ENS-12 covers it.
- No Linear issue represents the ordered native-schematic → VLSI/VHDL → NI →
  MATLAB → bootable-GEE sequence, or the later unfiled association document pack.
  Historical hardware research/HDL/GEE receipts remain scoped evidence, not
  completion of these gates.
- Current owner order overrides the default app queue for priority, but does
  not erase it: retain the separate app workstream and its named next task.
- Book source/rights research is separate from those two workstreams. ENS-11 is
  only a potentially related format experiment; it does not prove permission
  to reuse archival scores, recordings, scans, or maps.
- Don't change Linear status to match this map. The issue state describes Linear
  workflow, while local implementation and owner acceptance are distinct facts.

## Evidence checked

- Linear team ENS issue inventory, open/nonterminal and completed filters,
  project list, and the ENS-9–12 issue descriptions.
- `docs/backlog/queue.json` (`currentOwnerSequence`, both `activeWorkstreams`,
  `executionContract`, and `pi-hardware-price-shipping-eagle`).
- `docs/backlog/README.md`, `docs/app-restoration-backlog.md`, and
  `docs/backlog-execution-round-77-2026-11-17.md`.
- The queue and issue records were read only. No credentials, private inventory,
  or owner address details were copied into Linear or any external service.
