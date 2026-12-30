# Backlog execution — round 126 (2026-11-17)

## Hardware research: complete datasheet review of China Resources Powtech PT4101 LED boost converter for PI0314 and PI0315

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `5c09c634`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting Page 4 (Operation Description, 1.25MHz Peak Current Mode Boost Architecture), Page 5 (Application Information, Inductor and Capacitor Selection), and Page 6 (20V Open-Circuit Overvoltage Protection and Dimming Control) of the China Resources Powtech PT4101 White LED Step-Up Converter Datasheet Rev EN_2.2 (`PAPER-BB-PT4101`) mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60` (`Hardware/Datasheets/IC/PT4101E.pdf`, 370,662 bytes, SHA-256 `1229d94a3d6d269dd273119e031e661e7b295ef67d133b52e405d0598796ae38`). No new source files were fetched. Bounded extraction selected all 7 PDF pages (`[1, 2, 3, 4, 5, 6, 7]`), recording extraction receipt SHA-256 `a605e3017be485154f7a63c50de4fcee7512e5186adb8b290e0165fe6fa2a59e`.

Detailed review of the extracted pages established:
- **Boost Architecture & Power Switch Control (Page 4)**: PT4101 employs a constant-frequency $1.25\text{MHz}$ peak current mode boost regulator topology to drive series strings of white LEDs. An integrated internal NMOS switch M1 is turned on at the start of each oscillator cycle and turned off when the switch current sense plus oscillator ramp reaches the error amplifier threshold, maintaining constant LED current through low-side sense resistor regulation ($V_{FB} = 104\text{mV}$ typ).
- **Application Sizing & Passive Component Selection (Page 5)**: Recommends $22\mu\text{H}$ boost inductors (e.g. Murata LQH3C220, Sumida CDRH3D16-220, Taiyo Yuden LB2012B220M) to minimize core losses at $1.25\text{MHz}$, paired with low-ESR ceramic input/output capacitors (X5R / X7R dielectric types).
- **Open-Circuit Protection & Dimming (Page 6)**:
  - An internal overvoltage comparator on the OV pin monitors output voltage and latches off the boost converter if output exceeds $20\text{V}$ (preventing destructive runaway upon LED string disconnect or failure).
  - Supports three dimming control methods: variable DC voltage injection, direct PWM chopping on the EN pin, and filtered DC PWM dimming.
- **Package Dimensions & Orderable Part Number (Pages 1 & 7)**: SOT23-6 package outline ($2.9\text{ mm} \times 1.6\text{ mm}$, $0.95\text{ mm}$ pitch). Page 1 confirms orderable part number `PT4101B23F` with package marking `4101`, rated for $-40^\circ\text{C}\dots +85^\circ\text{C}$ across Tape & Reel packaging (3,000 units/reel).
- **Board Alignment**: Correlates with Blueberry-PI 2-layer design (`PI0314`) and 4-layer design (`PI0315`) LCD backlight boost driver U$9. Validates $3.0\dots 5.5\text{V}$ input supply compatibility with the board 3.3V/5.0V power rails and $20\text{V}$ maximum boost compliance for driving TFT LCD backlights. Active factory lifecycle, distributor stock authorization, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BB-PT4101` extracted pages to `[1, 2, 3, 4, 5, 6, 7]` with extraction receipt SHA-256 `a605e3017be485154f7a63c50de4fcee7512e5186adb8b290e0165fe6fa2a59e`.
- Refined `PAPER-BB-PT4101` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record complete 7-page datasheet review, verified $1.25\text{MHz}$ peak current mode boost architecture, $22\mu\text{H}$ inductor sizing, $20\text{V}$ OVP threshold, and PWM/DC dimming control.
- Updated `board_platforms` configuration scope for PI0314 and PI0315 with verified backlight boost driver specifications.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-PT4101 --pages 1,2,3,4,5,6,7` — extraction verified (SHA-256 `a605e3017be485154f7a63c50de4fcee7512e5186adb8b290e0165fe6fa2a59e`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
