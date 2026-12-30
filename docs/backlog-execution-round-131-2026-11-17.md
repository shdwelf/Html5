# Backlog execution — round 131 (2026-11-17)

## Hardware research: inspect Banana Pi BPI-M2 11-sheet schematic set across A31s SoC, AXP221s PMU, GbE PHY, and AP6181 WiFi for PI0033

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `2691d9d4`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting all 11 schematic sheets of the Banana Pi BPI-M2 schematic set Rev 1.1 (`PAPER-BPI-M2-SCH` / `DOC-BPI-M2-SCH`, title block `BPI-M2`) mirrored in the BPI-SINOVOIP/BPI-M2-Schematic repository at commit `e8ff114d68e4ef9a1a36413a29b47e4b2d075ebf` (`BPI-M2_V1_1_20150123.pdf`, 1,029,886 bytes, SHA-256 `06a6c026e632b4f5358034ea335f6068d8ef5ba81bc0fd3c72e2cf5fa9e81b67`). No new source files were fetched. Bounded extraction confirmed all 11 PDF pages, recording extraction receipt SHA-256 `30b2c12942475e7a9307ddaa4e3ffbbf5335f79a97bcbb5271a3962b322a36b5`.

Detailed review of the 11 schematic sheets established:
- **SoC Architecture & Memory Interconnect (Sheets 1–4)**:
  - Sheet 1 (CPU1): Allwinner A31s processor core U1: 32-bit DDR3 memory address/data lines (`SA[15:0]`, `SDQ[31:0]`, `SBA[2:0]`, `SDQS[3:0]`, `SDQM[3:0]`), CSI interface lines, and dedicated power rails (`VCC-HDMI=3.0V`, `VCC-USB=3.0V`, `VCC-DRAM` decoupling).
  - Sheet 2 (CPU2): A31s peripheral I/O mapping: SD/MMC boot options, GPIO lines (`PL8->WL-PMU-EN`, `PM2->NFC-ENABLE`), UART console, TWI/I2C, and `VCC-PM-CPUS=1.8V`.
  - Sheet 3 (DDR3-16BITx2): Dual 16-bit DDR3 DRAM chips in fly-by topology forming 32-bit wide system memory interface with discrete termination.
  - Sheet 4 (Beside CPU): High-density bypass capacitors positioned near CPU ball N16, 24MHz system crystal oscillator, 32.768kHz RTC crystal, and JTAG/CPUS debug test points.
- **Power Management & PMU Configuration (Sheet 5)**:
  - Sheet 5 (PMU): X-Powers AXP221s PMIC in QFN69 $8\text{ mm} \times 8\text{ mm}$ package managing DC-DC1 through DC-DC5, DLDO1..4, ALDO1..3, and ELDO1..3 power rails.
  - Documents Allwinner A31s hardware design checklist compliance: DLDO1 configured for $3.0\text{V}$ for Gigabit Ethernet PHY, $1.1\text{V}$ rail for WiFi subsystem, and single-cell Li-ion battery charging with NTC thermal protection.
- **Audio, Storage, USB & Camera (Sheets 6–8)**:
  - Sheet 6 (AUDIO-TF): MicroSD card slot with card detection switch, 3.5mm stereo headphone jack, and onboard electret microphone circuit.
  - Sheet 7 (USB): Quad USB 2.0 Host ports via onboard USB Hub controller / direct A31s EHCI/OHCI channels, plus Micro-USB OTG port with current limiter.
  - Sheet 8 (CSI): 24-pin FPC CSI camera interface connector (`CSI0-STBY-EN`, `CSI0-RESET#`, `CSI-MCLK`, `CSI-PCLK`).
- **Display, Gigabit Ethernet & Wireless (Sheets 9–11)**:
  - Sheet 9 (LCD-HDMI): HDMI 1.4 Type-A receptacle with ESD suppression arrays, 40-pin RGB/LVDS LCD connector, and backlight step-up driver.
  - Sheet 10 (GIGA-PHY): Realtek RTL8211E-VB RGMII Gigabit Ethernet transceiver (PHY address 001) with integrated RJ45 magnetic jack, $3.3\text{V}/2.5\text{V}/1.05\text{V}$ supply filtering.
  - Sheet 11 (WiFi): Ampak AP6181 single-chip SDIO 802.11b/g/n WiFi module U30 (Broadcom BCM43362 baseband) with ceramic chip antenna and optional U.FL RF connector (unpopulated U6 RTL8188EUS USB WiFi alternate footprint), Rev 1.1 dated January 23, 2015.
- **Board Alignment**: Correlates with Banana Pi BPI-M2 (`PI0033`). Confirms Allwinner A31s BGA460 pinout alignment with datasheet `DOC-ALLWINNER-A31S-DS` and validates AXP221s PMU rail sequencing, GbE PHY power, and AP6181 SDIO routing. Sourcing gaps remain: exact commercial orderable MPN suffix, active factory lifecycle, distributor stock authorization, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BPI-M2-SCH` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record complete 11-sheet schematic analysis across A31s SoC, dual DDR3, AXP221s PMIC, quad USB host, GbE, and AP6181 WiFi.
- Updated `board_platforms` configuration scope for PI0033 with verified schematic subsystem details.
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
