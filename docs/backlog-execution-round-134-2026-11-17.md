# Backlog execution — round 134 (2026-11-17)

## Hardware research: inspect Allwinner A31s datasheet across quad-core architecture, block diagram, DC electrical characteristics, crystal oscillators, power sequencing, and FBGA460 layout for Banana Pi BPI-M2 (PI0033)

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `d6c78ad5`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream.

Pull request #274 was previously merged into `main` on 2026-12-09T17:18:38Z (commit `fb115bcc`). Its associated hardware-schematic policy gate `pr274MergeConditionMet` remains strictly `false` because complete chip sourcing, technical documents, and full procurement BOMs for all 356 entries remain in progress per owner sequence in `docs/backlog/queue.json`.

Extracted and reviewed 13 key pages of the Allwinner A31s processor datasheet V1.5 (`DOC-ALLWINNER-A31S-DS` / `PAPER-ALLWINNER-A31S-DS`) mirrored in the BPI-SINOVOIP repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77` (`A31s/A31s_Datasheet_v1.5_20150510.pdf`, 1,701,053 bytes, SHA-256 `bad6e2a475e0cbad919e8aa9448b00a4e9009f2848ac58e004359d2b1efbbdd3`). No new source files were fetched. Bounded extraction confirmed pages `[1, 2, 3, 5, 9, 10, 28, 29, 30, 31, 32, 33, 34]`, recording extraction receipt SHA-256 `ee85db001adb676b012d9a97272d23f62d944c9c8293a882f8da84973e57938f`.

Detailed review of the extracted pages established:
- **Processor Core Architecture & Functional Block Diagram (Pages 1–10)**:
  - Page 5 (Overview): Quad-core ARM Cortex-A7 CPU architecture, PowerVR SGX544MP2 GPU, 2160p video decoding, and H.264 High Profile 1080p@60fps video encoding.
  - Page 9 (Features Summary & Physical Package): Up to 5 TWIs compliant with I2C/SCCB, P2WI (Push-Pull TWI up to 12MHz), One Wire Interface; physical package specification defining FBGA 460 balls, $0.80\text{ mm}$ ball pitch, $18.0\text{ mm} \times 18.0\text{ mm} \times 1.45\text{ mm}$.
  - Page 10 (Block Diagram): Figure 3-1 details Quad-Core Cortex-A7 CPU, PowerVR SGX544MP2 GPU, 16-channel DMA system, dual-channel DDR3/DDR3L/LPDDR2 memory controller, dual-channel display engine, camera sensor interface, and USB 2.0 Host/OTG interfaces.
- **Dedicated Power Pin Assignments (Page 28)**:
  - Dedicated supply balls are explicitly mapped: $V_{CC\text{-HDMI}}$ at ball U17, $V_{CC\text{-USB}}$ at ball T17, general I/O power domains $V_{CC\text{-PA}}$ through $V_{CC\text{-PM}}$ across banks M17/N17, D19, E8/F8, P16/R16/R17, E13, E7, E14, F9/F10, and U18, and real-time clock $V_{CC\text{-RTC}}$ at ball V19.
- **Electrical Ratings, DC Characteristics, Oscillators & Power Sequencing (Pages 29–32)**:
  - Page 29 (Absolute Maximum Ratings): Section 5.1 specifies maximum I/O current $-40\dots +40\text{mA}$, ESD stress ratings of $\pm 4\text{kV}$ HBM and $\pm 250\text{V}$ CDM, and maximum DC supply voltages: $V_{CC} = -0.3\dots 3.6\text{V}$ for general I/O, $V_{DD} = -0.3\dots 1.4\text{V}$ for internal digital core logic, $AV_{CC} = -0.3\dots 3.6\text{V}$ for analog blocks, $V_{CC\text{-DRAM}} = -0.3\dots 1.98\text{V}$ for DDR memory controller, and $V_{CC\text{-USB}} = -0.3\dots 3.6\text{V}$ for USB PHYs.
  - Page 30 (DC Electrical Characteristics & 24MHz Oscillator): Section 5.3 summarizes DC characteristics ($V_{IH} = 0.7 \times V_{CC}\dots V_{CC}+0.3\text{V}$, $V_{IL} = -0.3\dots 0.3 \times V_{CC}\text{V}$, internal pull-up/down resistance $50\dots 150\text{ k}\Omega$). Section 5.4 documents clock generation: 10 PLLs, main 24.000MHz fundamental oscillator ($\pm 40\text{ppm}$ tolerance at $25^\circ\text{C}$, $\pm 50\text{ppm}$ over temperature, $50\mu\text{W}$ drive level, 30–70% duty cycle), on-chip RC oscillator ($466.9\dots 867.1\text{kHz}$), and low-power 32.768kHz RTC oscillator.
  - Page 31 (32.768kHz Oscillator Characteristics): Crystal connected across LOSCI and LOSCO ($\pm 40\text{ppm}$ tolerance at $25^\circ\text{C}$, $\pm 50\text{ppm}$ over temperature, $50\mu\text{W}$ drive level, 30–70% duty cycle).
  - Page 32 (Power Up & Down Sequence): Section 5.5 details power-up timing and sequencing across `PWRIN`, `PWROK`, `VCC-RTC`, `VCC-3V3`, `VDD-CPU`, `VDD-GPU`, `VDD-SYS`, `VCC-DRAM`, `AVCC`, `VCC-CPUS`, and `AP-RESET#`, establishing that `PWROK` gating enforces stabilization of core and memory domains.
- **Ball Grid Map & JEDEC Package Dimensions (Pages 33–34)**:
  - Page 33 (Ball Map): Section 6.1 defines the complete ball map on a 22-column $\times$ 22-row matrix (columns 1..22, rows A..Y). Depopulated perimeter corners and center cavity leave exactly 460 balls.
  - Page 34 (Pin Dimension): Section 6.2 provides the mechanical package drawing for the FBGA460 package ($18.00\text{ mm} \times 18.00\text{ mm}$, $0.80\text{ mm}$ ball pitch, $0.40\text{ mm}$ ball diameter, $1.45\text{ mm}$ nominal height).
- **Board Alignment**: Correlates with BPI-M2 (`PI0033`) maker schematic set (design title `BPI-M2`, Sheet 1 CPU1 power rails, Sheet 5 PMIC U4 `AXP221s` with A31s hardware design checklist references, Sheet 10 GbE PHY U12 `RTL8211E-VB`, Sheet 11 Wi-Fi U30 `AP6181`). Chip document and schematic only; exact orderable commercial MPN suffix, tape/tray packing, board-revision population, and full assembly BOM remain unresolved.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Documented status of PR #274 (merged into `main` at commit `fb115bcc`); verified that the policy gate `pr274MergeConditionMet` remains strictly `false`.
- Updated `DOC-ALLWINNER-A31S-DS` extracted pages to `[1, 2, 3, 5, 9, 10, 28, 29, 30, 31, 32, 33, 34]` with extraction receipt SHA-256 `ee85db001adb676b012d9a97272d23f62d944c9c8293a882f8da84973e57938f`.
- Refined `PAPER-ALLWINNER-A31S-DS` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified quad-core Cortex-A7 architecture, PowerVR SGX544MP2 GPU, SoC block diagram, power pin assignments, DC electrical ratings, 24MHz/32.768kHz crystal oscillators, power sequencing, and FBGA460 mechanical geometry.
- Updated `board_platforms` configuration scope for PI0033 with verified architectural blocks, oscillator specifications, power sequencing, and JEDEC ball map corroborations.
- Rebuilt all 44 research outputs with `tools/pi-research/build.py` and updated `queue.json` delivery manifest receipt (`b74831e5fd0a3d8a99e785ad076e8671adb92d8bb2d8446a1806aa9fb1a70f5f`).
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id DOC-ALLWINNER-A31S-DS --pages 1,2,3,5,9,10,28,29,30,31,32,33,34` — extraction verified (SHA-256 `ee85db001adb676b012d9a97272d23f62d944c9c8293a882f8da84973e57938f`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `node --test tests/backlog-handoff.test.mjs` — passed (16 of 16 tests).
- `python3 -m unittest discover -s tests -p capsule_town_android_source_test.py -v` — passed (6 of 6 tests).
