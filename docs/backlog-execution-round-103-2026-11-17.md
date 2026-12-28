# Backlog execution — round 103 (2026-11-17)

## Hardware research: inspect Allwinner A31s package specification for Banana Pi BPI-M2

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `3f909cc2`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing selected page 9 of the already pinned Allwinner A31s processor datasheet V1.5 (`DOC-ALLWINNER-A31S-DS` / `PAPER-ALLWINNER-A31S-DS`). The byte-verified 1,701,053-byte PDF is mirrored in the BPI-SINOVOIP repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77`; its SHA-256 remains `bad6e2a475e0cbad919e8aa9448b00a4e9009f2848ac58e004359d2b1efbbdd3`. No new source file was fetched. The bounded extractor selected PDF pages 1, 2, 3, and 9, did not run document actions, and recorded extraction receipt SHA-256 `6786dde9d34e35fe10e9ed7582a5670e6934b66de6a9662740d399dad4aa4f79`.

Section 2 (Features Summary) on page 9 explicitly specifies the physical package:
`PACKAGE: FBGA 460 balls, 0.8mm ball pitch, 18mm x 18mm`.
This correlates with page 33's $22 \times 22$ ball map array ($484 - 24 \text{ corner depopulations} = 460$ balls) and provides physical package confirmation for the A31s processor referenced in the Banana Pi BPI-M2 schematic set (`DOC-BPI-M2-SCH` / `PAPER-BPI-M2-SCH`, PI0033). Cross-checking against the schematic set:
- Sheet 1: `CPU1` (sections U1A through U1L) matches the multi-bank A31s pin assignment.
- Sheet 5: PMIC `U4 AXP221s QFN69P0_4B8X8` layout notes reference the *A31s hardware design checklist*.
- Sheet 10: Gigabit Ethernet PHY `U12 RTL8211E-VB` (RGMII).
- Sheet 11: Wi-Fi module `U30 AP6181` (with unpopulated alternative `U6 NC\RTL8188EUS`).
- Sheet 3: DDR3 SDRAM `U2` and `U3` in FBGA96 package.

This strengthens the physical device record for PI0033 from a broad family name to a verified package format (`FBGA460`). However, neither the mirrored datasheet nor the board schematic set provides an orderable commercial SKU suffix, tape/tray packing specifier, current distributor stock, or a complete revision-matched assembly BOM. Exact fitted silicon population, active lifecycle status, and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `DOC-ALLWINNER-A31S-DS` extraction pages to `[1, 2, 3, 9]` with SHA-256 `6786dde9d34e35fe10e9ed7582a5670e6934b66de6a9662740d399dad4aa4f79`.
- Refined PI0033 platform chip description to note the verified FBGA460 package and schematic checklist references. Kept `exact_orderable_mpn_verified` and `complete_chip_sourcing` false.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id DOC-ALLWINNER-A31S-DS --pages 1,2,3,9` — extraction succeeded; document actions inert.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
