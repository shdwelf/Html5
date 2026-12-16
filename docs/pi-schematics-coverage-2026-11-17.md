# Pi schematics coverage — the 356 designs

**Date: 2026-11-17.** This is the corrected reading of the resumed task: not a
new board design (that detour is preserved, clearly labelled, in
[cyberchef-kitchen-pi-sourcing-2026-11-17.md](cyberchef-kitchen-pi-sourcing-2026-11-17.md)),
but a register answering: **for each of the 356 named designs in the
[Pi hardware catalogue](pi-computers-catalogue.md), what design documentation
exists, and where?**

**Artifacts:** the generated register app [`pi-schematics.html`](../pi-schematics.html)
(IndexedDB, coverage/family/category filters, CSV export), the machine-readable
[coverage CSV](catalogues/pi-schematics-coverage.csv), the offline bundle
`pi-schematics.xdc`, and the generator `tools/build-pi-schematics.py`
(no network; inputs are the catalogue CSV plus curated rules grounded in local
evidence). The HTML is generated — edit the script.

## Coverage classes and counts (2026-11-17)

| Class | Rows | What it means |
| --- | --- | --- |
| `official-reduced` | 9 | Official Raspberry Pi **reduced schematics** on datasheets.raspberrypi.org, listed in the acquired historical README: Pi 4B r4.0, 3B+ r1.0, 3B r1.2, 2B r1.2, B+ r1.2, 3A+ r1.0, A+ r1.1, Zero r1.3, Zero W r1.1 |
| `official-pointer` | 4 | Compute Module 1/3/3+/4 — the same README points to a Compute Module schematics section; not individually verified here |
| `official-model-docs` | 17 | Other Pi-family rows (Pi 5, Zero 2 W, 400/500/500+, CM4S/CM5/Zero, IO boards, Pico family) backed by acquired official model-documentation adoc files — docs, not schematics |
| `acquired-native-design` | 1 | **Radxa ROCK Pi N10**: PADS `.DSN`/`.pcb` V1.3 plus Altium `.SchDoc` ×6 + `.PcbDoc`/`.PrjPcb` — a full native design set in the cache |
| `acquired-schematic` | 3 | **Banana Pi BPI-M1 / M1 Plus / M2** official schematic PDFs (BPI-SINOVOIP/BPI-Schematics) |
| `acquired-schematic-pointer` | 1 | **WalnutPi 2B**: schematic README pointer acquired; the PDF itself is not yet mirrored |
| `acquired-bom` | 4 | **YuzukiPI-Chameleon** (BOM + H616/XR829/AXP313A datasheets), **YuzukiPI-Lizard** (BOM + 5 datasheets), and two cache extras with no catalogue row: **TINY200 r1 / r3** BOMs (kept visible, not silently merged) |
| `acquired-datasheets` | 8 | **Blueberry-PI** 2-layer/4-layer (V3s etc.), **ART-Pi** (STM32H750 + components + dev manual), **PicoCalc** (AXP2101), **Luckfox Pico Pi A/A W/B/B W** (RV1103 + RV1106) |
| `acquired-wiki` | 11 | **Sipeed** Lichee Zero/Nano/RV/RV Nano/ZeroPlus/4A + LonganPi 3H, **WalnutPi** 1B/ZeroW/CM1/CM2 maker-wiki hardware pages |
| `review-metadata` | 3 | ClockworkPi GameShell / DevTerm / uConsole — review JSONs only, no design files |
| `none-recorded` | 297 | No design file recorded for these rows. **That is a finding, not a failure** — most are index-level catalogue entries whose makers never published schematics, or which were not yet checked |

Total: 358 rows = 356 catalogue rows + 2 labelled cache extras.

## Honest scope

- Nothing was downloaded for this register: sandbox egress is limited to
  GitHub/npm/PyPI, so the classes reflect **what is already acquired locally**
  (`.cache/pi-components/sources/…`, `.cache/pi-research-followup/…`) plus the
  official Raspberry Pi datasheet links listed in the acquired README.
- `official-reduced` links are the manufacturer's own **reduced** schematics —
  power/connector detail, intentionally not full board Gerbers.
- A `none-recorded` row does not prove a schematic does not exist; it means
  none is recorded in this workspace. The natural next tranche is re-querying
  the highest-value families (Orange Pi device trees are already acquired in
  `.cache/pi-catalogue/`; maker schematic portals) against that class.
- No prices, stock or availability are asserted anywhere in the register.
