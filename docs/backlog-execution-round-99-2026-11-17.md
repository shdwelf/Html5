# Backlog execution — round 99 (2026-11-17)

## Hardware research: inspect the RV1106 ordering table for Luckfox Pi variants

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `06a0d10b`

Continued the all-356-entry chip/document/BOM-first workstream by reviewing
selected page 16 of the already pinned `PAPER-LUCKFOX-RV1106` datasheet. The
existing byte-verified 2,536,052-byte PDF is from the Luckfox Pico documentation
repository at commit `fbf6a2bc22ebe02125205cfbae431e5e15267dcf`; its SHA-256 remains
`7f864196abe85c056daab96908d77ca6b6e0e55482bb074c203164d84dab5fe0`. No new
source file was fetched. The bounded extractor selected only page 16, did not run
document actions, and recorded extraction receipt SHA-256
`178acd4075025a39acfcc8d0abb41d7cc3936c99832d857e466eebab3c4804e8`.

The order-information table lists RV1106G2 and RV1106G3 as RoHS QFN128 devices.
It distinguishes G2 (1Gb DDR3L and 5 MP at 30 FPS) from G3 (2Gb DDR3L and 8 MP at
15 FPS), and gives separate tray/box packing counts. It also lists a distinct
RV1106 BGA313 device. The source prints “8.820 pcs per outer box”; that formatting
is preserved as printed, not interpreted. This strengthens the chip-variant
technical record for Luckfox Pi A/A W and B/B W (PI0327–PI0330), whose board page
already maps those models to G3 and G2, respectively.

This is still a selected-page datasheet review from a board-maker repository,
not a direct Rockchip authentication, revision-matched populated-board BOM,
current distributor stock, procurement quantity, or order approval. The QFN128
chip variants do not complete the full Pi board assembly BOM. Exact PCB revision,
revision-specific fitted population, eMMC, wireless module, lifecycle, traceable
stock and both USVI delivery lanes remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated the existing `PAPER-LUCKFOX-RV1106` extraction/review scope to include
  page 16 and linked it only to PI0327–PI0330.
- No new source, byte-verified file, technical-document record, actual whitepaper,
  component-sourcing lead, or BOM line was added. Source/document totals remain
  88 files / 72,871,260 bytes, 110 sources, 41 technical documents and 2 actual
  whitepapers.
- All **356** catalogue rows remain open. Complete chip sourcing **0**, complete
  procurement BOMs **0**, and schematic prerequisites met **0**.
- No stock or price observation, seller contact, purchase, recipient detail,
  connected-app write, linked download or downloaded-code execution occurred.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-LUCKFOX-RV1106 --pages 16` — extraction succeeded for selected page 16; document actions not executed.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_components.py -v` — **41 passed, 0 failed, 0 skipped**.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_research.py -v` — **76 passed, 0 failed, 0 skipped**.
- `node --test tests/backlog-handoff.test.mjs tests/pi-research-policy.test.mjs` — **20 passed, 0 failed, 0 skipped**.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all **44 output contents**, retained hashes and manifest inputs match the offline rebuild.
- `node --test tests/business-banking-policy.test.mjs tests/pi-research-policy.test.mjs tests/backlog-handoff.test.mjs tests/gusd-research-guide.test.mjs tests/wikiinajar.test.mjs tests/pi-hdl-policy.test.mjs` — **62 passed, 0 failed, 0 skipped**.
- `git diff --check` and `node --check tools/wikiinajar/public-corpus-policy.mjs` — passed.

## Next work

Continue with exact board-revision and assembly sourcing/BOM evidence for all 356
entries. A chip datasheet/order table is not a full assembly BOM or live stock
source. Preserve all remaining sourcing, documentation and BOM gates before any
remaining schematic work.
