# Backlog execution — round 119 (2026-11-17)

## Hardware research: inspect Awinic AW9364 LED driver ordering and package specifications

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `1fb1cdd4`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing Section Ordering Information, Absolute Maximum Ratings, and Package Description of the Shanghai Awinic Technology AW9364 4-Channel LED Driver Datasheet Rev 2.3 (`PAPER-ARTPI-AW9364`) mirrored in the RT-Thread Studio ART-Pi BSP repository at commit `d46b683271294eeb1a47973ec4e8a48d410a115c` (`documents/board/元器件手册/AW9364.pdf`, 1,255,407 bytes, SHA-256 `218ae913dbc5160ade220797220812be91f511636395c032135fc464264cf1b4`). No new source files were fetched. Bounded extraction selected pages 1, 2, 3, 4, 13, 14, and 17, recording extraction receipt SHA-256 `730beceeef53596e95f7458df4ca32aac48c6b15fe04fd85813a57f753bbf220`.

Detailed review of the extracted pages established:
- **Order Information & Packaging (Page 4)**: The Ordering Information table explicitly defines:
  - **Order Number**: `AW9364DNR`.
  - **Package Code DN**: DFN2x2-8L package ($2.0\text{ mm} \times 2.0\text{ mm}$, $0.75\text{ mm}$ typ height, $0.50\text{ mm}$ pitch).
  - **Shipping Code R**: Tape & Reel packaging, 3,000 units per reel.
  - **Top Marking**: `AL64`.
  - **Environmental & Moisture**: `RoHS + HF` (halogen-free), `MSL3`.
  - **Operating Temperature**: $-40^\circ\text{C}$ to $+85^\circ\text{C}$.
- **Ratings & Operating Conditions (Page 4)**: Absolute maximum ratings: Supply voltage $V_{DD} = -0.3\text{V}\dots 6\text{V}$, enable input $EN = -0.3\text{V}\dots 6\text{V}$, power dissipation $P_D = 0.44\text{W}$ at $T_A = 25^\circ\text{C}$, thermal resistance $\theta_{JA} = 76^\circ\text{C/W}$, ESD HBM rating $\pm 8000\text{V}$, and latch-up current $\pm 450\text{mA}$.
- **Package Dimensions & PCB Layout (Pages 13–14)**: Section Package Description and Land Pattern specify the exact 8-lead DFN footprint and solder land dimensions.
- **Board Alignment & Role**: Retained as an auxiliary display backlight/indicator LED driver reference mirrored in the RT-Thread Studio ART-Pi BSP documentation; it does not represent the primary STM32H750 microcontroller or a complete verified board-level assembly BOM for ART-Pi (`PI0347`). Its `catalogue_row_ids` remains empty (`[]`).

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-ARTPI-AW9364` extracted pages to `[1, 2, 3, 4, 13, 14, 17]` with extraction receipt SHA-256 `730beceeef53596e95f7458df4ca32aac48c6b15fe04fd85813a57f753bbf220`.
- Refined `PAPER-ARTPI-AW9364` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified orderable device `AW9364DNR`, DFN2x2-8L package, 3,000 units/reel tape & reel packaging, and $-40^\circ\text{C}$ to $+85^\circ\text{C}$ temperature range, preserving empty catalogue row mapping.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-ARTPI-AW9364 --pages 1,2,3,4,13,14,17` — extraction verified (SHA-256 `730beceeef53596e95f7458df4ca32aac48c6b15fe04fd85813a57f753bbf220`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
