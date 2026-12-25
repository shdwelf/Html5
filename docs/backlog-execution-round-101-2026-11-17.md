# Backlog execution — round 101 (2026-11-17)

## Hardware research: cross-check ART-Pi STM32H750 code against the rendered ordering legend

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `8cdb92a6`

Continued the PI0347 review by visually rendering and checking PDF page 332 of
the already hash-verified ART-Pi STM32H750 datasheet, then comparing its legend
with the already pinned board-maker YAML `RealThread_STMH750-ART-Pi.yaml` at
commit `d46b683271294eeb1a47973ec4e8a48d410a115c`. The datasheet source SHA-256
remains `f998b441b459b05acd4adeec08b7495bff48240fcbbf4f39c51263567ef86479`; the
existing selected-page extraction receipt remains
`6ba301e3a7156b8be3d81294cef9cb4a898d652bb37292734c54ca980353d319`. The
rendered page image was kept in ignored cache only; no new source file was added.

The visual page labels `STM32 H 750 X B T 6 TR` as a generic example, while its
legend separately defines X as 240 balls and T as LQFP. That example is
internally inconsistent as a device code and is not treated as a verified SKU.
The board-maker YAML independently names `STM32H750XBH6` in both English and
Chinese feature text and describes it as TFBGA240; its `chip_name` field uses
`STM32H750XBHx`. The feature-text code is consistent with the datasheet legend:
X = 240 balls, B = 128 Kbytes flash, H = TFBGA ECOPACK2, and 6 = -40 to 85 °C.
This improves the prior review: the board-maker source contains a specific,
code-consistent device-code candidate, even though the generic printed example
is inconsistent.

This remains board-maker descriptive feature evidence, not a revision-matched
assembly BOM or physical inspection. It does not establish that this exact
variant is fitted on every ART-Pi revision, which packing suffix was ordered,
current lifecycle, distributor stock, or procurement approval. The datasheet
copy is mirrored in the board-maker repository rather than independently
retrieved from STMicroelectronics.

## Results and preserved gates

- Refined the PI0347 chip description and selected-page finding with the
  visually checked generic-example caveat and the maker-reported
  `STM32H750XBH6` code candidate. Kept `exact_orderable_mpn_verified` false for
  the board platform because the evidence is not revision-matched fitted-part
  confirmation or complete sourcing.
- No source or document record was added. Totals remain **88 files / 72,871,260
  bytes, 110 sources, 41 technical documents and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip
  sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites
  met **0**.
- No stock or price observation, seller contact, purchase, recipient detail,
  connected-app write, or schematic work occurred.

## Checks

- Visually reviewed a raster of page 332 from the hash-verified cached PDF; no
  PDF actions were executed.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — succeeded;
  **356** catalogue rows and **356** open backlog rows preserved.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed;
  all **44 output contents**, retained byte hashes and manifest inputs match.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_components.py -v` — **41 passed, 0 failed, 0 skipped**.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_research.py -v` — **76 passed, 0 failed, 0 skipped**.
- `git diff --check` — passed.

## Next work

Continue with exact chip sourcing and revision-specific assembly BOM research
across the remaining entries. The ART-Pi code candidate is stronger than the
prior broad family-only description but still does not satisfy the full-board
sourcing/BOM gate.
