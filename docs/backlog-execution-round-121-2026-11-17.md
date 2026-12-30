# Backlog execution — round 121 (2026-11-17)

## Hardware research: inspect Allwinner A31s electrical ratings and JEDEC ball map specifications for Banana Pi BPI-M2

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `90ea7704`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream.

Pull request #274 was previously merged into `main` on 2026-12-09T17:18:38Z (commit `fb115bcc`). Its associated hardware-schematic policy gate `pr274MergeConditionMet` remains strictly `false` because complete chip sourcing and full procurement BOMs for all 356 entries remain in progress per owner sequence in `docs/backlog/queue.json`.

Extracted and reviewed Section 4 Pin Description (Page 28 dedicated power pin assignments), Section 5.1 (Absolute Maximum Ratings, Page 29), and Section 6.1 (Ball Map, Page 33) of the Allwinner A31s processor datasheet V1.5 (`DOC-ALLWINNER-A31S-DS` / `PAPER-ALLWINNER-A31S-DS`). The byte-verified 1,701,053-byte PDF is mirrored in the BPI-SINOVOIP repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77` (`A31s/A31s_Datasheet_v1.5_20150510.pdf`, SHA-256 `bad6e2a475e0cbad919e8aa9448b00a4e9009f2848ac58e004359d2b1efbbdd3`). No new source files were fetched. Bounded extraction selected PDF pages 1, 2, 3, 9, 28, 29, and 33, recording extraction receipt SHA-256 `6723596a8ea67e0a593edf17583080d29e4d00666f5fd1303dc68805b87b5935`.

Detailed review of the extracted pages established:
- **Dedicated Power Pin Assignments (Page 28)**: Dedicated supply balls are explicitly mapped: $V_{CC\text{-HDMI}}$ at ball U17, $V_{CC\text{-USB}}$ at ball T17, general I/O power domains $V_{CC\text{-PA}}$ through $V_{CC\text{-PM}}$ across banks M17/N17, D19, E8/F8, P16/R16/R17, E13, E7, E14, F9/F10, and U18, and real-time clock $V_{CC\text{-RTC}}$ at ball V19.
- **Absolute Maximum Ratings (Page 29)**: Section 5.1 specifies maximum I/O current $-40\dots +40\text{mA}$, ESD stress ratings of $\pm 4\text{kV}$ HBM and $\pm 250\text{V}$ CDM, and maximum DC supply voltages: $V_{CC} = -0.3\dots 3.6\text{V}$ for general I/O, $V_{DD} = -0.3\dots 1.4\text{V}$ for internal digital core logic, $AV_{CC} = -0.3\dots 3.6\text{V}$ for analog blocks, $V_{CC\text{-DRAM}} = -0.3\dots 1.98\text{V}$ for DDR memory controller, and $V_{CC\text{-USB}} = -0.3\dots 3.6\text{V}$ for USB PHYs.
- **Ball Grid Map & JEDEC Geometry (Page 33)**: Section 6.1 defines the complete ball map on a 22-column $\times$ 22-row matrix (columns 1..22, rows A..Y). Depopulated perimeter corners and center cavity leave exactly 460 balls, confirming the physical FBGA460 package outline ($18\text{ mm} \times 18\text{ mm}$, $0.80\text{ mm}$ ball pitch) referenced in BPI-M2 (`PI0033`) maker schematic Sheet 5 design checklist notes.
- **Board Alignment & Role**: Correlates with BPI-M2 maker schematic set (design title `BPI-M2`, Sheet 1 CPU1 power rails, Sheet 5 PMIC U4 `AXP221s`, Sheet 10 GbE PHY U12 `RTL8211E-VB`, Sheet 11 Wi-Fi U30 `AP6181`). Chip document and schematic only; exact orderable commercial MPN suffix, tape/tray packing, board-revision population, and full assembly BOM remain unresolved.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Documented status of PR #274 (merged into `main` at commit `fb115bcc`); verified that the policy gate `pr274MergeConditionMet` remains strictly `false`.
- Updated `DOC-ALLWINNER-A31S-DS` extracted pages to `[1, 2, 3, 9, 28, 29, 33]` with extraction receipt SHA-256 `6723596a8ea67e0a593edf17583080d29e4d00666f5fd1303dc68805b87b5935`.
- Refined `PAPER-ALLWINNER-A31S-DS` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified power pin balls, absolute maximum electrical ratings, and 22x22 JEDEC ball grid map for FBGA460.
- Updated `board_platforms` configuration scope for PI0033 with verified power rail ranges and JEDEC ball map corroborations.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id DOC-ALLWINNER-A31S-DS --pages 1,2,3,9,28,29,33` — extraction verified (SHA-256 `6723596a8ea67e0a593edf17583080d29e4d00666f5fd1303dc68805b87b5935`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
