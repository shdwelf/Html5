# Backlog execution — round 124 (2026-11-17)

## Hardware research: inspect Everanalog EA3036 PMIC electrical ratings, thermal limits, and buck converter specifications for PI0314

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `e3cfa33f`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting Page 4 (Absolute Maximum Ratings and Package Thermal Characteristics) and Page 5 (Electrical Characteristics for Buck Converters 1 and 2) of the Everanalog EA3036 3CH Power Management IC Datasheet V1.0 (`PAPER-BB-EA3036`) mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60` (`Hardware/Datasheets/IC/EA3036_2A_1.0.pdf`, 619,386 bytes, SHA-256 `a5c075723cb67fc4630e9a57030013ab9eaa19c299ee59860b09ed3614b005b3`). No new source files were fetched. Bounded extraction selected PDF pages 1, 2, 3, 4, 5, 7, and 13, recording extraction receipt SHA-256 `e152654e460e32e83ac6e15452ad4cb1156d47418f5eb1d2f8caeee9a5577659`.

Detailed review of the extracted pages established:
- **Absolute Maximum Ratings & Thermal Characteristics (Page 4)**:
  - Input voltage ($V_{VIN1}, V_{VIN2}, V_{VIN3}, V_{VCC}$): $-0.3\text{V}$ to $+6.5\text{V}$.
  - Switch pin voltage ($V_{LX1}, V_{LX2}, V_{LX3}$): $-0.3\text{V}$ to $V_{VINX}+0.3\text{V}$.
  - Operating ambient temperature range ($T_A$): $-40^\circ\text{C}$ to $+85^\circ\text{C}$.
  - Maximum junction temperature ($T_{J\text{max}}$): $+150^\circ\text{C}$; storage temperature ($-65^\circ\text{C}$ to $+150^\circ\text{C}$).
  - QFN 3x3-20 thermal resistance: $\theta_{JC} = 7.5^\circ\text{C/W}$, $\theta_{JA} = 67^\circ\text{C/W}$, maximum power dissipation at $T_A = 25^\circ\text{C}$ ($P_{D\text{max}}$): $1.87\text{W}$.
- **Electrical Characteristics for Buck Converters 1 & 2 (Page 5)**:
  - Operating input voltage range: $2.7\text{V}$ to $5.5\text{V}$.
  - Continuous output load current: $1.5\text{A}$ per channel.
  - Internal reference voltage: $0.6\text{V}$ ($0.588\text{V}\dots 0.612\text{V}$).
  - Switching frequency: $1.5\text{MHz}$ ($1.0\text{MHz}\dots 2.0\text{MHz}$).
  - Internal PMOS current limit: $2.5\text{A}\dots 3.0\text{A}$.
  - Integrated switch on-resistances: PMOS $105\text{ m}\Omega$, NMOS $100\text{ m}\Omega$.
- **Ordering Specification & Footprint (Pages 7 & 13)**:
  - Page 7 ordering information explicitly defines manufacturer part number `EA3036QBR` (QB = QFN 3x3mm-20 package type, R = Tape & Reel / 3,000 units).
  - Page 13 documents package mechanical footprint for QFN 3mm x 3mm-20.
- **Board Alignment**:
  - Correlates with Blueberry-PI 2-layer design (`PI0314`) PMIC U$1 placement. Provides concrete voltage and current ratings for powering the Allwinner V3s core and I/O domains.
  - Sourcing gaps remain open: exact distributor stock, MOQ, active factory lifecycle, and full revision-matched assembly BOMs remain unverified. Row `PI0314` remains open without unauthorized procurement or schematic claims.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BB-EA3036` extracted pages to `[1, 2, 3, 4, 5, 7, 13]` with extraction receipt SHA-256 `e152654e460e32e83ac6e15452ad4cb1156d47418f5eb1d2f8caeee9a5577659`.
- Refined `PAPER-BB-EA3036` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified absolute maximum ratings, thermal dissipation, 2.7..5.5V input range, 1.5A buck current limits, and orderable part number `EA3036QBR`.
- Updated `board_platforms` configuration scope for PI0314 with verified PMIC electrical ratings.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-EA3036 --pages 1,2,3,4,5,7,13` — extraction verified (SHA-256 `e152654e460e32e83ac6e15452ad4cb1156d47418f5eb1d2f8caeee9a5577659`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
