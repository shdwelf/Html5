# Backlog execution — round 112 (2026-11-17)

## Hardware research: inspect BPI-M1 and BPI-M1+ maker schematic sets and subsystem ICs

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `a7070d63`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing the subsystem IC sheets of the Banana Pi BPI-M1 schematic set Rev 1.4 (`PAPER-BPI-M1-SCH`) and Banana Pi BPI-M1+ schematic set Rev 1.0 (`PAPER-BPI-M1P-SCH`) from the BPI-SINOVOIP/BPI-Schematics repository at commit `452a0bd6d31ad8114cbf78d4771155576e9190c9`. No new source files were fetched.

Detailed review of the schematic sets established:
- **BPI-M1 Schematic (`M1/M1-Schematic.pdf`, 13 pages)**:
  - **Sheet 1 (Block Diagram)**: Explicitly diagrams the MAIN CHIP as Allwinner A20 BGA-441PIN with dual 16-bit DDR3 SDRAM, SATA, HDMI, and 10/100/1000M Ethernet.
  - **Sheet 6 (Power Management)**: Names PMU U16 as X-Powers AXP209.
  - **Sheet 11 (Gigabit Ethernet)**: Names RGMII Ethernet PHY U20 as Realtek RTL8211E-VB (with RTL8211D configuration notes).
  - **Sheet 13 (Revision History)**: Records design revisions V1.00 through V1.2.
- **BPI-M1+ Schematic (`M1_Plus/M1_Plus-Schematic.pdf`, 14 pages)**:
  - **Sheet 13 (Block Diagram)**: Documents Allwinner A20 BGA-441PIN SoC and AXP209 PMU.
  - **Sheet 5 (Power Management)**: Details AXP209 PMU power distribution rails.
  - **Sheet 12 (Wireless Module)**: Documents Ampak AP6330 SDIO WiFi/Bluetooth combo module (with AP6210/AP6234 strapping notes).
  - **Sheet 14 (Hardware ID Notes)**: Documents LRADC1 voltage strapping distinguishing BPI-M1 from BPI-M1+ in software, along with an A20 pin utilization table.

This corroborates the primary SoC, PMIC, Ethernet PHY, and wireless module placements for Banana Pi BPI-M1 (`PI0034`) and BPI-M1+ (`PI0035`).

However, maker schematics alone do not establish exact orderable commercial MPN suffixes, factory reel/tray packaging codes, current distributor stock, or full revision-matched assembly BOMs for PI0034 and PI0035. Procurement authorization remains unresolved. No schematic phase was started.

## Results and preserved gates

- Refined `PAPER-BPI-M1-SCH` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified Sheet 1 A20 BGA-441PIN, Sheet 6 AXP209 PMU, Sheet 11 RTL8211E-VB GbE PHY, and Sheet 13 revision history.
- Refined `PAPER-BPI-M1P-SCH` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified Sheet 13 A20 BGA-441PIN, Sheet 5 AXP209 PMU, Sheet 12 AP6330 WiFi/BT module, and Sheet 14 LRADC1 board-ID strapping.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
