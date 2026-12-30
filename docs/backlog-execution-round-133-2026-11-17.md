# Backlog execution — round 133 (2026-11-17)

## Hardware research: inspect Allwinner A20 datasheet across architecture, block diagram, electrical ratings, oscillators, and FBGA441 layout for PI0034, PI0035, and PI0067

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `fd550637`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream. Note on PR #274 status: pull request #274 was previously merged into `main` on 2026-12-09T17:18:38Z (commit `fb115bcc`); its associated hardware-schematic policy gate `pr274MergeConditionMet` remains strictly `false` because complete chip sourcing, technical documents, and full procurement BOMs for all 356 entries remain in progress per owner sequence in `docs/backlog/queue.json`.

Extracted and inspected 14 key pages of the Allwinner A20 datasheet V1.5 (`PAPER-ALLWINNER-A20-DS` / `DOC-ALLWINNER-A20-DS`) mirrored in the BPI-SINOVOIP/Allwinner-Official-Documents repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77` (`A20/A20_Datasheet_v1.5_20150510.pdf`, 5,223,607 bytes, SHA-256 `9caaf17e9314725d67f4c07ca5d2683407efe45418ef8e22ae72c77ac4066678`). No new source files were fetched. Bounded extraction confirmed pages `[1, 2, 3, 5, 9, 10, 28, 30, 31, 32, 33, 34, 35, 36]`, recording extraction receipt SHA-256 `7187a4f547a2d1eb2963b68c14e06dac0e785b570aeed4d43b1e7cdad272c623`.

Detailed review established:
- **Processor Core Architecture & Functional Block Diagram (Pages 1–10)**:
  - Page 5 (Overview): Dual-core ARM Cortex-A7 CPU architecture, ARM Mali400 MP2 GPU, 2160p video decoding, and H.264 High Profile 1080p video encoding.
  - Page 9 (Features & Package): Physical package specification defining FBGA 441 balls, $0.80\text{ mm}$ ball pitch, $19.0\text{ mm} \times 19.0\text{ mm} \times 1.4\text{ mm}$.
  - Page 10 (Block Diagram): Figure 3-1 details dual-core Cortex-A7 with 32KB L1 instruction / 32KB L1 data cache per core, 256KB shared L2 cache, Mali400 MP2 GPU, dual-channel 32-bit DDR2/DDR3/DDR3L memory controller up to 2GB, integrated native SATA 3Gbps controller, GMAC GbE supporting RGMII and MII, dual display engine with HDMI 1.4, CVBS/VGA, and 24-bit RGB/LVDS LCD, 2x USB 2.0 Host and USB 2.0 OTG, 4x SD/MMC, 8x UART, 5x TWI/I2C, 4x SPI, CIR RX, and audio codec.
- **Pin Characteristics & Multiplexing (Page 28)**:
  - Documents multiplexed signals for AC97 audio interface (`AC97-DO`, `AC97-DI`, `AC97-MCLK`, `AC97-BCLK`, `AC97-SYNC`), Transport Stream interfaces (`TSx-D[7:0]`, `TSx-CLK`, `TSx-ERR`, `TSx-SYNC`, `TSx-DVLD`), Controller Area Network (`CAN-TX`, `CAN-RX`), and Smart Card interface (`SMC-RST`, `SMC-VPPEN`).
- **Electrical Ratings, Power Rails, Clocks & Timing (Pages 30–34)**:
  - Page 30 (Absolute Maximum Ratings): Storage temperature $-40\dots +125^\circ\text{C}$, I/O clamp current $-40\dots +40\text{mA}$, ESD ratings of $\pm 4\text{kV}$ HBM and $\pm 250\text{V}$ CDM, general I/O supply $V_{CC} -0.3\dots 3.6\text{V}$, core supply $V_{DD} -0.3\dots 1.4\text{V}$.
  - Page 31 (Recommended Operating Supply Voltages): Digital core supplies `VDD-CPU` and `VDD-SYS` $1.0\dots 1.4\text{V}$, RTC supply `VDD-RTC` $1.2\dots 1.4\text{V}$ (typical $1.3\text{V}$), PLL supply `VCC-PLL` $2.7\dots 3.3\text{V}$ (typical $3.0\text{V}$), `VCC-LVDS` $3.3\text{V}$, TV analog supplies `VCC-TVOUT` and `VCC-TVIN` $3.0\dots 3.6\text{V}$ (typical $3.3\text{V}$), and `VCC25-TVIN` $2.5\text{V}$.
  - Page 32 (Oscillator Characteristics): Fundamental 24MHz crystal oscillator specification ($\pm 50\text{ppm}$, $50\mu\text{W}$ drive level, 30–70% duty cycle) and 32.768kHz RTC crystal oscillator characteristics.
  - Pages 33–34 (Power Sequencing): Figure 5-1 and Figure 5-2 document complete power-up and power-down timing profiles, establishing that `PWROK` must remain low until all internal voltage domains stabilize, and documenting coordinated ramp-down upon `PWRON` de-assertion.
- **Physical Package Layout (Pages 35–36)**:
  - Page 35 (Pin Map): Complete $23 \times 23$ JEDEC ball grid matrix (columns 1..23, rows A..AC omitting I, O, Q, S, X, Z) with depopulated perimeter corners yielding exactly 441 balls.
  - Page 36 (Package Dimension): Detailed mechanical drawing of the $19.0\text{ mm} \times 19.0\text{ mm}$ FBGA441 package with $0.80\text{ mm}$ ball pitch.
- **Board Alignment**: Correlates with BPI-M1 (`PI0034`), BPI-M1 Plus (`PI0035`), and BPI-R1 (`PI0067`). Confirms Allwinner A20 FBGA441 silicon package characteristics, dual-core Cortex-A7 topology, power domains, 24MHz/32.768kHz oscillators, native SATA, and RGMII GMAC interfaces. Sourcing gaps remain: exact commercial orderable MPN suffix, active factory lifecycle, distributor stock authorization, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `DOC-ALLWINNER-A20-DS` and `PAPER-ALLWINNER-A20-DS` in `docs/catalogues/pi-component-evidence.json` to record 14-page extraction receipt `7187a4f547a2d1eb2963b68c14e06dac0e785b570aeed4d43b1e7cdad272c623` covering architecture, block diagram, peripheral pinout, electrical ratings, 24MHz/32.768kHz crystal oscillators, power sequencing, and FBGA441 pinout.
- Updated `board_platforms` configuration scope for PI0034, PI0035, and PI0067 with verified silicon subsystem details.
- Clarified PR #274 status: merged into `main` on 2026-12-09T17:18:38Z (commit `fb115bcc`); its associated hardware-schematic prerequisite policy gate `pr274MergeConditionMet` remains strictly `false`.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
