# Backlog execution — round 118 (2026-11-17)

## Hardware research: inspect Torex XC6210 LDO regulator specifications for Blueberry-PI 4-layer design

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `c8dc5878`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing the ordering selection, pinout, and electrical characteristics of the Torex XC6210 High Current High Speed LDO Regulators datasheet (`PAPER-TOREX-XC6210`). No new source files were fetched.

Detailed review of the technical document excerpts established:
- **Ordering Selection & Package**: Suffix code `XC6210B332MR-G` explicitly breaks down as:
  - **Type B**: CE high-active enable input with no internal pull-down resistor.
  - **Output Voltage 332**: 3.3V nominal output voltage with $\pm 2\%$ accuracy.
  - **Package MR-G**: SOT-25 (SOT-25-5) package, embossed tape & reel packaging (3,000 pcs per reel), halogen-free and EU RoHS compliant.
- **Operating Ratings**: Input supply range $1.5\text{V}$ to $6.0\text{V}$, maximum output current up to $700\text{mA}$, low dropout voltage, and operating ambient temperature $-40^\circ\text{C}$ to $+85^\circ\text{C}$.
- **Board Alignment**: Corroborates the Blueberry-PI 4-layer design (`PI0315`) power rail placement `U$13` (recorded as `XC6210B332MR-G` SOT-25 in native EAGLE XML cad-elements-bom and upstream-bom-transcribed), matching DigiKey primary stock observation `STOCK-DK-XC6210` (`893-1075-1-ND`) and sourcing entry `SRC-XC6210-DK-CT`.

This corroborates the 3.3V LDO regulator footprint and electrical ordering code for PI0315.

However, distributor stock observations and manufacturer datasheet excerpts are not full power/thermal decoupling approval, current authorized manufacturer lifecycle verification, or a complete revision-matched assembly BOM. Procurement authorization remains unresolved. No schematic phase was started.

## Results and preserved gates

- Refined `PAPER-TOREX-XC6210` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified 3.3V ±2% output, B-type active-high CE, SOT-25 package code MR-G, and 3000 pcs/reel specification.
- Updated `board_platforms` configuration scope for Blueberry-PI 4-layer design (`PI0315`) to document verified 3.3V LDO placement U$13 (`XC6210B332MR-G`).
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
