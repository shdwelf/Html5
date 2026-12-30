# Backlog execution — round 127 (2026-11-17)

## Hardware research: inspect Xradio XR829 WLAN/Bluetooth SoC electrical rails, SDIO pinout, and clock requirements for PI0321 and PI0322

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `7cf8f6dc`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting Page 12 (Pinout Table Pin Functions for SDIO and Control Lines), Page 15 (Analog/Digital Power Supply Rails and Active Power Consumption), and Page 17 (Reference Clock Input Specifications) of the Xradio XR829 Single-Chip WLAN/Bluetooth Datasheet Rev 1.5 (`PAPER-YUZUKI-XR829`) mirrored in the YuzukiHD/YuzukiChameleon repository at commit `45c131bf828dbd401102a70109ff82ea67550f5a` (`Datasheet/XR829_Datasheet.pdf`, 2,097,805 bytes, SHA-256 `52053b3bb49d66a8f57c2289cae306581db98d5d910294168bf6dd9e67ce90e1`). No new source files were fetched. Bounded extraction selected PDF pages 1, 2, 3, 7, 11, 12, 15, 17, 25, 26, 29, and 32, recording extraction receipt SHA-256 `1f21b3f790632523203f3e57b614fdfbf65f0d649e9e627e610da9bae87a9c92`.

Detailed review of the extracted pages established:
- **Pinout Functions & Bus Interfaces (Pages 11 & 12)**: Table 2-1 specifies full 40-pin QFN assignments: SDIO host interface lines (pins 12 `SDIO_CMD`, 13 `SDIO_D0`, 14 `SDIO_D1`, 15 `SDIO_D3`, 16 `SDIO_CLK`, 17 `SDIO_D2`), clock request output (pin 18 `CLKREQO`), test mode enable (pin 19 `TEN`), and WLAN interrupt request (pin 35 `WIRQ`).
- **Power Supply Domains & Consumption (Page 15)**: Section 3 documents required supply rails:
  - Analog rails: TX power amplifier $V_{DD33\_PA} = 3.0\text{V}\dots 3.6\text{V}$ (typ $3.3\text{V}$); internal RX/TX LDOs $V_{DD14\_RX} / V_{DD14\_TX} = 1.4\text{V}\dots 2.0\text{V}$ (typ $1.5\text{V}$); clock domain $V_{DD12\_CLK} = 1.14\text{V}\dots 1.26\text{V}$ (typ $1.2\text{V}$).
  - Digital rails: I/O supply $V_{DD\_IO} = 1.62\text{V}\dots 3.6\text{V}$ (typ $3.3\text{V}$); eFuse supply $V_{DD25\_EF} = 2.3\text{V}\dots 2.7\text{V}$ (typ $2.5\text{V}$); core digital and RTC supplies $V_{DD12\_DIG} / V_{DD\_RTC} = 1.0\text{V}\dots 1.2\text{V}$ (typ $1.1\text{V}$).
  - Current consumption ($V_{BAT}=3.6\text{V}, V_{DDIO}=3.3\text{V}, 25^\circ\text{C}$): standby $0.78\mu\text{A}$; sleep $0.12\text{mA}$ (DC-DC mode) / $0.21\text{mA}$ (LDO mode); 20M RX (1M DSSS) $29\text{mA}$ (DC-DC) / $62\text{mA}$ (LDO); 20M TX @ 16dBm (11M DSSS) $145\text{mA}$ (DC-DC) / $192\text{mA}$ (LDO).
- **Reference Clock Requirements (Page 17)**: Section 4.1 specifies reference clock frequency range of $13\dots 52\text{MHz}$ (nominal $24\text{MHz}$) with $\pm 20\text{ppm}$ maximum frequency tolerance, stabilizing within $10\text{ms}$.
- **Package Dimensions & Reel Packaging (Pages 25, 26, 29)**: 40-pin QFN $5.0\text{ mm} \times 5.0\text{ mm}$ footprint with $0.40\text{ mm}$ pitch and $3.3\text{ mm} \times 3.3\text{ mm}$ exposed center ground pad; standard packaging at 490 pcs per tray and 4,900 pcs per tape & reel.
- **Board Alignment**: Correlates with YuzukiPI-Lizard (`PI0321`) and YuzukiPI-Chameleon (`PI0322`) wireless subsystem U3/U5 placement. Confirms SDIO interface compatibility with Allwinner H616 and V851s hosts, and verifies 3.3V/1.8V power domain requirements against onboard PMIC outputs (AXP313A / EA3059). Sourcing gaps remain: exact commercial orderable MPN suffix, active factory lifecycle, distributor stock authorization, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-YUZUKI-XR829` extracted pages to `[1, 2, 3, 7, 11, 12, 15, 17, 25, 26, 29, 32]` with extraction receipt SHA-256 `1f21b3f790632523203f3e57b614fdfbf65f0d649e9e627e610da9bae87a9c92`.
- Refined `PAPER-YUZUKI-XR829` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified SDIO pinout, 3.3V/1.5V/1.2V analog rails, 1.8V..3.3V digital I/O rail, 145mA TX current, and 24MHz reference clock specifications.
- Updated `board_platforms` configuration scope for PI0321 and PI0322 with verified wireless subsystem specifications.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-YUZUKI-XR829 --pages 1,2,3,7,11,12,15,17,25,26,29,32` — extraction verified (SHA-256 `1f21b3f790632523203f3e57b614fdfbf65f0d649e9e627e610da9bae87a9c92`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
