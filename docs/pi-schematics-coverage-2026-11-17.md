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

## Coverage classes and counts (2026-11-17, tranche 2)

| Class | Rows | What it means |
| --- | --- | --- |
| `official-reduced` | 9 | Official Raspberry Pi **reduced schematics** on datasheets.raspberrypi.org, listed in the acquired historical README: Pi 4B r4.0, 3B+ r1.0, 3B r1.2, 2B r1.2, B+ r1.2, 3A+ r1.0, A+ r1.1, Zero r1.3, Zero W r1.1 |
| `official-pointer` | 4 | Compute Module 1/3/3+/4 — the same README points to a Compute Module schematics section; not individually verified here |
| `official-model-docs` | 17 | Other Pi-family rows (Pi 5, Zero 2 W, 400/500/500+, CM4S/CM5/Zero, IO boards, Pico family) backed by acquired official model-documentation adoc files — docs, not schematics |
| `acquired-native-design` | 1 | **Radxa ROCK Pi N10**: PADS `.DSN`/`.pcb` V1.3 plus Altium `.SchDoc` ×6 + `.PcbDoc`/`.PrjPcb` — a full native design set in the cache |
| `acquired-schematic` | 5 | **Banana Pi BPI-M1 / M1 Plus / M2** official schematic PDFs (BPI-SINOVOIP/BPI-Schematics); **WalnutPi 2B** reduced schematic PDF and **WalnutPi CM2 IO Board** (carrier) schematic PDF, mirrored from `github.com/walnutpi/walnutpi-2` via the GitHub API on 2026-11-17 — SHA-256 `ae6ee760…3b3afd` (24,865 B) and `c2c761ab…deeee` (675,767 B), both `%PDF-1.4`; CM2 module itself remains wiki-only |
| `acquired-devicetree` | 27 | **Orange Pi** rows whose actual upstream Linux `.dts` is in `.cache/pi-catalogue/`: Original (A20), Mini, 2, Plus, Win, Zero Plus 2 H3/H5 (catalogue tranche) plus Zero, R1, Lite, One, PC, PC Plus, Plus 2E (mirrored 2026-11-17) — plus the tranche-4 upgrade (2026-12-16): **Banana Pi** M3, M2 Zero, M2 Plus (+v1.2), M2 Ultra, M2 Berry; **FriendlyELEC** NanoPi M1/M1 Plus/NEO/NEO Air/Duo2/R1 + ZeroPi; **LeMaker** Banana Pro — all mirrored from `torvalds/linux` tag **v6.12** via the GitHub API (blob SHAs recorded in git log) |
| `kernel-devicetree-listed` | 0 | *Class emptied 2026-12-16*: the remaining 13 name-listed boards all had their actual `.dts` files mirrored, so every listed board is now `acquired-devicetree`. |
| `acquired-bom` | 4 | **YuzukiPI-Chameleon** (BOM + H616/XR829/AXP313A datasheets), **YuzukiPI-Lizard** (BOM + 5 datasheets), and two cache extras with no catalogue row: **TINY200 r1 / r3** BOMs (kept visible, not silently merged) |
| `acquired-datasheets` | 8 | **Blueberry-PI** 2-layer/4-layer (V3s etc.), **ART-Pi** (STM32H750 + components + dev manual), **PicoCalc** (AXP2101), **Luckfox Pico Pi A/A W/B/B W** (RV1103 + RV1106) |
| `acquired-wiki` | 10 | **Sipeed** Lichee Zero/Nano/RV/RV Nano/ZeroPlus/4A + LonganPi 3H, **WalnutPi** 1B/ZeroW/CM1 maker-wiki hardware pages |
| `review-metadata` | 3 | ClockworkPi GameShell / DevTerm / uConsole — review JSONs only, no design files |
| `none-recorded` | 270 | No design file recorded for these rows. **That is a finding, not a failure** — most are index-level catalogue entries whose makers never published schematics, or which were not yet checked |

Total: 358 rows = 356 catalogue rows + 2 labelled cache extras.
Tranche 2 promoted 27 rows out of `none-recorded` (297 → 270); tranche 3 then
moved 7 Orange Pi rows from `kernel-devicetree-listed` to `acquired-devicetree`
by mirroring the actual files (listed 20 → 13, acquired 7 → 14); tranche 4
(2026-12-16) mirrored the remaining 13 listed `.dts` files and **emptied the
`kernel-devicetree-listed` class entirely** (acquired-devicetree 14 → 27).

### Tranche 4 (2026-12-16) — the 14 mirrored .dts files

| File | git blob sha (12) | bytes |
| --- | --- | --- |
| sun8i-a83t-bananapi-m3.dts | 32e811fa23e2 | 9,735 |
| sun8i-h2-plus-bananapi-m2-zero.dts | d3a7c9fa23e4 | 6,204 |
| sun8i-h3-bananapi-m2-plus.dts | 195a75da13f1 | 2,167 |
| sun8i-h3-bananapi-m2-plus-v1.2.dts | fc4a8c3d084d | 299 |
| sun8i-r40-bananapi-m2-ultra.dts | cd2351acc32f | 7,555 |
| sun8i-v40-bananapi-m2-berry.dts | 6575ef274453 | 7,169 |
| sun8i-h3-nanopi-m1.dts | 69243dcb30a6 | 2,772 |
| sun8i-h3-nanopi-m1-plus.dts | 59bd0746acf8 | 4,046 |
| sun8i-h3-nanopi-neo.dts | df71fab3cf4e | 2,475 |
| sun8i-h3-nanopi-neo-air.dts | 6d85370e04f1 | 3,996 |
| sun8i-h3-nanopi-duo2.dts | 2b0566d4b386 | 3,609 |
| sun8i-h3-nanopi-r1.dts | 870649760f70 | 3,463 |
| sun8i-h3-zeropi.dts | 7d3e7323b661 | 2,808 |
| sun7i-a20-bananapro.dts | e22f0e8bb17a | 4,855 |

(13 catalogue rows upgraded; 14 files because BPI-M2 Plus has two upstream
revisions, base and v1.2.)

### Tranche 3 maker-org probes (2026-11-17, honest negatives)

- **BPI-SINOVOIP/BPI-Schematics** tree re-enumerated: only M1, M1_Plus, M2 —
  all already acquired. The repo carries no other boards.
- **friendlyarm** (FriendlyELEC): org exists; its ~100 repos are Android HAL /
  build repos (`android_hardware_amlogic_*`, …). **No board-schematic repo**
  — FriendlyELEC publishes hardware documentation on its own wiki, not GitHub.
- **orangepi-xuelong**: user and org both 404 on the GitHub API. Orange Pi
  publishes hardware downloads on orangepi.org, which is outside sandbox
  egress. No official GitHub hardware mirror found.

## Honest scope

- Nothing was downloaded for this register: sandbox egress is limited to
  GitHub/npm/PyPI, so the classes reflect **what is already acquired locally**
  (`.cache/pi-components/sources/…`, `.cache/pi-research-followup/…`) plus the
  official Raspberry Pi datasheet links listed in the acquired README.
- `official-reduced` links are the manufacturer's own **reduced** schematics —
  power/connector detail, intentionally not full board Gerbers.
- `kernel-devicetree-listed` was name-level evidence and has now been
  **eliminated as a class** (2026-12-16): every board whose name appeared in
  the acquired upstream Linux v6.12 Allwinner DTS names list has had its
  actual `.dts` mirrored into `.cache/pi-catalogue/`. A device tree is still
  not a schematic, and the catalogue's own rule stands — it does not establish
  stock, support or driver completeness.
- A `none-recorded` row does not prove a schematic does not exist; it means
  none is recorded in this workspace. With the Allwinner .dts set exhausted,
  the next natural tranche is to probe maker GitHub orgs for the
  highest-value `none-recorded` rows the way the WalnutPi PDFs were
  recovered.
- No prices, stock or availability are asserted anywhere in the register.
