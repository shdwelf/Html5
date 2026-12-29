# Backlog execution — round 114 (2026-11-17)

## Hardware research: inspect T-Head XuanTie E907 RISC-V core IP specifications for Yuzuki Lizard

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `538546ea`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing all 7 pages of the T-Head XuanTie E907 Processor Datasheet (`PAPER-YUZUKI-E907`) from the rafaellupo/Yuzukilizard repository at commit `089561bbb9bcc48dd77772535659c53e359a9f18` (`Hardware/Datasheets/T-Head XuanTie E907 Processor Datasheet_20221108.pdf`, 541,306 bytes, SHA-256 `de222e7934ddaa4aacdac9e0ce09b68db59c6ef01f23bd78e89d85a731862723`). No new source files were fetched. Bounded extraction selected pages 1, 2, 3, 4, 5, 6, and 7, recording extraction receipt SHA-256 `32e691e731a924f75ec9062f8192f5e198064954b65ffcdd33e14b59b6e28e57`.

Detailed review of the extracted pages established:
- **Architecture & Interfaces (Page 1)**: Defines the E907 as a fully synthesizable microcontroller-class core compliant with RISC-V RV32IMA[F][D]C[P] ISA, incorporating a 5-stage integer pipeline, 64-bit AXI4.0 master bus, 32-bit AHB5 peripheral port, and optional single/double precision FPU and DSP execution unit.
- **Microarchitecture & Target Frequency (Page 2)**: Details core components targeting 400MHz to 1GHz operation for high-end MCU/MPU applications.
- **Memory Subsystem & Extensions (Pages 3–5)**: Documents configurable I/D caches (up to 32KB each), physical memory protection (PMP up to 16 regions), hardware performance monitor (HPM), and JTAG/cJTAG debug interfaces.
- **Ecosystem & Configuration (Page 6)**: Details software support (GCC, LLVM, CDK, QEMU, RT-Thread, FreeRTOS, AliOS-Things) and synthesis options (FPU, DSP, cache sizing, BHT table depth).
- **PPA Benchmarks (Page 7)**: Records reference power, performance, and area in TSMC 28nm HPCPlus: Dhrystone 2.0 DMIPS/MHz, CoreMark 3.85 CoreMark/MHz, standard cell gate count ~132K gates, and 1.0 GHz maximum frequency under worst-case PVT.

This provides verified processor-IP architectural evidence for the auxiliary RISC-V core integrated into the Allwinner V851S SoC fitted to Yuzuki Lizard (`PI0321`).

However, the IP datasheet is an architectural description of synthesizable logic, not an orderable commercial IC, complete SoC silicon specification, chip manufacturing grant, or V851S timing signoff. Full board BOM and procurement authorization remain unresolved. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-YUZUKI-E907` extracted pages to `[1, 2, 3, 4, 5, 6, 7]` with extraction receipt SHA-256 `32e691e731a924f75ec9062f8192f5e198064954b65ffcdd33e14b59b6e28e57`.
- Refined `PAPER-YUZUKI-E907` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified RV32IMA[F][D]C[P] ISA, 5-stage pipeline, AXI4.0 bus, and TSMC 28nm PPA metrics.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-YUZUKI-E907 --pages 1,2,3,4,5,6,7` — extraction verified (SHA-256 `32e691e731a924f75ec9062f8192f5e198064954b65ffcdd33e14b59b6e28e57`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
