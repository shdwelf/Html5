# Supplied CTF database — local runtime repair

This tool repairs the **actual 439-record dataset** in the preserved imported
`apps/CTF_Problem_Database_Offline.html`. It does not substitute a sample list or
execute the original page. The original has a missing record separator, a block
of records inserted inside a solution, HTML script terminators inside data,
unsafe solution rendering and injected challenge/analytics scripts.

```sh
node tools/ctf-database/build-local.mjs
node tools/ctf-database/build-local.mjs --check
node --test tests/ctf-database.test.mjs
node tests/ctf-database-browser.mjs
```

Open `.cache/ctf-database/index.html` locally. It is one offline HTML file with
search, category/year/difficulty filters, sorting, text-only solution details,
filtered JSON downloads and a standalone HTML download that reboots offline.
The real Chromium tests require the locked npm browser dependencies; absence is
an error, never a skipped runtime result.

## Preservation and safety boundaries

- The builder requires the original's exact **128,737 bytes / SHA-256
  `64dcf23d944b0360af1e787e74fbce627aa7e3e3d5ec0a6608b11e63833c03ee`**.
- It applies two guarded structural repairs to a copy, then decodes only a tiny
  Acorn-validated data-literal grammar. No `eval`, VM, imported handler, exploit,
  shell snippet, live endpoint or uploader script is executed.
- All 439 records survive, including repeated names. The existing Babyrust
  solution tail is relocated, not invented. Two absent solution fields
  (zero-based indexes 56 and 59) become empty strings. Dataset SHA-256:
  `6952af5dfefdfc6a2a34026d91499425e76b4c0fcac0e909c73be46cd8e9a540`.
- Data raw-text delimiters are escaped; every displayed field uses text nodes.
  A hash-restricted CSP denies network, frames, objects, workers and forms.
  Only the authored UI executes. There are no cookies, account calls or storage.
- The CLI only writes `index.html` and `provenance.json` under the fixed ignored
  `.cache/ctf-database/` directory, refusing symlink outputs. It does not publish,
  expand a public allowlist, generate an APK or upload an artifact.
- Descriptions, flags, event details and solutions are **unverified imported
  assertions**. Repairing the dataset does not verify their historical accuracy,
  safety of running snippets, original licensing, or redistribution rights.
  Nothing offers scanning/exploitation of third-party services.

## Still open

A public app/catalog/XDC release needs an explicit provenance/rights decision,
reviewed packaging/allowlist updates and the corresponding browser/native CI.
The local browser result is not Android, physical-device or Webxdc acceptance.
The private/mixed source inventory stays ignored. See
`docs/backlog/queue.json` and `.github/prompts/complete-backlog.prompt.md`.
