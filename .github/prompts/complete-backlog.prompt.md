---
description: Owner-provided task for safe, evidence-backed backlog implementation
agent: agent
---

## Owner-provided task

Work in shdwelf/Html5. Goal: make the maximum safe, verifiable progress toward completing the repository’s documented app-restoration backlog. Do not stop at an overview or another plan: inspect the current repository state, implement the highest-priority actionable work, run its tests, and update the backlog records to reflect only what the evidence supports.

Start by reading:

- .github/copilot-instructions.md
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
- Preserve catalog identities **106 public / 110 network / 2 private** and
  independent **38+68** volumes until reviewed changes justify updates. Retain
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
