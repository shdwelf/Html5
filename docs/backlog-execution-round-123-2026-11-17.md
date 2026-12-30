# Backlog execution — round 123 (2026-11-17)

## Hardware research: inspect RL-SM02BD RTL8723BS module operating limits and electrical rail specifications for PI0314 and PI0315

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `96ab3be5`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing Section 4 (Temperature Limit Ratings) and Section 6 (Voltage and Current Consumption Ratings) of the RL-SM02BD (Realtek RTL8723BS) Combo Module Specification V1.3 (`PAPER-BB-RTL8723BS`) mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60` (`Hardware/Datasheets/IC/RTL8723BS.pdf`, 558,286 bytes, SHA-256 `17c191637243c2d9fa287ce698f4c35e3aeed33f3fe44e5fa09fad4c1d790e47`). No new source files were fetched. Bounded extraction selected PDF pages 1, 2, 3, 4, 6, 8, and 14, recording extraction receipt SHA-256 `6a578e4572d00b961cb50a568b266e5e978b9cf069406a9aad17ffa3d277e2a1`.

Detailed review of the extracted pages established:
- **Temperature Limits & Ratings (Page 4)**: Section 4 specifies storage temperature $-20^\circ\text{C}\dots +70^\circ\text{C}$, ambient operating temperature $0^\circ\text{C}\dots +60^\circ\text{C}$, and junction temperature $0^\circ\text{C}\dots +125^\circ\text{C}$.
- **Voltage Rails & Current Demands (Page 6)**: Section 6 documents module power supply domains:
  - **3.3V Main Supply** ($V_{A33}$, $V_{D33IO}$, $SW\_HV3$, $FM\_VDD\_HV$): $3.0\text{V}$ to $3.6\text{V}$ (typ $3.3\text{V}$), with maximum 3.3V rating current $I_{DD33} = 600\text{mA}$.
  - **Digital I/O Supply** ($V_{DD\_IO}$, $V_{IO\_FM}$, $V_{DIO\_SDIO}$): $1.62\text{V}$ to $3.6\text{V}$ (typ $1.8\dots 3.3\text{V}$).
  - **Core Supply** ($V_{A12}$, $V_{A12\_BT}$, $V_{A12\_WLG}$, $V_{D12D}$): $1.08\text{V}$ to $1.32\text{V}$ (typ $1.2\text{V}$).
- **Package Dimensions & Pallet Packaging (Pages 8 & 14)**: Section 8 specifies LGA-44 mechanical outline ($12.0\text{ mm} \times 12.0\text{ mm} \pm 0.2\text{ mm}$ with $1.6\text{ mm}$ package height). Section 14 records pallet packaging at 100 pcs per plate.
- **Board Alignment**: Correlates with Blueberry-PI 2-layer design (`PI0314`) and 4-layer design (`PI0315`) Wi-Fi/Bluetooth combo module placement. Confirms module power rail requirements and thermal boundaries against board power supply design. However, exact commercial module ordercode, vendor authentication, antenna integration, distributor stock, and complete revision-matched assembly BOMs remain unresolved.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BB-RTL8723BS` extracted pages to `[1, 2, 3, 4, 6, 8, 14]` with extraction receipt SHA-256 `6a578e4572d00b961cb50a568b266e5e978b9cf069406a9aad17ffa3d277e2a1`.
- Refined `PAPER-BB-RTL8723BS` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified operating temperature limits, 3.3V/1.8V/1.2V voltage rails, and 600mA maximum rating current.
- Updated `board_platforms` configuration scope for PI0314 and PI0315 with verified module power supply and current specifications.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-RTL8723BS --pages 1,2,3,4,6,8,14` — extraction verified (SHA-256 `6a578e4572d00b961cb50a568b266e5e978b9cf069406a9aad17ffa3d277e2a1`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
