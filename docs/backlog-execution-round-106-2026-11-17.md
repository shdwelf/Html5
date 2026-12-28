# Backlog execution — round 106 (2026-11-17)

## Hardware research: inspect Everanalog EA3036 ordering information for Blueberry-PI

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `151b6cdb`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing selected page 7 of the already pinned Everanalog EA3036 3CH Power Management IC datasheet V1.0 (`PAPER-BB-EA3036`). The byte-verified 619,386-byte PDF is mirrored in the petit-miner/Blueberry-PI repository at commit `8e5f529aa944d0ec7fb9a602106b28ec3f422d60`; its SHA-256 remains `a5c075723cb67fc4630e9a57030013ab9eaa19c299ee59860b09ed3614b005b3`. No new source file was fetched. The bounded extractor selected PDF pages 1, 2, 3, 7, and 13, did not run document actions, and recorded extraction receipt SHA-256 `cef91ea1e754093e6403848efef3846060f26f5692c145ab5c954ceb08c852c5`.

The ordering information table on page 7 explicitly specifies the orderable manufacturer part number:
- **Part Number**: `EA3036QBR`
- **Package Type**: QFN 3mm $\times$ 3mm-20 (Note 1: “QB” = Package type code)
- **Packing Information**: Tape & Reel / 3000 (Note 2: “R” = Tape & Reel)

Page 13 provides the physical QFN20 3x3mm package dimensions and recommended layout pattern. Input voltage range is 2.7V to 5.5V; continuous output is 1.5A / 1.5A / 1A (peak 2A / 2A / 1.5A; total output power consumption $< 6\text{W}$). This strengthens the onboard PMIC component sourcing record for the Blueberry-PI 2-layer design (`PI0314`) from family-only `EA3036` to exact orderable MPN `EA3036QBR`.

However, the primary SoC V3s datasheet (`PAPER-BB-V3S`) remains encrypted/restricted and stays blocked. Neither the mirrored PMIC datasheet nor the board repository provides current distributor stock, MOQ, active lifecycle verification, or a complete revision-matched assembly BOM for PI0314. Exact fitted silicon population and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-BB-EA3036` extraction pages to `[1, 2, 3, 7, 13]` with SHA-256 `cef91ea1e754093e6403848efef3846060f26f5692c145ab5c954ceb08c852c5`.
- Refined PI0314 platform configuration scope to record the verified EA3036QBR PMIC ordercode. Kept `exact_orderable_mpn_verified` and `complete_chip_sourcing` false.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-BB-EA3036 --pages 1,2,3,7,13` — extraction succeeded; document actions inert.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
