# Backlog execution — round 111 (2026-11-17)

## Hardware research: inspect Xradio XR829 package and carrier specifications for Yuzuki Lizard and Chameleon

**Task:** `pi-hardware-price-shipping-eagle`

**Branch:** `arena/74f27a74-html5`

**Starting HEAD:** `ac474850`

Continued the all-356-entry chip sourcing, technical document, and BOM-first workstream by extracting and reviewing the package dimensions, pin distribution, and carrier packing information of the Xradio XR829 Single-Chip WLAN/Bluetooth Datasheet Rev 1.5 (`PAPER-YUZUKI-XR829`). The byte-verified 2,097,805-byte PDF is mirrored in the YuzukiHD/YuzukiChameleon repository at commit `45c131bf828dbd401102a70109ff82ea67550f5a` (`Datasheet/XR829_Datasheet.pdf`); its SHA-256 remains `52053b3bb49d66a8f57c2289cae306581db98d5d910294168bf6dd9e67ce90e1`. No new source file was fetched. Bounded extraction selected pages 1, 2, 3, 7, 11, 25, 26, 29, and 32, recording extraction receipt SHA-256 `d84b50910fd1747edff9c343c4d87a8e9c4ab29a3152eadc2edd34e8bdb27921`.

Detailed review of the extracted pages established:
- **System Overview & Features (Page 7)**: Identifies the XR829 as a fully integrated 2.4GHz 802.11 b/g/n WLAN and Bluetooth 2.1+EDR/4.2 single-chip SoC in a compact $5\text{ mm} \times 5\text{ mm}$ QFN package.
- **Pin Assignment & List (Pages 11–12)**: Documents the 40-pin layout covering analog RF/XTAL, power supply domains (VDD14, VDD12, VDD_IO, VBAT, VDD33_PA), and digital interfaces (SDIO 4-bit, Bluetooth UART/PCM, wake/reset controls).
- **Package Dimensions & PCB Footprint (Pages 25–26)**: Table 7-1 and Figure 7-2 define the 40-pin QFN outline ($5.00 \pm 0.10\text{ mm} \times 5.00 \pm 0.10\text{ mm}$ body, $0.75 \pm 0.05\text{ mm}$ height, $3.30 \pm 0.15\text{ mm}$ exposed center ground pad, and $0.40\text{ mm}$ lead pitch).
- **Carrier Information (Page 29)**: Section 9 specifies standard customer delivery carriers as tray carrier (490 pcs per tray) and tape & reel carrier (4,900 pcs per reel).

This provides verified physical footprint and factory packaging evidence for the wireless subsystem fitted to Yuzuki Lizard (`PI0321`) and Yuzuki Chameleon (`PI0322`).

However, the datasheet review does not establish an exact orderable commercial MPN suffix, current distributor stock, active factory lifecycle, or full revision-matched assembly BOMs for PI0321 and PI0322. The board maker's CERN-OHL license does not relicense the XR829 PDF. No schematic phase was started.

## Results and preserved gates

- Updated `PAPER-YUZUKI-XR829` extracted pages to `[1, 2, 3, 7, 11, 25, 26, 29, 32]` with extraction receipt SHA-256 `d84b50910fd1747edff9c343c4d87a8e9c4ab29a3152eadc2edd34e8bdb27921`.
- Refined `PAPER-YUZUKI-XR829` review scope and finding in `docs/catalogues/pi-component-evidence.json` to record verified QFN-40 5x5mm package outline, 0.40mm pitch, and 490/tray / 4,900/reel carrier counts.
- Source and document totals remain strictly preserved: **90 byte-verified source files, 72,876,889 bytes, 112 sources, 41 technical documents, and 2 actual whitepapers**.
- All **356** catalogue rows remain open across **29** groups. Complete chip sourcing **0**, complete procurement BOMs **0**, and schematic prerequisites met **0**.
- Strict gates holding PR #274 unmerged remain intact.

## Checks

- `.cache/pi-research-venv/bin/python tools/pi-research/component_documents.py --id PAPER-YUZUKI-XR829 --pages 1,2,3,7,11,25,26,29,32` — extraction verified (SHA-256 `d84b50910fd1747edff9c343c4d87a8e9c4ab29a3152eadc2edd34e8bdb27921`).
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py` — rebuilt all 44 research outputs.
- `.cache/pi-research-venv/bin/python tools/pi-research/build.py --check` — passed; all 44 output contents, retained byte hashes, and manifest inputs match the offline rebuild.
- `.cache/pi-research-venv/bin/python -m unittest discover -s tests -p 'test_pi_*.py'` — passed (155 tests, 2 skips).
- `npm run test:steven-greeran-resume` — passed (unit + Chromium mobile viewport).
- `node scripts/build-html5-browser-catalog.mjs --check` — passed (108 approved entrypoints).
- `node scripts/build-html5-offline-launcher-assets.mjs --check --profile [public|volume1|volume2]` — passed.
