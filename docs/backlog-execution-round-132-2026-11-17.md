# Backlog execution — round 132 (2026-11-17)

## Hardware research: inspect Allwinner A83T datasheet across architecture, EMAC/CSI pinout, electrical ratings, 24MHz crystal, and FCBGA345 layout for PI0045

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `7a978371`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting 15 key pages of the Allwinner A83T datasheet V1.3 (`PAPER-ALLWINNER-A83T-DS` / `DOC-ALLWINNER-A83T-DS`) mirrored in the BPI-SINOVOIP/Allwinner-Official-Documents repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77` (`A83T/A83T_Datasheet_v1.3_20150510.pdf`, 1,739,820 bytes, SHA-256 `1491f25bf394df7c8d41f07179a039f33a3d7767f6ba298853d5eaa260653229`). No new source files were fetched. Bounded extraction confirmed pages `[1, 2, 3, 5, 11, 12, 13, 27, 28, 29, 30, 31, 32, 33, 34]`, recording extraction receipt SHA-256 `88b06439f2a22cddaaa4c96b31ae85d7acb6575daf1720c57efff72435e3923f`.

Detailed review established:
- **Processor Architecture & Functional Subsystems (Pages 1–12)**:
  - Page 5 (Overview): Octa-core ARM Cortex-A7 CPU architecture, PowerVR SGX544MP1 GPU, and 1080p multi-format video decoding engine.
  - Page 11 (Features & Package): Physical package specification defining FCBGA 345 balls, $0.65\text{ mm}$ ball pitch, $14.0\text{ mm} \times 14.0\text{ mm}$.
  - Page 12 (Block Diagram): Figure 3-1 details dual-cluster octa-core Cortex-A7 with 256KB L1 / 512KB L2 caches per quad-core cluster, PowerVR SGX544MP1 GPU, dual-channel 32-bit memory controller supporting DDR3, DDR3L, LPDDR2, and LPDDR3, display subsystem (MIPI DSI 4-lane, LVDS, RGB LCD, HDMI 1.4 with HDCP 1.2 at 1080p60), camera inputs (MIPI CSI 4-lane, 8M ISP, parallel CSI), EMAC with RGMII/MII, USB 2.0 DRD, USB Host EHCI/OHCI, USB HSIC, 4x TWI, 2x SPI, 6x UART, and RSB.
- **Pin Multiplexing & Signal Mapping (Pages 13, 27)**:
  - Page 13 (Pin Characteristics Header): Defines ball assignment classification, default multiplexing, direction, reset states, internal pull-up/down resistors, and I/O buffer drive strength.
  - Page 27 (EMAC & CSI Pin List): Documents CSI sensor interface signals (`CSI_PCLK`, `CSI_MCLK`, `CSI_HSYNC`, `CSI_VSYNC`, `CSI_D[9:0]`) and Gigabit Ethernet Media Access Controller RGMII signals (`RGMII-RXD[3:0]`, `RGMII-RXCK`, `RGMII-RXCTL`, `RGMII-TXD[3:0]`, `RGMII-TXCK`, `RGMII-TXCTL`, `MDC`, `MDIO`).
- **Electrical Limits, Clocks & Timing (Pages 28–32)**:
  - Page 28 (Absolute Maximum Ratings): Storage temperature range $-40\dots +125^\circ\text{C}$, I/O clamp current $-40\dots +40\text{mA}$, core power domains (`VDD-SYS`, `VDD-CPUA`, `VDD-CPUB`, `VDD-CPUS`, `VDD-GPU`) $-0.3\dots 1.3\text{V}$, DRAM rail `VCC-DRAM` $-0.3\dots 1.65\text{V}$, system analog `VDD18` $-0.3\dots 1.98\text{V}$, USB PHY supply `VCC33-USB` $-0.3\dots 3.6\text{V}$.
  - Page 29 (Recommended Operating Conditions): Operating ambient temperature $T_A -20\dots +70^\circ\text{C}$, core rails $0.7\dots 1.1\text{V}$ (typical $0.9\text{V}$), system analog `VDD18` $1.62\dots 1.98\text{V}$ (typical $1.8\text{V}$), `VCC-DRAM` $1.14\dots 1.575\text{V}$, `VCC33-USB` $3.0\dots 3.45\text{V}$ (typical $3.3\text{V}$), `VCC12-HSIC` $1.08\dots 1.32\text{V}$ (typical $1.2\text{V}$).
  - Page 30 (24MHz Oscillator Characteristics): Fundamental oscillation mode at $24.000\text{MHz}$, frequency tolerance $\pm 50\text{ppm}$, drive level $300\mu\text{W}$ max, equivalent load capacitance $12\dots 22\text{pF}$ (typical $18\text{pF}$), series resistance ESR $25\Omega$.
  - Pages 31–32 (Power Sequencing): Figure 5-1 and Figure 5-2 document exact power-up and power-down timing profiles across `VDD18`, `VDD-SYS`, `VDD-CPUA/B`, `VCC-DRAM`, and I/O domains.
- **Physical Package Layout (Pages 33–34)**:
  - Page 33 (Pin Map): Top view of the 345-pin FCBGA package across a $21 \times 21$ JEDEC ball grid (columns 1..21, rows A..AA omitting I, O, Q, S, X, Z) with perimeter depopulation and central core thermal/ground cavity.
  - Page 34 (Package Dimension): Mechanical outline dimensions of the $14.0\text{ mm} \times 14.0\text{ mm}$ FCBGA package with $0.65\text{ mm}$ ball pitch.
- **Board Alignment**: Correlates with Banana Pi BPI-M3 (`PI0045`). Confirms Allwinner A83T FCBGA345 silicon package characteristics, dual-cluster octa-core Cortex-A7 topology, power domains, 24MHz reference crystal, and RGMII EMAC interface. Sourcing gaps remain: exact commercial orderable MPN suffix, active factory lifecycle, distributor stock authorization, maker schematics, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `DOC-ALLWINNER-A83T-DS` and `PAPER-ALLWINNER-A83T-DS` in `docs/catalogues/pi-component-evidence.json` to record 15-page extraction receipt `88b06439f2a22cddaaa4c96b31ae85d7acb6575daf1720c57efff72435e3923f` covering architecture, block diagram, EMAC/CSI multiplexing, electrical limits, 24MHz crystal, power sequencing, and FCBGA345 pinout.
- Updated `board_platforms` configuration scope for PI0045 with verified silicon subsystem details.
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
