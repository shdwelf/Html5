# Backlog execution — round 109 (2026-11-17)

## Hardware research: inspect China Resources Powtech PT4101 ordering information for Blueberry-PI

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `19682e60`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing the ordering information table and electrical/mechanical ratings of the China Resources Powtech PT4101 White LED Step-Up Converter datasheet DS RevEN_2.2 (`PAPER-BB-PT4101`). The byte-verified 370,662-byte PDF is mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60` (`Hardware/Datasheets/IC/PT4101E.pdf`); its SHA-256 remains `1229d94a3d6d269dd273119e031e661e7b295ef67d133b52e405d0598796ae38`. No new source file was fetched. Bounded extraction of pages 1, 2, 3, and 7 recorded extraction receipt SHA-256 `e25071ff78d36b3689840b670ccce7cce5063b23910833d2766b66691e677194`.

Detailed review of the extracted pages established:
- **Ordering Information Table (Page 1)**: Explicitly identifies the manufacturer part number as **`PT4101B23F`** (package: SOT23-6, temperature range: $-40^\circ\text{C}$ to $+85^\circ\text{C}$, transport media: Tape and Reel 3000 units, package marking: `4101`).
- **Recommended Operating Range & Pinout (Page 2)**: $V_{\text{IN}}$ supply voltage 3.0V to 5.5V, switch output voltage $V_{\text{IN}}$ to 20V, operating temperature $-40^\circ\text{C}$ to $+85^\circ\text{C}$. Pins: 1=SW, 2=GND, 3=FB ($V_{\text{REF}}=104\text{mV}$), 4=EN, 5=OV (over-voltage open-circuit protection), 6=IN.
- **Electrical Characteristics (Page 3)**: 1.25 MHz constant switching frequency, peak current mode boost regulator.
- **Mechanical Dimensions (Page 7)**: SOT23-6 package outline specifications ($2.82\text{--}3.02\text{ mm} \times 1.50\text{--}1.70\text{ mm}$ body, $1.05\text{--}1.25\text{ mm}$ height, $0.95\text{ mm}$ pitch).

This explicitly refines the Blueberry-PI 2-layer (`PI0314`) and 4-layer (`PI0315`) component sourcing records for LCD backlight boost driver reference U$9 from generic family-level `PT4101` to exact manufacturer ordering part number `PT4101B23F`.

However, the datasheet review is not proof of current distributor stock, MOQ, active factory lifecycle, or full revision-matched assembly BOMs for PI0314 and PI0315. White LED is an LED device class, not an engineering white paper. Exact fitted silicon population and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Refined `PAPER-BB-PT4101` review scope and finding in `docs/catalogues/pi-component-evidence.json` to reflect verified page 1 MPN `PT4101B23F`, tape/reel 3000 specification, marking 4101, page 2 operating range, and page 7 SOT23-6 dimensions.
- Updated `board_platforms` configuration scope for Blueberry-PI 2-layer (`PI0314`) and 4-layer (`PI0315`) designs to record verified backlight driver MPN `PT4101B23F`.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-PT4101 --pages 1,2,3,7` — extraction verified (SHA-256 `e25071ff78d36b3689840b670ccce7cce5063b23910833d2766b66691e677194`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
