# Backlog execution — round 116 (2026-11-17)

## Hardware research: inspect Xradio XR829 product brief specifications for Yuzuki Lizard and Chameleon

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `dd19a794`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing all 2 pages of the Xradio XR829 Product Brief Version 1.1 (`PAPER-YUZUKI-XR829-BRIEF`) from the YuzukiHD/YuzukiChameleon repository at commit `45c131bf828dbd401102a70109ff82ea67550f5a` (`Datasheet/XR829_Brief.pdf`, 1,955,342 bytes, SHA-256 `6f1458e6d842a0e1c61c23c023a99130b0ffb1506ec4e811a4791e1826d18a33`). No new source files were fetched.

Detailed review of the product brief established:
- **General Architecture & Packaging (Page 1)**: Defines the XR829 as a single-chip solution integrating 2.4GHz IEEE 802.11 b/g/n WLAN (up to 150 Mbps) and Bluetooth 2.1/4.0/4.2 dual mode; explicitly documents the $5\text{ mm} \times 5\text{ mm}$ 40-pin QFN package, single 3.0V–5.5V VBAT input supported by on-chip SMPS or LDO, reference clock options (19.2M, 24M, 26M, 38.4M, 40M, 52MHz, plus 32k/32.768kHz low-power sleep clock), and hardware Packet Traffic Arbitration (PTA) for WLAN/Bluetooth coexistence.
- **Bluetooth Features & System Block Diagram (Page 2)**: Documents Bluetooth Class 1/2/3 operation, high-speed 4 Mbps HCI UART, adaptive frequency hopping (AFH), eSCO audio links, and voice transcoders (A-law, $\mu$-law, CVSD). The functional block diagram illustrates full RF frontend integration (on-chip PA, LNA, and transmit/receive antenna switch), WLAN modem/MAC with SDIO 2.0 host interface, Bluetooth modem/link controller with PCM audio port, PMU, and eFuse arrays.

This corroborates the wireless transceiver subsystem design on Yuzuki Lizard (`PI0321`) and Yuzuki Chameleon (`PI0322`).

However, a vendor product brief is a high-level marketing overview, not a full silicon datasheet, pinout map, electrical timing specification, or populated board-level BOM. Exact orderable commercial suffix, current distributor stock, and complete assembly BOMs remain unverified. Procurement authorization remains unresolved. No schematic phase was started.

## Results and preserved gates

- Refined `PAPER-YUZUKI-XR829-BRIEF` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified 5x5mm 40-pin QFN package, 3.0V–5.5V VBAT range, PTA coexistence, and integrated frontend block diagram.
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
