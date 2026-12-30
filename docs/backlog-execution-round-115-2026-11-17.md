# Backlog execution — round 115 (2026-11-17)

## Hardware research: inspect Allwinner H616 product brief and architectural specifications for Yuzuki Chameleon

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `8dba9c29`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing all 4 pages of the Allwinner H616 Product Brief (`PAPER-YUZUKI-H616-BRIEF`) from the YuzukiHD/YuzukiChameleon repository at commit `45c131bf828dbd401102a70109ff82ea67550f5a` (`Datasheet/h616-brief.pdf`, 121,719 bytes, SHA-256 `35cb7bf4b3ce56af131787eda2559bb2e8bb425051a63a42a0600ef46480ef30`). No new source files were fetched.

Detailed review of the product brief established:
- **Processor & Memory Architecture (Page 1)**: Defines the H616 application processor as integrating a quad-core 64-bit ARM Cortex-A53 CPU cluster, an ARM Mali G31 MP2 GPU (supporting OpenGL ES 3.2, Vulkan 1.1, and OpenCL 2.0), and a 32-bit memory controller supporting DDR4/DDR3/DDR3L/LPDDR3/LPDDR4 interfaces up to 4GB capacity, alongside SD3.0, eMMC 5.0, and 8-bit NAND flash interfaces.
- **Multimedia Engine & Display Interfaces (Page 2)**: Documents multi-format video decoding up to 4K@60fps (and 6K@30fps H.265), VP9 Profile 2, AVS2 JiZhun 10-bit, and H.264 encoding; display output via HDMI 2.0a (4K@60fps) and TV CVBS; integrated audio HUB with two DAC channels and three embedded I2S/PCM interfaces.
- **System Block Diagram (Page 3)**: Details peripheral connectivity including USB 2.0 OTG $\times 1$, USB 2.0 Host $\times 3$, Gigabit Ethernet EMAC (10/100/1000 Mbps with internal EPHY interface), SPI, UART, PWM, TWI, hardware Crypto Engine, SID, and ARM TrustZone security extensions.
- **Application Context (Page 4)**: Illustrates typical OTT Box system topology and retains Allwinner's 2019 copyright notice.

This corroborates the primary SoC platform designation and functional interface capabilities of the Yuzuki Chameleon (`PI0322`).

However, an Allwinner product brief is a high-level marketing and architectural overview, not a full silicon datasheet, ball/pinout map, package dimension specification, or revision-matched board assembly BOM for PI0322. Exact orderable MPN suffix and as-fitted DDR RAM/storage population remain unverified. Procurement authorization remains unresolved. No schematic phase was started.

## Results and preserved gates

- Refined `PAPER-YUZUKI-H616-BRIEF` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified quad Cortex-A53 CPU, Mali G31 MP2 GPU, 32-bit DDR3/DDR4/LPDDR3/LPDDR4 memory subsystem, and system block diagram.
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
