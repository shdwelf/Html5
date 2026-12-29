# Backlog execution — round 107 (2026-11-17)

## Hardware research: inspect RL-SM02BD RTL8723BS module dimensions for Blueberry-PI

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `b82cae50`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing selected page 8 of the already pinned RL-SM02BD (Realtek RTL8723BS) Combo Module Specification V1.3 (`PAPER-BB-RTL8723BS`). The byte-verified 1,055,745-byte PDF is mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60`; its SHA-256 remains `3e9fd151e28ea56f082e56fd62d511a2f64c1fb3a1f107c16641e765582f3ba8`. No new source file was fetched. The bounded extractor selected PDF pages 1, 2, 3, 8, and 14, did not run document actions, and recorded extraction receipt SHA-256 `7d855abd969c2b89b83baeb139cd83554028f3ef564ac614c351df9635566b64`.

Section 8 (Mechanical) on page 8 explicitly defines the physical module dimensions:
- **Length**: $12\text{mm} \pm 0.2\text{mm}$
- **Width**: $12\text{mm} \pm 0.2\text{mm}$
- **Height**: $1.6\text{mm} \pm 0.2\text{mm}$
- **Footprint**: LGA-44 (44-pad layout matching the SDIO/HS-UART pinout on pages 9–10)
- **Packaging**: Pallet packaging at 100 pcs per plate (page 14)

This strengthens the physical wireless module description for the Blueberry-PI 2-layer design (`PI0314`) and 4-layer design (`PI0315`) by recording the explicit 12x12x1.6mm LGA-44 footprint. However, the module specification does not authenticate the module's exact commercial vendor, orderable SKU suffix, regulatory certification, antenna integration parameters, current distributor stock, or full revision-matched assembly BOMs for PI0314 and PI0315. Exact fitted silicon population and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BB-RTL8723BS` extraction pages to `[1, 2, 3, 8, 14]` with SHA-256 `7d855abd969c2b89b83baeb139cd83554028f3ef564ac614c351df9635566b64`.
- Refined `PAPER-BB-RTL8723BS` paper finding to document the verified 12x12x1.6mm LGA-44 mechanical footprint. Kept `exact_orderable_mpn_verified` and `complete_chip_sourcing` false.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-RTL8723BS --pages 1,2,3,8,14` — extraction succeeded; document actions inert.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
