# Backlog execution — round 122 (2026-11-17)

## Hardware research: inspect Allwinner A83T electrical ratings and JEDEC pin map specifications for Banana Pi BPI-M3

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `bc5fec34`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing Section 5.1 (Absolute Maximum Ratings), Section 5.2 (Recommended Operating Conditions), and Section 6.1 (Pin Map) of the Allwinner A83T octa-core processor datasheet V1.3 (`DOC-ALLWINNER-A83T-DS` / `PAPER-ALLWINNER-A83T-DS`). The byte-verified 1,739,820-byte PDF is mirrored in the BPI-SINOVOIP repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77` (`A83T/A83T_Datasheet_v1.3_20150510.pdf`, SHA-256 `1491f25bf394df7c8d41f07179a039f33a3d7767f6ba298853d5eaa260653229`). No new source files were fetched. Bounded extraction selected PDF pages 1, 2, 3, 11, 28, 29, and 33, recording extraction receipt SHA-256 `d8844e27490b632739cc6ac9db1bab5432e9426a3e5dfdb8ec3977b0718b5a61`.

Detailed review of the extracted pages established:
- **Absolute Maximum Ratings (Page 28)**: Section 5.1 specifies storage temperature $T_{stg} = -40^\circ\text{C}\dots +125^\circ\text{C}$, maximum I/O pin current $-40\dots +40\text{mA}$, core supply rails $V_{DD\text{-SYS}}$, $V_{DD\text{-CPUA}}$, $V_{DD\text{-CPUB}}$, $V_{DD\text{-CPUS}}$, and $V_{DD\text{-GPU}}$ all bounded at $-0.3\dots 1.3\text{V}$, memory controller $V_{CC\text{-DRAM}} = -0.3\dots 1.65\text{V}$, $V_{DD18} = -0.3\dots 1.98\text{V}$, and $V_{CC33\text{-USB}} = -0.3\dots 3.6\text{V}$.
- **Recommended Operating Conditions (Page 29)**: Section 5.2 details operating ambient temperature $T_a = -20^\circ\text{C}\dots +70^\circ\text{C}$, core rails $V_{DD\text{-CPUA}} / V_{DD\text{-CPUB}} / V_{DD\text{-SYS}} = 0.7\dots 1.1\text{V}$ (typ $0.9\text{V}$), $V_{DD18} = 1.62\dots 1.98\text{V}$ (typ $1.8\text{V}$), $V_{CC\text{-DRAM}} = 1.14\dots 1.575\text{V}$, and $V_{CC33\text{-USB}} = 3.0\dots 3.45\text{V}$ (typ $3.3\text{V}$).
- **Ball Grid Map & FCBGA345 Package Layout (Page 33)**: Section 6.1 defines the complete pin map on a 21-column $\times$ 21-row matrix (columns 1..21, rows A..AA, omitting letters I, O, Q, S, X, and Z per standard JEDEC BGA conventions). Depopulated perimeter and cavity leave exactly 345 balls, confirming the physical FCBGA345 package outline ($14\text{ mm} \times 14\text{ mm}$, $0.65\text{ mm}$ ball pitch) corresponding to the A83T processor label on the Banana Pi BPI-M3 (`PI0045`).
- **Board Alignment & Role**: Provides chip-level electrical ratings and physical footprint confirmation for the A83T processor fitted to BPI-M3 (`PI0045`). The board itself still lacks maker schematic, commercial orderable MPN suffix, tape/tray packing specifier, distributor stock traceability, or full assembly BOM corroboration.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `DOC-ALLWINNER-A83T-DS` extracted pages to `[1, 2, 3, 11, 28, 29, 33]` with extraction receipt SHA-256 `d8844e27490b632739cc6ac9db1bab5432e9426a3e5dfdb8ec3977b0718b5a61`.
- Refined `PAPER-ALLWINNER-A83T-DS` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified absolute maximum electrical ratings, recommended operating supply conditions, and 21x21 JEDEC ball grid map for FCBGA345.
- Updated `board_platforms` configuration scope for PI0045 with verified power rail ranges, operating temperatures, and JEDEC ball map corroborations.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id DOC-ALLWINNER-A83T-DS --pages 1,2,3,11,28,29,33` — extraction verified (SHA-256 `d8844e27490b632739cc6ac9db1bab5432e9426a3e5dfdb8ec3977b0718b5a61`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
