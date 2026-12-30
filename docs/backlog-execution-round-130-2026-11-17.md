# Backlog execution — round 130 (2026-11-17)

## Hardware research: inspect Banana Pi BPI-M1+ 14-sheet schematic set across SoC, DDR3, PMU, SATA, AP6330 WiFi/BT, and 40-pin GPIO for PI0035

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `b0a09b7a`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting all 14 schematic sheets of the Banana Pi BPI-M1+ schematic set Rev 1.0 (`PAPER-BPI-M1P-SCH` / `DOC-BPI-M1P-SCH`, title block `BPi-M1-PRO`) mirrored in the BPI-SINOVOIP/BPI-M1-Schematic repository at commit `4e73e91122a21235ea83c1ce77141517f5119747` (`BPi-M1-PRO-V1_0-20150202.pdf`, 1,023,018 bytes, SHA-256 `ba51f50689b9d3623c2bd402e3b2361b7f0e03e5c94ebcc16518a2453e0ecde1`). No new source files were fetched. Bounded extraction confirmed all 14 PDF pages, recording extraction receipt SHA-256 `6e5684f47ef5a0de790757d9b9d123d7065f3f0fc13eb808298c474ecbc6f9eb`.

Detailed review of the 14 schematic sheets established:
- **SoC Memory Bus & Core Power Architecture (Sheets 1–4)**:
  - Sheet 1 (CPU1): Allwinner A20 BGA441 DDR3 memory bus lines (`SA[15:0]`, `SDQ[31:0]`, `SBA[2:0]`, `SDQS[3:0]`, `SDQM[3:0]`) and power domains (`INTVDD`, `CPUVDD`, `DRAM-VCC`, `VCC-3V3`, `VDD25-SATA`).
  - Sheet 2 (CPU2): Peripheral I/O mapping for HDMI differential lines (`HTX0..HTX2`, `HTXC`), SATA transceivers (`TXP/N`, `RXP/N`), SD0 controller, GMAC RGMII, USB, TWI/I2C, and UART.
  - Sheet 3 (DDR3-16BITx2): Dual-chip DDR3 SDRAM layout forming 32-bit combined memory interface with reference termination.
  - Sheet 4 (Beside CPU): Bypass capacitor decoupling network, 24MHz master crystal oscillator, 32.768kHz RTC clock, and SATA impedance matching resistor `REXT-SATA`.
- **Power Management & PMU Configuration (Sheet 5)**:
  - Sheet 5 (PMU-AXP209): X-Powers AXP209 PMIC managing DC-DC1 ($3.3\text{V}$ system rail), DC-DC2 ($1.2\text{V}$ `INTVDD`), and DC-DC3 ($1.2\text{V}$ `CPUVDD`), plus internal LDOs and battery charge management.
- **Storage, Video, Audio & Expansion Subsystems (Sheets 6–11)**:
  - Sheet 6 (TF-USB-SATA): MicroSD card socket, dual USB 2.0 Host ports, and standard 7-pin native SATA data connector with 5V SATA peripheral power header.
  - Sheet 7 (CSI-HDMI): HDMI 1.4 Type-A receptacle with ESD protection array and 24-pin FPC CSI camera interface.
  - Sheet 8 (AUDIO-CVBS-LCD): Integrated 3.5mm TRRS audio/composite video jack, onboard electret microphone, and 40-pin RGB/LVDS LCD connector.
  - Sheet 9 (40-Pin Header): Expanded 40-pin Raspberry Pi Model B+ compatible GPIO expansion header (upgraded from 26-pin header on BPI-M1).
  - Sheet 10 (10/100/1000 RGMII Ethernet PHY): Realtek RTL8211E-VB RGMII Gigabit Ethernet transceiver with integrated RJ45 magnetic jack.
  - Sheet 11 (USB-OTG): Micro-USB OTG port with current-limited 5V power switch.
- **Wireless Subsystem & Hardware Identification (Sheets 12–14)**:
  - Sheet 12 (WIFI&BT): Integrated Ampak AP6330 SDIO WiFi / Bluetooth 4.0 combo module (BCM4330 baseband, dual-band 2.4/5GHz 802.11b/g/n, BT 4.0, U.FL and ceramic chip antenna options; alternative AP6210 footprint).
  - Sheet 13 (BLOCK): System-level architecture block diagram confirming A20 BGA-441PIN SoC, AXP209 PMU, RTL8211E-VB GbE PHY, AP6330 combo module, and dual DDR3 DRAM.
  - Sheet 14 (Identification & Differences): Documents hardware strapping resistor divider on `LRADC1` distinguishing BPI-M1 from BPI-M1+ in software, along with board power domain distribution summary.
- **Board Alignment**: Correlates with Banana Pi BPI-M1+ (`PI0035`). Confirms Allwinner A20 BGA441 pinout alignment with datasheet `DOC-ALLWINNER-A20-DS` and validates PMU power sequencing and AP6330 SDIO bus routing. Sourcing gaps remain: exact commercial orderable MPN suffix, active factory lifecycle, distributor stock authorization, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BPI-M1P-SCH` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record complete 14-sheet schematic analysis across CPU, DDR3, PMU, SATA, AP6330 WiFi/BT, 40-pin GPIO, GbE, and LRADC1 hardware strapping.
- Updated `board_platforms` configuration scope for PI0035 with verified schematic subsystem details.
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
