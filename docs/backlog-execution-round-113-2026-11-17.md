# Backlog execution — round 113 (2026-11-17)

## Hardware research: inspect BPI-M2 maker schematic set and subsystem ICs

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `6dc85cf1`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing the subsystem IC sheets of the Banana Pi BPI-M2 schematic set (`PAPER-BPI-M2-SCH`) from the BPI-SINOVOIP/BPI-Schematics repository at commit `452a0bd6d31ad8114cbf78d4771155576e9190c9` (`M2/M2-Schematic.pdf`, 11 pages, SHA-256 `d85be472251a37c35fa7cbe601a91e3e786ef75e478546b41223933c07cf5742`). No new source files were fetched.

Detailed review of the schematic set established:
- **Sheet 1 (CPU1 Power Domains)**: Diagrams power rails (VDD-CPU, VDD-CPUS, VDD-SYS) and bypass capacitors for the primary SoC U1 (designated `CPU1`), corresponding to the Allwinner A31s FBGA460 pinout documented in `DOC-ALLWINNER-A31S-DS` (page 9: 460 balls, 0.8mm pitch, $18\text{ mm} \times 18\text{ mm}$).
- **Sheet 2 (Boot Configuration)**: Documents boot-strap resistor options for raw-NAND, eMMC, and TF card interfaces.
- **Sheet 5 (Power Management Unit)**: Explicitly identifies PMU U4 as X-Powers **AXP221s** in a QFN69 ($0.4\text{ mm}$ pitch, $8\text{ mm} \times 8\text{ mm}$) package, and records layout/decoupling notes citing the *A31s hardware design checklist*.
- **Sheet 10 (Gigabit Ethernet PHY)**: Explicitly identifies RGMII PHY U12 as Realtek **RTL8211E-VB**.
- **Sheet 11 (Wireless Subsystem)**: Documents WiFi module U30 as Ampak **AP6181** SDIO module, with an unpopulated alternate U6 `NC\RTL8188EUS` layout.

This corroborates the processor, PMIC, GbE PHY, and WiFi module placements for Banana Pi BPI-M2 (`PI0033`).

However, maker schematics alone do not establish exact orderable commercial MPN suffixes, factory reel/tray packaging codes, current distributor stock, or full revision-matched assembly BOMs for PI0033. Procurement authorization remains unresolved. No schematic phase was started.

## Results and preserved gates

- Refined `PAPER-BPI-M2-SCH` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified Sheet 1 CPU1 power rails, Sheet 5 AXP221s QFN69 PMU with A31s design checklist notes, Sheet 10 RTL8211E-VB GbE PHY, and Sheet 11 AP6181 WiFi module.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
