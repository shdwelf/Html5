# Backlog execution — round 100 (2026-11-17)

## Hardware research: inspect ART-Pi STM32H750 ordering-code excerpt

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `07c069f4`

Continued the all-356-entry chip/document/BOM-first workstream by extracting
and manually reviewing the ordering-information excerpt (printed page 331,
PDF page 332) from the already pinned `PAPER-ARTPI-STM32H750` datasheet. The
source is a byte-verified 4,735,485-byte PDF mirrored in the RT-Thread Studio
ART-Pi repository at commit `d46b683271294eeb1a47973ec4e8a48d410a115c`, not an
independent retrieval from STMicroelectronics. Its SHA-256 remains
`f998b441b459b05acd4adeec08b7495bff48240fcbbf4f39c51263567ef86479`. The bounded
extractor selected PDF pages 1, 2, 3, 332 and 335, did not run document actions,
and recorded extraction SHA-256
`6ba301e3a7156b8be3d81294cef9cb4a898d652bb37292734c54ca980353d319`.

The selected page 332 legend describes code fields: `X` as 240 balls, `B` as
128 Kbytes flash, `T` as LQFP, `K` as UFBGA, `H` as TFBGA, `6` as -40 to 85 °C,
and `TR` as tape-and-reel (not available for all packages). It also prints the
example `STM32H750XBT6TR`, which combines `X` (240 balls) with `T` (LQFP). That
apparent code/package tension is recorded as printed, without treating the
example as a verified purchasable MPN or resolving the inconsistency by
inference. The maker metadata for PI0347 reports `STM32H750XBHx` and separately
contains `STM32H750XBH6` feature text; the selected evidence does not verify an
exact complete orderable suffix, the populated package/temperature/packing
variant, or a revision-matched assembly BOM.

This is a selected ordering-code excerpt only. The PDF's broad family and
package descriptions do not establish exact ART-Pi PCB revision, fitted
population, current lifecycle, traceable stock, procurement approval, or full
board BOM. No schematic phase was started.

## Results and preserved gates

- Updated the existing `PAPER-ARTPI-STM32H750` page extraction/review scope and
  linked that bounded finding to PI0347 only. Added a regression assertion for
  the extraction receipt and unresolved code/package tension.
- Rebuilt generated Pi-research projections and manifest. Source/document totals
  remain **88 files / 72,871,260 bytes, 110 sources, 41 technical documents and
  2 actual whitepapers**; no new source or document record was added.
- All **356** catalogue rows remain open across **29** groups. Complete chip
  sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites
  met **0**.
- No stock or price observation, seller contact, purchase, recipient detail,
  connected-app write, linked download or downloaded-code execution occurred.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-ARTPI-STM32H750 --pages 1,2,3,332,335` — bounded extraction succeeded; document actions not executed.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — succeeded; **356** catalogue rows and **356** open backlog rows preserved.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all **44 output contents**, retained byte hashes and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_components.py -v` — **41 passed, 0 failed, 0 skipped**.
- `.cache/pi-research-venv/bin/python -W error::ResourceWarning tests/test_pi_research.py -v` — **76 passed, 0 failed, 0 skipped**.

## Next work

Continue exact chip sourcing and revision-specific assembly BOM research across all
356 entries. Do not treat the selected MCU ordering legend as a verified
purchasable MPN or complete board BOM. Preserve all sourcing, technical-document
and BOM gates before remaining schematic work.
