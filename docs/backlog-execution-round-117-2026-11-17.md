# Backlog execution — round 117 (2026-11-17)

## Hardware research: inspect Rockchip RV1103 order information and package specifications

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `dc1b8707`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing Section 2.1 (Order Information) and Section 2.3 (Package Dimension) of the Rockchip RV1103 Datasheet Rev 1.5 (`PAPER-LUCKFOX-RV1103`) mirrored in the LuckfoxTECH/Luckfox-Pico-docs repository at commit `fbf6a2bc22ebe02125205cfbae431e5e15267dcf` (`Docs/datasheets/Rockchip_RV1103_Datasheet_V1.5-20251212.pdf`, 2,008,835 bytes, SHA-256 `f8b04ac4d1f8eae552244835c81dd43c7a1e1ea8804be6bb697a23be02bab223`). No new source files were fetched. Bounded extraction selected pages 1, 2, 3, 15, 16, and 26, recording extraction receipt SHA-256 `92e5a187dc37864b94dc740c2c22a3953dd3c3c8a2a2ecf50aa2a91c23b81a75`.

Detailed review of the extracted pages established:
- **Order Information Table (Page 15)**: Section 2.1 explicitly defines the orderable device part number as **`RV1103G1`** (RoHS status: RoHS, package: QFN88, packaging quantity: 2,600 pcs by tray, device features: ARM Cortex-A7 + MCU + 512Mb DDR2). Section 2.2 documents top marking conventions (chip name, lot number, date code).
- **Package Dimensions (Page 16)**: Figure 2-1 specifies the QFN88 physical outline ($9\text{ mm} \times 9\text{ mm}$, $0.35\text{ mm}$ pitch).
- **Thermal Management (Page 26)**: Chapter 4 outlines thermal resistance ratings.

This document is preserved as a context-only silicon datasheet mirrored in Luckfox documentation for the Luckfox Pico series; it does not represent the RV1106G3/G2 silicon fitted to the catalogue Luckfox Pi A/B variants (`PI0327`–`PI0330`), which are separately documented under `PAPER-LUCKFOX-RV1106`. Its `catalogue_row_ids` remains empty (`[]`).

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-LUCKFOX-RV1103` extracted pages to `[1, 2, 3, 15, 16, 26]` with extraction receipt SHA-256 `92e5a187dc37864b94dc740c2c22a3953dd3c3c8a2a2ecf50aa2a91c23b81a75`.
- Refined `PAPER-LUCKFOX-RV1103` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified orderable device `RV1103G1`, QFN88 package, and 2,600 pcs/tray count, preserving empty catalogue row mapping.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-LUCKFOX-RV1103 --pages 1,2,3,15,16,26` — extraction verified (SHA-256 `92e5a187dc37864b94dc740c2c22a3953dd3c3c8a2a2ecf50aa2a91c23b81a75`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
