# Backlog execution — round 125 (2026-11-17)

## Hardware research: inspect Nsiway NS2009 touchscreen controller pin definitions, SAR ADC operation, and I2C bus timing for PI0314 and PI0315

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `80d68522`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting Page 9 (Pin Descriptions for MSOP-10 and QFN-16L), Page 11 (Theory of Operation and SAR ADC resolution), and Page 15 (I2C Bus Timing Specifications) of the Nsiway NS2009 4-wire resistive touchscreen controller datasheet V1.1 (`PAPER-BB-NS2009`) mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60` (`Hardware/Datasheets/IC/NS2009EN.PDF`, 526,758 bytes, SHA-256 `ea7523673b1ff7badab3708916f6e5271ad836eb3a161ba0f711013d2dacd139`). No new source files were fetched. Bounded extraction selected PDF pages 5, 6, 7, 8, 9, 11, 15, 17, 18, and 19, recording extraction receipt SHA-256 `b16c918810d0588677c1feffcab85613bcd64ada10a20cfea1f6c94c10eeda88`.

Detailed review of the extracted pages established:
- **Pin Mapping & Functional Assignments (Page 9)**: Table 4 documents pin-level descriptions across both supported package geometries:
  - **MSOP-10**: Pin 1 ($V_{DD}$), Pin 2 ($XP$), Pin 3 ($YP$), Pin 4 ($XN$), Pin 5 ($YN$), Pin 6 ($GND$), Pin 7 ($\overline{PENIRQ}$), Pin 8 ($A0$), Pin 9 ($SCL$), Pin 10 ($SDA$). Corroborates the 10-pin MSOP layout placed on Blueberry-PI.
  - **QFN(3x3)-16L**: Pins 1..16 detail differential touch inputs, dual ground terminations ($GND$ at pins 3 and 10), address selection ($A0$, $A1$), battery monitor ($BAT$), and auxiliary input ($AUX$).
- **Theory of Operation & ADC Specifications (Page 11)**: Successive approximation register ADC (SAR ADC) operates across a $2.0\text{V}$ to $5.5\text{V}$ single-supply rail, supporting selectable 12-bit and 8-bit conversions with automatic internal reference switching for differential $X, Y, Z$ position measurement.
- **I2C Serial Bus Timing (Page 15)**: Table 7 establishes interface speed ratings at $+V_{DD} = 2.7\text{V}$, $C_{LOAD} = 50\text{pF}$: Standard Mode ($100\text{kHz}$), Fast Mode ($400\text{kHz}$), and High-Speed Mode (up to $3.4\text{MHz}$ for $C_b = 100\text{pF}$; $1.7\text{MHz}$ for $C_b = 400\text{pF}$).
- **Board Alignment**:
  - Correlates with Blueberry-PI 2-layer design (`PI0314`) and 4-layer design (`PI0315`) touch controller U$10 placement.
  - Resolves peripheral interface voltage compatibility ($2.0\dots 5.5\text{V}$) with the Allwinner V3s I2C domain.
  - Sourcing gaps remain open: generic family label NS2009 lacks commercial suffix and tape-and-reel ordercode; distributor stock, MOQ, active factory lifecycle, and full revision-matched assembly BOMs remain unverified. Rows `PI0314` and `PI0315` remain open without unauthorized procurement or schematic claims.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BB-NS2009` extracted pages to `[5, 6, 7, 8, 9, 11, 15, 17, 18, 19]` with extraction receipt SHA-256 `b16c918810d0588677c1feffcab85613bcd64ada10a20cfea1f6c94c10eeda88`.
- Refined `PAPER-BB-NS2009` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified pin descriptions, 2.0..5.5V SAR ADC operation, and 400kHz/3.4MHz I2C timing specifications.
- Updated `board_platforms` configuration scope for PI0314 and PI0315 with verified touchscreen controller electrical and bus ratings.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-NS2009 --pages 5,6,7,8,9,11,15,17,18,19` — extraction verified (SHA-256 `b16c918810d0588677c1feffcab85613bcd64ada10a20cfea1f6c94c10eeda88`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
