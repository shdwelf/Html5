# Backlog execution — round 108 (2026-11-17)

## Hardware research: inspect Nsiway NS2009 package pinouts for Blueberry-PI

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `6d32f511`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing selected page 8 of the already pinned Nsiway NS2009 4-wire resistive touchscreen controller datasheet V1.1 (`PAPER-BB-NS2009`). The byte-verified 480,248-byte PDF is mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60`; its SHA-256 remains `a22ef72a249c12fd022e118318f7f909e4be328fa3f8f1725b736ee68051770b`. No new source file was fetched. The bounded extractor selected PDF pages 5, 6, 7, 8, 17, 18, and 19, did not run document actions, and recorded extraction receipt SHA-256 `ecc30b2d5b8453ff629dcb8f7389b7de1123df27133dc233c2c0a2587c0f95c3`.

Page 8 (Pin Configuration) explicitly diagrams the top-view pin distributions for both package formats:
- **Figure 2**: MSOP-10 Package Pin Distribution (pins 1–10: XN, XP, YN, YP, VDD, GND, SCL, SDA, PENIRQ, AUX).
- **Figure 3**: QFN(3$\times$3)-16L Package Pin Distribution (pins 1–16: XD2009 marking, with address pins A0/A1 and BAT sensing).
- **Outlines**: Figure 12 on page 18 specifies MSOP-10 package dimensions; Figure 13 on page 19 specifies QFN(3$\times$3)-16L package dimensions.

This corroborates the Blueberry-PI 2-layer design (`PI0314`) and 4-layer design (`PI0315`) touchscreen subsystem records, confirming that the board's MSOP10 design label is fully represented alongside the QFN option. Operating range is verified as 2.0V to 5.5V supply and $-40^\circ\text{C}$ to $+85^\circ\text{C}$.

However, the family name `NS2009` does not specify an exact orderable commercial MPN suffix, tape/reel packing code, current distributor stock, or full revision-matched assembly BOMs for PI0314 and PI0315. Exact fitted silicon population and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BB-NS2009` extraction pages to `[5, 6, 7, 8, 17, 18, 19]` with SHA-256 `ecc30b2d5b8453ff629dcb8f7389b7de1123df27133dc233c2c0a2587c0f95c3`.
- Refined `PAPER-BB-NS2009` paper finding to document verified page 8 pin distributions for MSOP10 and QFN16. Kept `exact_orderable_mpn_verified` and `complete_chip_sourcing` false.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-NS2009 --pages 5,6,7,8,17,18,19` — extraction succeeded; document actions inert.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
