# Backlog execution — round 104 (2026-11-17)

## Hardware research: inspect Allwinner A20 package specification for Banana Pi BPI-M1, BPI-M1 Plus, and BPI-R1

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `ed146b1d`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing selected page 9 of the already pinned Allwinner A20 processor datasheet V1.5 (`DOC-ALLWINNER-A20-DS` / `PAPER-ALLWINNER-A20-DS`). The byte-verified 5,223,607-byte PDF is mirrored in the BPI-SINOVOIP repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77`; its SHA-256 remains `9caaf17e9314725d67f4c07ca5d2683407efe45418ef8e22ae72c77ac4066678`. No new source file was fetched. The bounded extractor selected PDF pages 1, 2, 3, and 9, did not run document actions, and recorded extraction receipt SHA-256 `7f2a3fb39d23980681f60045cfa6d000d4ee56f985393b05cd419fc647f0cfbb`.

Section Package on page 9 explicitly specifies the physical device package:
`Package: FBGA 441 balls, 0.80mm ball pitch, 19x19x1.4mm`.
This correlates with page 35's $21 \times 21$ pin map array (441 balls) and provides physical package confirmation for the A20 processor across three Banana Pi catalogue entries:
- **Banana Pi BPI-M1 (`PI0034`)**: Maker schematic `A20_Banana_Pi` Rev1.4 (`DOC-BPI-M1-SCH` / `PAPER-BPI-M1-SCH`) page 1 explicitly labels `A20 BGA-441PIN`; page 6 specifies PMU `AXP209`; page 11 specifies GbE PHY `RTL8211D/8211E`.
- **Banana Pi BPI-M1 Plus (`PI0035`)**: Maker schematic `BPi-M1-PRO` (`DOC-BPI-M1P-SCH` / `PAPER-BPI-M1P-SCH`) page 13 explicitly labels `A20 BGA-441PIN`; page 5 specifies PMU `AXP209`; page 10 specifies GbE PHY `RTL8211D/8211E`; page 12 specifies Wi-Fi/BT module `AP6330`.
- **Banana Pi BPI-R1 (`PI0067`)**: Associated with the same A20 FBGA441 platform.

This strengthens the physical device records for PI0034, PI0035, and PI0067 by verifying the exact FBGA441 package footprint and correlating it with schematic pinouts. However, neither the mirrored processor datasheet nor the board schematic sets provide an orderable commercial SKU suffix, tape/tray packing specifier, distributor stock traceability, or full revision-matched assembly BOMs. Exact fitted silicon population, active lifecycle status, and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `DOC-ALLWINNER-A20-DS` extraction pages to `[1, 2, 3, 9]` with SHA-256 `7f2a3fb39d23980681f60045cfa6d000d4ee56f985393b05cd419fc647f0cfbb`.
- Refined PI0034, PI0035, and PI0067 platform chip descriptions to record the verified FBGA441 package and schematic corroborations. Kept `exact_orderable_mpn_verified` and `complete_chip_sourcing` false across all rows.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id DOC-ALLWINNER-A20-DS --pages 1,2,3,9` — extraction succeeded; document actions inert.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
