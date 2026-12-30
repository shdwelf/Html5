# Backlog execution — round 120 (2026-11-17)

## Hardware research: inspect Allwinner A20 electrical ratings and JEDEC pin map specifications for Banana Pi BPI-M1, BPI-M1 Plus, and BPI-R1

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `48ce8180`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing Section 5.1 (Absolute Maximum Ratings), Section 5.2 (Recommended Operating Conditions), and Section 6.1 (Pin Map) of the Allwinner A20 processor datasheet V1.5 (`DOC-ALLWINNER-A20-DS` / `PAPER-ALLWINNER-A20-DS`). The byte-verified 5,223,607-byte PDF is mirrored in the BPI-SINOVOIP repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77` (`A20/A20_Datasheet_v1.5_20150510.pdf`, SHA-256 `9caaf17e9314725d67f4c07ca5d2683407efe45418ef8e22ae72c77ac4066678`). No new source files were fetched. Bounded extraction selected PDF pages 1, 2, 3, 9, 30, 31, and 35, recording extraction receipt SHA-256 `ce8ed9f6c037b3a2279fb6cb7c9d74346270cf75daabc058f5a984c0aa8a0055`.

Detailed review of the extracted pages established:
- **Absolute Maximum Ratings (Page 30)**: Section 5.1 specifies storage temperature $T_{stg} = -40^\circ\text{C}\dots +125^\circ\text{C}$, maximum I/O pin current $-40\dots +40\text{mA}$, electrostatic discharge (ESD) stress ratings of $\pm 4\text{kV}$ HBM and $\pm 250\text{V}$ CDM, and maximum DC supply voltages: $V_{CC} = -0.3\dots 3.6\text{V}$ for I/O, $V_{DD} = -0.3\dots 1.4\text{V}$ for internal digital logic, and $AV_{CC} = -0.3\dots 3.6\text{V}$ for analog blocks.
- **Recommended Operating Conditions (Page 31)**: Section 5.2 details core power rail operating ranges: CPU logic $V_{DD\text{-CPU}} = 1.0\dots 1.4\text{V}$, system logic $V_{DD\text{-SYS}} = 1.0\dots 1.4\text{V}$, real-time clock $V_{DD\text{-RTC}} = 1.2\dots 1.4\text{V}$ (typ $1.3\text{V}$), phase-locked loop $V_{CC\text{-PLL}} = 2.7\dots 3.3\text{V}$ (typ $3.0\text{V}$), LVDS display output $V_{CC\text{-LVDS}} = 3.3\text{V}$, and TV-OUT DAC $V_{CC\text{-TVOUT}} = 3.0\dots 3.6\text{V}$ (typ $3.3\text{V}$).
- **Ball Grid Assignment & JEDEC Pinout (Page 35)**: Section 6.1 defines the complete pin map on a 23-column $\times$ 23-row matrix (columns 1..23, rows A..AC, omitting letters I, O, Q, S, X, and Z per standard JEDEC rules). Corner ball depopulation leaves exactly 441 balls, corroborating the physical FBGA441 footprint ($19\text{ mm} \times 19\text{ mm} \times 1.4\text{ mm}$, $0.80\text{ mm}$ pitch) across Banana Pi BPI-M1 (`PI0034`), Banana Pi BPI-M1 Plus (`PI0035`), and Banana Pi BPI-R1 (`PI0067`).
- **Board Alignment & Limitations**: Correlates with maker schematics for BPI-M1 (design title `A20_Banana_Pi` Rev1.4, page 1 `A20 BGA-441PIN`, page 6 `AXP209` PMU, page 11 `RTL8211D/E` GbE PHY) and BPI-M1+ (title `BPi-M1-PRO`, page 13 `A20 BGA-441PIN`, page 5 `AXP209` PMU, page 12 `AP6330` Wi-Fi/BT combo). However, neither the mirrored processor datasheet nor maker schematic sets provide an orderable commercial SKU suffix, tape/tray packing specifier, distributor stock traceability, or full revision-matched assembly BOMs. Exact fitted silicon population, active lifecycle status, and procurement authorization remain unresolved.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `DOC-ALLWINNER-A20-DS` extracted pages to `[1, 2, 3, 9, 30, 31, 35]` with extraction receipt SHA-256 `ce8ed9f6c037b3a2279fb6cb7c9d74346270cf75daabc058f5a984c0aa8a0055`.
- Refined `PAPER-ALLWINNER-A20-DS` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified absolute ratings, recommended operating supply voltages, and 23x23 JEDEC ball grid pin map for FBGA441.
- Updated `board_platforms` configuration scope for PI0034, PI0035, and PI0067 with verified power rail ranges and JEDEC pin map corroborations.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id DOC-ALLWINNER-A20-DS --pages 1,2,3,9,30,31,35` — extraction verified (SHA-256 `ce8ed9f6c037b3a2279fb6cb7c9d74346270cf75daabc058f5a984c0aa8a0055`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
