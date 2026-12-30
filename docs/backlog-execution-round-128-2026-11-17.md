# Backlog execution — round 128 (2026-11-17)

## Hardware research: inspect Awinic AW8010AFCR audio amplifier ordering specifications, thermal limits, and electrical characteristics for PI0321

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `7f411a47`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and inspecting Page 4 (Ordering Information Table, Device Top Marking `A1A`, and Absolute Maximum Ratings) and Page 5 (Electrical Characteristics, Quiescent/Shutdown Current, and Output Power Curves) of the Awinic AW8010A Mono Class-D Audio Amplifier Datasheet V1.1 (`PAPER-YUZUKI-AW8010`) mirrored in the rafaellupo/Yuzukilizard repository at commit `089561bbb9bcc48dd77772535659c53e359a9f18` (`Hardware/Datasheets/Awinic-AW8010AFCR.pdf`, 1,094,299 bytes, SHA-256 `2e7734d6c8c2ffb286ed83fb2f5ab44aabd0c5cef40cdad1e6524c5b37c16572`). No new source files were fetched. Bounded extraction selected PDF pages 1, 2, 3, 4, 5, 17, 18, and 20, recording extraction receipt SHA-256 `f678382c1f943ba4aa771390ec3ff35b8d0125f2e4ab24b9d621c51e08e1e300`.

Detailed review of the extracted pages established:
- **Orderable Device & Package Marking (Page 4)**:
  - Table confirms exact orderable manufacturer part number `AW8010AFCR`.
  - Package: FC-9 (wafer-level chip scale packaging, $1.5\text{ mm} \times 1.5\text{ mm}$, $0.50\text{ mm}$ ball pitch, $3 \times 3$ grid).
  - Operating temperature range: $-40^\circ\text{C}$ to $+85^\circ\text{C}$.
  - Top device marking: `A1A`.
  - Factory delivery format: Tape & Reel, 3,000 units/reel.
- **Absolute Maximum Ratings & ESD Robustness (Page 4)**:
  - Supply voltage ($V_{DD}$): $-0.3\text{V}$ to $+6.0\text{V}$.
  - Input pin voltages ($INP, INN$): $-0.3\text{V}$ to $V_{DD} + 0.3\text{V}$.
  - Package thermal resistance: $\theta_{JA} = 90^\circ\text{C/W}$.
  - Maximum junction temperature ($T_{J\text{MAX}}$): $+125^\circ\text{C}$; storage temperature ($-65^\circ\text{C}$ to $+150^\circ\text{C}$).
  - Human Body Model ESD rating: $\pm 8\text{kV}$ (MIL-STD-883G Method 3015.7).
  - Latch-up immunity: $\pm 450\text{mA}$ (JEDEC Standard No. 78B).
- **Electrical Characteristics & Audio Output Power (Page 5)**:
  - Operating supply range: $2.5\text{V}$ to $5.5\text{V}$.
  - Quiescent supply current: $I_Q = 2.6\text{mA}$ (typ at $3.6\text{V}$); shutdown current $I_{SD} = 0.1\mu\text{A}$.
  - PWM modulation switching frequency: $f_{SW} = 800\text{kHz}$.
  - Power supply rejection ratio: $PSRR = -70\text{dB}$ at $217\text{Hz}$; common-mode rejection $CMRR = -70\text{dB}$.
  - Output power delivered ($1\text{kHz}$):
    - Into $4\Omega$ load at $V_{DD}=5\text{V}$: $2.15\text{W}$ ($THD+N=1\%$), $2.65\text{W}$ ($THD+N=10\%$).
    - Into $8\Omega$ load at $V_{DD}=5\text{V}$: $1.35\text{W}$ ($THD+N=1\%$), $1.70\text{W}$ ($THD+N=10\%$).
    - Into $4\Omega$ load at $V_{DD}=3.6\text{V}$: $1.05\text{W}$ ($THD+N=1\%$), $1.35\text{W}$ ($THD+N=10\%$).
- **Board Alignment**: Correlates with YuzukiPI-Lizard (`PI0321`) audio subsystem line U4 (`AW8010AFCR`) and distributor stock lead `SRC-AW8010AFCR-LCSC` (LCSC C164085). Confirms operating supply voltage compatibility ($2.5\dots 5.5\text{V}$) with the system 3.3V/5.0V audio supply domain. Current factory lifecycle, authorized distributor stock, and full revision-matched assembly BOMs remain unverified.

Procurement authorization and board-level BOM resolution remain open across all hardware entries. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-YUZUKI-AW8010` extracted pages to `[1, 2, 3, 4, 5, 17, 18, 20]` with extraction receipt SHA-256 `f678382c1f943ba4aa771390ec3ff35b8d0125f2e4ab24b9d621c51e08e1e300`.
- Refined `PAPER-YUZUKI-AW8010` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified orderable part number `AW8010AFCR`, top marking `A1A`, 3,000 pcs/reel packaging, absolute maximum ratings, 800kHz modulation, and 2.15W audio power output.
- Updated `board_platforms` configuration scope for PI0321 with verified audio amplifier specifications.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-YUZUKI-AW8010 --pages 1,2,3,4,5,17,18,20` — extraction verified (SHA-256 `f678382c1f943ba4aa771390ec3ff35b8d0125f2e4ab24b9d621c51e08e1e300`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
