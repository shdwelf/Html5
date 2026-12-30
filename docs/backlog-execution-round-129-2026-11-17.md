# Backlog execution — round 129 (2026-11-17)

## Hardware research: inspect Banana Pi BPI-M1 13-sheet schematic set across SoC, DDR3, PMU, SATA, GbE, and USB OTG for PI0034

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `85a4c4c7`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting all 13 schematic sheets of the Banana Pi BPI-M1 schematic set Rev 1.4 (`PAPER-BPI-M1-SCH` / `DOC-BPI-M1-SCH`) mirrored in the BPI-SINOVOIP/BPI-M1-Schematic repository at commit `4e73e91122a21235ea83c1ce77141517f5119747` (`A20_Banana_Pi_V1.4_Schematic.pdf`, 1,029,915 bytes, SHA-256 `0bc6e6f1f3a2f3a6125039e1a8bbdd81fa04b39170e7e155bc81734bc17c3761`). No new source files were fetched. Bounded extraction confirmed all 13 PDF pages, recording extraction receipt SHA-256 `5f340866cebf702a8ebdc734be349bb8928ddb37494bf06013a7be177dd3f1c1`.

Detailed review of the 13 schematic sheets established:
- **SoC Core & Memory Bus Layout (Sheets 1–4)**:
  - Sheet 1 (Block Diagram): Highlights Allwinner A20 dual-core Cortex-A7 SoC in BGA441 package, dual 16-bit DDR3 SDRAM, X-Powers AXP209 PMU, and Realtek RTL8211E-VB RGMII GbE PHY.
  - Sheet 2 (CPU1): Documents DDR3 memory bus lines (`SA[15:0]`, `SDQ[31:0]`, `SBA[2:0]`, `SDQS[3:0]`, `SDQM[3:0]`) and core power rails (`INTVDD`, `CPUVDD`, `DRAM-VCC`, `VCC-3V3`, `VDD25-SATA`).
  - Sheet 3 (CPU2): Details peripheral bus mapping: HDMI (`HTX0..HTX2`, `HTXC`), SATA (`TXP/N`, `RXP/N`), SD0 (`SD0-CLK`, `SD0-CMD`, `SD0-D[3:0]`), GMAC RGMII (`ERXD[3:0]`, `ETXD[3:0]`, `ERXCK`, `ETXCK`), USB (`DP0..DP2`, `DM0..DM2`), TWI/I2C (`TWI1`, `PMU-SCK/SDA`), and UART console.
  - Sheet 4 (DDR3-16BITx2): Complete dual-chip DRAM interconnect topology with termination network and reference dividers (`DREF`).
- **Power Management, Clocking & Decoupling (Sheets 5 & 6)**:
  - Sheet 5 (Beside CPU): 24MHz system crystal oscillator (`OSC24MI/O`), 32.768kHz RTC clock (`CLK32K-IN/OUT`), SATA reference resistor `REXT-SATA`, and high-density bypass capacitance network.
  - Sheet 6 (PMU): X-Powers AXP209 power management unit providing DC-DC1 ($3.3\text{V}$ system rail), DC-DC2 ($1.2\text{V}$ `INTVDD`), and DC-DC3 ($1.2\text{V}$ `CPUVDD`), plus internal LDOs and single-cell Li-ion battery charging circuitry.
- **Peripheral Interfaces & I/O Protection (Sheets 7–12)**:
  - Sheet 7 (SD-USB-SATA): MicroSD card socket, dual USB 2.0 Host ports, and standard 7-pin native SATA data connector with 5V SATA peripheral power header.
  - Sheet 8 (CSI-HDMI): HDMI 1.4 Type-A receptacle with ESD suppression array and 24-pin FPC CSI camera interface.
  - Sheet 9 (Audio-LCD): 3.5mm stereo headphone jack, electret microphone circuit, and 40-pin RGB/LVDS LCD connector.
  - Sheet 10 (IR-CVBS-ExtPort): Infrared receiver module, composite analog CVBS jack, and 26-pin Raspberry Pi Model B compatible GPIO header.
  - Sheet 11 (GIGA-PHY): Realtek RTL8211E-VB RGMII Gigabit Ethernet transceiver with integrated RJ45 magnetic jack.
  - Sheet 12 (USB-OTG): Micro-USB OTG port with current-limited 5V power switch ($I = 6800 / R_{set} = 680\text{mA}$ limit, $V_{out} = 0.6 \times (1 + R_3/R_4)$).
  - Sheet 13 (Revision History): Records design revisions from Rev 1.0 through Rev 1.4 dated December 16, 2013 by Xlongtech Co. Ltd.
- **Board Alignment**: Correlates with Banana Pi BPI-M1 (`PI0034`). Confirms Allwinner A20 BGA441 pinout alignment with datasheet `DOC-ALLWINNER-A20-DS` and validates PMU power sequencing. Sourcing gaps remain: exact commercial orderable MPN suffix, active factory lifecycle, distributor stock authorization, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BPI-M1-SCH` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record complete 13-sheet schematic analysis across CPU, DDR3, PMU, SATA, Ethernet, and USB OTG subsystems.
- Updated `board_platforms` configuration scope for PI0034 with verified schematic subsystem details.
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
