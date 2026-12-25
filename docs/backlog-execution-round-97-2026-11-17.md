# Backlog execution — round 97 (2026-11-17)

## Hardware research: one pinned RP2040 source tranche

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `1d5537b2b16dce4207359d7939c2e0028ef2fd7c`
**Worktree:** preserved all pre-existing dirty files; only the hardware evidence, generated hardware projections, the scoped test and this checkpoint are part of this tranche.

The official `raspberrypi/documentation` GitHub source was read at commit
`4cd2a62e2eed2fc26f5637d6415419f581cd2f47` (publisher commit date
2026-03-06T17:52:49Z). Commit/root-tree/path/blob membership was checked with the
maintained verifier; the 6,488-byte AsciiDoc blob SHA-1 is
`9de509e1f21fcca7266a51a809ae13e2091ac853` and SHA-256 is
`1c6b2481cc48e7801b3a926b4a56da932dc3b9f1ae73b94141791d523b3cad22`.

The selected manufacturer overview identifies RP2040 and its 7 × 7 mm QFN-56
package, names Pico/Pico W/Pico H/Pico WH as RP2040-based, links the separate
RP2040 datasheet, and states a permission for the named Pico and Pico W design
files. That is recorded as `DOC-RPI-RP2040-OVERVIEW` and
`PAPER-RPI-RP2040-OVERVIEW`, scoped to catalogue rows PI0027–PI0030. The overview
is not the datasheet or an assembled-board BOM. The linked datasheet and CAD files
were not acquired; no full orderable part number, revision-matched population,
stock, or expanded circuit rights are inferred.

**No completion gate changed:** all 356 catalogue entries remain open; there are
still zero complete procurement BOMs and zero schematic prerequisites met. The
new document is not counted as a white paper. No orders, seller messages,
address submissions, CAD execution, or source uploads occurred. The prior source,
price, shipping, and native-design evidence was not redated or replaced.

## Commands and results

- `node scripts/audit-app-source-inventory.mjs --out .cache/app-backlog/source-inventory-current.json` — passed; 196 source records, 106 public / 110 network / 2 private apps. Inventory remains ignored/private.
- `node --test tests/backlog-handoff.test.mjs tests/pi-research-policy.test.mjs` — **20 passed, 0 failed, 0 skipped**.
- Read-only GitHub API lookups and `tools/pi-research/component_sources.acquire(..., fetch=True, verify_pins=True)` — one exact public GitHub blob verified; no other host was queried.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — passed; regenerated the 44-file hardware evidence delivery.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_components.py -v` — **39 passed, 0 failed, 0 skipped**.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_research.py -v` — **76 passed, 0 failed, 0 skipped**.
- `node --test tests/pi-research-policy.test.mjs` — **4 passed, 0 failed, 0 skipped**.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all **44 output contents**, retained byte hashes, and manifest inputs match the offline rebuild.
- `git diff --check` — passed.

## Pull-request handling

GitHub inspection found no open PR for this head. PR #277 is merged and concerns
the Copilot review workflow; it was not treated as the requested hardware PR.
The current remote `main...arena/74f27a74-html5` comparison reports 26 commits
only on the head, 14 only on `main`, and 300 changed paths, including unrelated app,
Sneakers, and documentation work. A new PR from this fixed branch would therefore
bundle unrelated work. No PR was created, merged, or closed; no branch updates
were pushed, and no branch was switched or created. The hardware changes are kept
isolated from the other dirty worktree files.

## Remaining gates and next tranche

All356 chip/document/BOM prerequisites remain unfinished, including exact full
MPNs, assembly population, licensing by file, lifecycle, current traceable stock,
MOQ/carrier, both USVI delivery lanes, and full revision-matched BOMs. The separate
manufacturer-hosted RP2040 PDF and the actual design files were not fetched; this
session's network allowlist does not include those hosts. Continue with the next
unresolved authorized component source using permitted pinned sources, without
claiming the unavailable documents or inventory are absent. Only after the
all-entry sourcing/document/BOM gate may remaining schematics begin; PR274's
schematic merge condition remains unmet.
