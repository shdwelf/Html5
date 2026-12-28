# Backlog execution — round 105 (2026-11-17)

## Hardware research: inspect Allwinner A83T package specification for Banana Pi BPI-M3

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `f23ac19f`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing selected page 11 of the already pinned Allwinner A83T processor datasheet V1.3 (`DOC-ALLWINNER-A83T-DS` / `PAPER-ALLWINNER-A83T-DS`). The byte-verified 1,739,820-byte PDF is mirrored in the BPI-SINOVOIP repository at commit `39682f48c77ce8d206ec27fea30aac745c1c4a77`; its SHA-256 remains `1491f25bf394df7c8d41f07179a039f33a3d7767f6ba298853d5eaa260653229`. No new source file was fetched. The bounded extractor selected PDF pages 1, 2, 3, and 11, did not run document actions, and recorded extraction receipt SHA-256 `39a1174936ca689721f28d4642dd63522204e066a9bdf7bf734544805a5dde6b`.

Section 2.9 (Package) on page 11 explicitly specifies the physical device package:
`2.9. Package: FCBGA 345 balls, 0.65mm ball pitch, 14mm x 14mm`.
This correlates with page 33's pin map (top view of the 345-pin FCBGA package) and provides physical package confirmation for the A83T processor associated with the Banana Pi BPI-M3 (`PI0045`).

This strengthens the physical device record for PI0045 by verifying the exact FCBGA345 package footprint. However, the mirrored processor datasheet does not provide an orderable commercial SKU suffix, tape/tray packing specifier, current distributor stock, or board-level schematic/BOM corroboration for the BPI-M3. Exact fitted silicon population, active lifecycle status, and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `DOC-ALLWINNER-A83T-DS` extraction pages to `[1, 2, 3, 11]` with SHA-256 `39a1174936ca689721f28d4642dd63522204e066a9bdf7bf734544805a5dde6b`.
- Refined PI0045 platform chip description to record the verified FCBGA345 package format. Kept `exact_orderable_mpn_verified` and `complete_chip_sourcing` false.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id DOC-ALLWINNER-A83T-DS --pages 1,2,3,11` — extraction succeeded; document actions inert.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
