# Backlog execution — round 110 (2026-11-17)

## Hardware research: inspect Awinic AW8010A ordering and package specifications for Yuzuki Lizard

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `e14c256a`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing the demo board schematic, carrier tape specifications, and mechanical outline of the Awinic AW8010A mono Class-D audio amplifier datasheet V1.1 (`PAPER-YUZUKI-AW8010`). The byte-verified 1,094,299-byte PDF is mirrored in the rafaellupo/Yuzukilizard repository at commit `089561bbb9bcc48dd77772535659c53e359a9f18` (`Hardware/Datasheets/Awinic-AW8010AFCR.pdf`); its SHA-256 remains `2e7734d6c8c2ffb286ed83fb2f5ab44aabd0c5cef40cdad1e6524c5b37c16572`. No new source file was fetched. Bounded extraction selected pages 1, 2, 3, 17, 18, and 20, recording extraction receipt SHA-256 `41d62648550dc7d14a19c3ed7f2c003b6289eb987d3c6265ed69ca225b32990d`.

Detailed review of the extracted pages established:
- **Demo Board Schematic (Page 17)**: Explicitly identifies the manufacturer part number as **`AW8010AFCR`**, corroborating the raw BOM reference for U6 in `BOM-YUZUKI-LIZARD-MIRROR` and distributor observation `C164085` (`STOCK-LCSC-AW8010AFCR`).
- **Carrier Tape Packaging (Page 18)**: Specifies tape & reel carrier pocket dimensions ($A_0 = 1.78\text{ mm}$, $B_0 = 1.78\text{ mm}$, $K_0 = 0.69\text{ mm}$) for the FC-9 package.
- **Mechanical Outline (Page 20)**: Details FC-9 package outline ($1.500 \pm 0.050\text{ mm} \times 1.500 \pm 0.050\text{ mm}$, $0.550 \pm 0.050\text{ mm}$ thickness, $0.500\text{ mm}$ ball pitch, $0.260 \pm 0.050\text{ mm}$ ball diameter).
- **Features & Pinout (Pages 1 & 2)**: RF-TDD noise suppression (RNS), 1.15W output into $8\,\Omega$ at 10% THD with 4.2V supply, 90% efficiency, $-40^\circ\text{C}$ to $+85^\circ\text{C}$ operating temperature range. Pins: A1=INP, A2=GND, A3=VON, B1=AVDD, B2=PVDD, B3=GND, C1=INN, C2=SHUTDOWN, C3=VOP.

This explicitly links the Yuzuki Lizard (`PI0321`) audio subsystem placement U6 and distributor lead `SRC-AW8010AFCR-LCSC` to the vendor's documented FC-9 tape-and-reel ordering code `AW8010AFCR`.

However, the historical 2012 datasheet revision is not current factory lifecycle confirmation, distributor stock authorization, or a full board-level assembly BOM for PI0321. Procurement authorization remains unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-YUZUKI-AW8010` extracted pages to `[1, 2, 3, 17, 18, 20]` with extraction receipt SHA-256 `41d62648550dc7d14a19c3ed7f2c003b6289eb987d3c6265ed69ca225b32990d`.
- Refined `PAPER-YUZUKI-AW8010` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified page 17 MPN `AW8010AFCR`, page 18 carrier tape, and page 20 FC-9 package dimensions.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-YUZUKI-AW8010 --pages 1,2,3,17,18,20` — extraction verified (SHA-256 `41d62648550dc7d14a19c3ed7f2c003b6289eb987d3c6265ed69ca225b32990d`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
