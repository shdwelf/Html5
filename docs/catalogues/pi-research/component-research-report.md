# Chip sourcing, technical documents and BOMs — all356 scope, unfinished

**Owner priority:** finish chip sourcing, correctly classified whitepapers/technical
references and BOMs for **all356 entries /29 groups before further schematics**.
PR274 remains subject to the owner's hardware-schematic merge condition.

Review/reference label **2026-11-17**; not an independently logged
retrieval timestamp. No mass refresh of old prices, dates, offers or CAD sources.
Original catalogue, native ZIP, price ledger and carrier ledger remain unchanged.
All data here are public-safe research. No private Drive document is included.

## Result of this bounded sourcing tranche

- **90 specific files /72,876,889 bytes** acquired from pinned
  GitHub blobs, verified by size/Git-blob/SHA256 **and exact commit→root-tree→
  directory→path/blob membership**. Git commit dates are publisher metadata, not
  acquisition receipts. PDFs stay in ignored caches.
- **132 entries** now have newly recorded, cited platform/chip-family
  labels. This is **not 132 fully sourced chip BOMs**. Other catalogue entries
  remain visible with a specific open prerequisite, not a fabricated processor.
  **The initial broad index-derived label intake is not independently audited
  per board**; even cited manufacturer labels require exact revision confirmation.
- **41 technical-document records**, including **2 actual manufacturer whitepapers**.
  Datasheets, product briefs, module specifications, IP-core descriptions and
  whitepapers are never conflated. An application-note section inside a datasheet
  is not a new standalone whitepaper.
- **3 parsed component tables /132 source rows**:
  **2 newly matched catalogue BOM tables /90 lines**;
  **1 unmatched TINY200r3 lead** excluded from catalogue BOM coverage.
- **5 new primary distributor observations**; no approved purchase,
  no validated delivery quote and **zero complete procurement BOMs**.
- **5 acquired PDFs have blocked text extraction** (encryption or parser failure),
  and image-only/insufficient-text documents remain unreviewed as technical content.
  Batch extraction returns nonzero for these failures; it is not an all-pass result.
- **All356 entries remain open**. Existing two Blueberry native pairs and354 missing
  pairs are unchanged. No new schematic/CAD/HDL/vendor engineering was performed.

## Deliverables

[Filterable workbook](pi-hardware-comparison.xlsx) includes separate component
coverage, group summary, BOM documents/lines, technical papers, source register
and distributor leads. [All356 prerequisites](component-coverage.csv),
[all29 groups](component-group-coverage.csv), [BOM documents](component-bom-documents.csv),
[lossless-field BOM lines](component-bom-lines.csv), [technical document register](component-technical-documents.csv),
[component leads](component-sourcing.csv), [source identities](component-document-sources.csv).
The canonical reviewed evidence is [pi-component-evidence.json](../pi-component-evidence.json).
The original two Blueberry BOM transcriptions remain in [blueberry-upstream-boms.csv](blueberry-upstream-boms.csv),
not duplicated into the new-table count.

### Concrete BOM problems retained, not silently corrected

| Parsed source | Catalogue mapping | Source lines | Source rows with quantity/reference-name mismatch |
| --- | --- | ---: | --- |
| BOM-YUZUKI-CHAMELEON | PI0322 | 46 | 37 |
| BOM-YUZUKI-LIZARD-MIRROR | PI0321 | 44 | 8,17,39 |
| BOM-TINY200-R3-IDENTITY-LEAD | UNMATCHED: not a catalogue BOM | 42 | none in bounded count |

- **Chameleon row37:** thirteen reference names but quantity10. **Row8:**
  `EMMC04G-M627-A01` manufacturer-part cell versus `THGBMJG7C1LBAIL` name/value.
  No silent replacement or RAM/storage capacity selection. H1 is unsoldered by
  default; D19/D21 can be omitted for testing according to notes, not automatically DNP.
  August21 schematic, August28 BOM/pick-place and later Gerber filenames still
  need exact revision/assembly reconciliation.
- **Lizard mirror row8:** eleven names versus quantity2; row17 nine versus8;
  row39 two names versus quantity1 may involve an alias/label. A comma-separated
  name is not proof of a second physical component. Passives labelled `任意`
  ('any') are not purchasable exact MPN/rating/tolerance specifications.
  The mirror is not an independently authenticated original release.
- **TINY200r3:** no verified identity link to the catalogue's MangoPiR3, so no
  catalogue row is credited. The related r1 workbook exceeds the bounded reader's
  declared-dimension limit; that is a retained failure, not a fabricated BOM.

### Chip/document identity and sourcing findings

- Blueberry's `RTL8723BS.pdf` is an **RL-SM02BD module specification**, not a
  bare Realtek silicon datasheet. The module manufacturer/ordercode remains open.
- NS2009 documents **both MSOP10 and QFN16**. The initial QFN change-history
  excerpt must not incorrectly disqualify the source MSOP10 footprint. Exact
  ordercode and pin/geometry suitability still require review.
- The EA3059 mirror contains **one page only**. The E907 description is
  **processor IP**, not a purchasable packaged IC or an SoC manufacturing licence.
- Luckfox PiA/AW use **RV1106G3**, PiB/BW **RV1106G2**. The acquired RV1103
  datasheet is context only, deliberately not credited to these Pi variants.
- DigiKey's inspected exact **XC6210B332MR-G** pane states CT/stock20159 and
  USD0.78000 at1; the different7047-unit search snippet is not merged into it.
  The manufacturer ordering table identifies MR-G/SOT25/3000reel; CT is a
  distributor carrier. Thermal/CE/pin/population/lifecycle and delivery remain open.
- X-On's primary **AXP313A** pane states2510/USD1.512/MOQ1/multiple1 but a
  prospective December15–21 ship window. Its zero-stock/USD1.8485 search result is
  not mixed with that pane. Exact dispatch, authorized channel, carrier and lifecycle
  are unknown; this is **not approved ready inventory**. No RFQ was submitted.
- ART-Pi maker metadata says **Rev.A**, `chip_name STM32H750XBHx` versus feature
  text **STM32H750XBH6 /TFBGA240**, AP6212 **module**,32MiB SDRAM and16MiB SPI/8MiB
  QSPI. Hardware documents live under **V1.5**; revision/population is not reconciled.
  Duplicate/inconsistent D1/D3/D2/D4 LED labels remain literal, not an invented BOM.
  The bounded12-entry `documents/board` subtree contains schematic/reference PDFs
  and three chip PDFs, not a parsed BOM. That is not whole-repository/global absence.
  The metadata price is not a fresh price/stock observation; SDK/firmware/ADB,
  networking, mini-program and linked tutorial instructions were **not executed**.
- The newly acquired **AW9364** LED-driver datasheet's page1 names **AW9364DNR /
  DFN2x2-8L**. Main board versus display/peripheral applicability remains unassigned.
  Its **Confidential** footer and conditional reproduction notice remain explicit;
  it is not a whitepaper or a fully reviewed/licensed assembly source. The separate
  **W25Q128** mirror is encrypted/restricted and was **not decrypted or text-reviewed**;
  a filename does not establish exact flash ordercode/package/lifecycle.
- BananaPi's inspected M7 BOM thread directs the requester to contact; that
  bounded thread does not deliver a BOM or prove global absence. No seller contacted.
- OpenWrt One's official index lists KiCad sheets and chip manuals; those links
  are not acquired native files or a component BOM. AiPi's distinct S1 XLS/S2 ZIP
  links remain **unparsed**, not filled from the firmware or module description.
  The resource host is outside the workspace outbound-host allowlist. Old
  `Ai-Thinker-Open` repository routes returned404; the kit's canonical organisation
  is `Ai-Thinker-AIoT`. The newly inspected164-entry combo-AT guide tree and zero
  exact-BOM code-search results do not acquire either Eyes BOM or establish absence.

## All29 groups remain in scope

'Platform' below means a cited label only; 'new BOM' means a parsed source table,
not a released or manufacturing-complete assembly BOM.

| Group | Entries | Platform labels | New BOM tables | Open |
| --- | ---: | ---: | ---: | ---: |
| Raspberry Pi | 32 | 19 | 0 | 32 |
| Banana Pi | 92 | 89 | 0 | 92 |
| Orange Pi | 67 | 0 | 0 | 67 |
| FriendlyELEC NanoPi / ZeroPi | 57 | 0 | 0 | 57 |
| Radxa ROCK / ROCK Pi | 25 | 0 | 0 | 25 |
| Sipeed Lichee / Longan | 7 | 7 | 0 | 7 |
| MangoPi | 10 | 0 | 0 | 10 |
| Cool Pi | 15 | 0 | 0 | 15 |
| WalnutPi | 5 | 5 | 0 | 5 |
| CherryPi | 3 | 0 | 0 | 3 |
| Blueberry-PI | 2 | 2 | 0 | 2 |
| DongshanPi / YuzukiPi | 7 | 2 | 2 | 7 |
| Durian Pi | 3 | 0 | 0 | 3 |
| 9Tripod Pico Pi | 1 | 0 | 0 | 1 |
| Luckfox Pico Pi | 4 | 4 | 0 | 4 |
| TechNexion PICO-PI | 4 | 0 | 0 | 4 |
| RUBIK Pi | 1 | 0 | 0 | 1 |
| Sakura Pi | 2 | 0 | 0 | 2 |
| SpacemiT MUSE Pi | 2 | 0 | 0 | 2 |
| Atomic Pi | 1 | 0 | 0 | 1 |
| Purple Pi | 3 | 0 | 0 | 3 |
| LeMaker Banana | 1 | 0 | 0 | 1 |
| Lemon Pi | 1 | 0 | 0 | 1 |
| Roseapple Pi | 1 | 0 | 0 | 1 |
| ART-Pi | 1 | 1 | 0 | 1 |
| AiPi | 2 | 2 | 0 | 2 |
| BearPi | 1 | 1 | 0 | 1 |
| ClockworkPi | 4 | 0 | 0 | 4 |
| Blackberry Pi | 2 | 0 | 0 | 2 |

## Rights and reproducibility

The Chameleon BOM transcription preserves the source **CERN-OHL-S-2.0** notice:
[original licence bytes](../pi-component-notices/chameleon-CERN-OHL-S-2.0.txt).
The Lizard mirror claims the same hardware licence; its distinct
[original notice bytes](../pi-component-notices/lizard-mirror-CERN-OHL-S-2.0.txt)
are retained without claiming original-author authentication. Source URLs,
commit/root-tree/blob/SHA256 and original cell values remain traceable. This
normalization adds reference-name counts and issues; it does **not** change the
upstream circuit/BOM or certify a complete source release.

The unrelated TINY200 repository's exact [root MIT notice](../pi-component-notices/tiny200-source-MIT-LICENSE.txt)
credits **2019Kendryte** and describes software/associated documentation. It is
preserved as found, **not** an independently authenticated original board-author
hardware grant or a licence for every BOM/chip/source in that repository. The
42-line lead remains unmatched and rights applicability remains unapproved.

**Root hardware licences do not relicense embedded/mirrored chip documents.**
XR829 Rev1.5 expressly requires written permission for reproduction. The RP2350
whitepaper has CC BY-ND4 and vendor-resource limitations. Original PDFs, extracted
pages and restricted/third-party documents are **not** in this public delivery.
Factual findings and links are retained, not a substitute unlicensed whitepaper.

Offline `build.py --check` validates canonical evidence and reproducible outputs
without these ignored caches, internet, PDF tools or downloaded code. Optional
`component_sources.py` reacquires only explicitly locked blobs; optional
`component_documents.py` safely extracts selected scalar cells/pages and returns
nonzero when any source is blocked. It never executes macros, embedded PDF
JavaScript/actions, firmware, CAD, ULPs or upstream instructions. Hash success
is identity evidence, not manufacturer authenticity, current stock or circuit rights.

## Ordered remainder / gate before schematics

1. Continue the **224 unrecorded platform-label rows**, and deepen the132 label-only
   rows to exact board/revision/assembly/component identity. Keep all356 present;
   family indexes and naming guesses never fill a full BOM.
2. Prioritize authoritative **AiPi S1/S2 BOMs, Pico-family design/BOM packages,
   WalnutPi module versus carrier BOMs**, then original maker Lizard identity and
   Chameleon memory/quantity/population conflicts. Review rights before copying.
3. Finish full per-reference manufacturer MPN/package/rating/tolerance/DNP,
   lifecycle and traceable quantity-one carrier/stock research. Preserve absent,
   proprietary, MOQ, alias and alternate-qualification gaps. Whitepaper applicability
   is separate and may be unavailable for a particular obsolete/proprietary platform.
4. Obtain exact seller/basket delivery evidence for **Kingshill VI00850 AND
   Frederiksted VI00840** only through separately authorized routes. Shipping, tax,
   duty, brokerage, insurance, forwarding and landed amounts stay blank when unknown.
5. Only after the chip/document/BOM prerequisites are genuinely met, resume native
   schematics and real engineering/ERC/DRC review, then VLSI/VHDL → NI → MATLAB →
   actual bootable GEE QCOW2/ISO. No merge based on CI or a coverage spreadsheet.

## New source register and exact inspection scope

- **PAPER-BB-V3S** — https://github.com/petit-miner/Blueberry-PI/blob/8e5f529aa944d0ec7fb9a602106b28ec3f422d60/Hardware/Datasheets/IC/Allwinner_V3s_Datasheet_V1.0.pdf
  - bytes-verified-content-scope-below
- **PAPER-BB-EA3036** — https://github.com/petit-miner/Blueberry-PI/blob/8e5f529aa944d0ec7fb9a602106b28ec3f422d60/Hardware/Datasheets/IC/EA3036_2A_1.0.pdf
  - bytes-verified-content-scope-below
- **PAPER-BB-NS2009** — https://github.com/petit-miner/Blueberry-PI/blob/8e5f529aa944d0ec7fb9a602106b28ec3f422d60/Hardware/Datasheets/IC/NS2009EN.PDF
  - bytes-verified-content-scope-below
- **PAPER-BB-PT4101** — https://github.com/petit-miner/Blueberry-PI/blob/8e5f529aa944d0ec7fb9a602106b28ec3f422d60/Hardware/Datasheets/IC/PT4101E.pdf
  - bytes-verified-content-scope-below
- **PAPER-BB-RTL8723BS** — https://github.com/petit-miner/Blueberry-PI/blob/8e5f529aa944d0ec7fb9a602106b28ec3f422d60/Hardware/Datasheets/IC/RTL8723BS.pdf
  - bytes-verified-content-scope-below
- **PAPER-BB-HR911105A** — https://github.com/petit-miner/Blueberry-PI/blob/8e5f529aa944d0ec7fb9a602106b28ec3f422d60/Hardware/Datasheets/Connectors/HR911105A.pdf
  - bytes-verified-content-scope-below
- **BOM-YUZUKI-CHAMELEON** — https://github.com/YuzukiHD/YuzukiChameleon/blob/45c131bf828dbd401102a70109ff82ea67550f5a/Hardware/BOM&PickAndPlace/BOM.xlsx
  - bytes-verified-content-scope-below
- **YUZUKI-CHAMELEON-README** — https://github.com/YuzukiHD/YuzukiChameleon/blob/45c131bf828dbd401102a70109ff82ea67550f5a/README.md
  - selected-content-reviewed
- **YUZUKI-CHAMELEON-LICENSE** — https://github.com/YuzukiHD/YuzukiChameleon/blob/45c131bf828dbd401102a70109ff82ea67550f5a/LICENSE
  - selected-content-reviewed
- **PAPER-YUZUKI-H616-BRIEF** — https://github.com/YuzukiHD/YuzukiChameleon/blob/45c131bf828dbd401102a70109ff82ea67550f5a/Datasheet/h616-brief.pdf
  - bytes-verified-content-scope-below
- **PAPER-YUZUKI-AXP313A** — https://github.com/YuzukiHD/YuzukiChameleon/blob/45c131bf828dbd401102a70109ff82ea67550f5a/Datasheet/AXP313A_Datasheet_V1.0_cn.pdf
  - bytes-verified-content-scope-below
- **PAPER-YUZUKI-XR829** — https://github.com/YuzukiHD/YuzukiChameleon/blob/45c131bf828dbd401102a70109ff82ea67550f5a/Datasheet/XR829_Datasheet.pdf
  - bytes-verified-content-scope-below
- **PAPER-YUZUKI-XR829-BRIEF** — https://github.com/YuzukiHD/YuzukiChameleon/blob/45c131bf828dbd401102a70109ff82ea67550f5a/Datasheet/XR829_Brief.pdf
  - bytes-verified-content-scope-below
- **PAPER-LUCKFOX-RV1103** — https://github.com/LuckfoxTECH/Luckfox-Pico-docs/blob/fbf6a2bc22ebe02125205cfbae431e5e15267dcf/Docs/datasheets/Rockchip_RV1103_Datasheet_V1.5-20251212.pdf
  - bytes-verified-content-scope-below
- **PAPER-LUCKFOX-RV1106** — https://github.com/LuckfoxTECH/Luckfox-Pico-docs/blob/fbf6a2bc22ebe02125205cfbae431e5e15267dcf/Docs/datasheets/Rockchip_RV1106_Datasheet_V2.2-20260602.pdf
  - bytes-verified-content-scope-below
- **PAPER-ARTPI-STM32H750** — https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/blob/d46b683271294eeb1a47973ec4e8a48d410a115c/documents/board/STM32H7/STM32H750xx%20Datasheet.pdf
  - bytes-verified-content-scope-below
- **PAPER-CLOCKWORK-AXP2101** — https://github.com/clockworkpi/PicoCalc/blob/fdcfe2c87a56b6dbcd540e91de1161d483872af9/AXP2101_Datasheet_V1.4.pdf
  - bytes-verified-content-scope-below
- **BOM-YUZUKI-LIZARD-MIRROR** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/Hardware/BOM/BOM.xlsx
  - bytes-verified-content-scope-below
- **YUZUKI-LIZARD-README-MIRROR** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/README.md
  - selected-content-reviewed
- **YUZUKI-LIZARD-LICENSE-MIRROR** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/Hardware/LICENSE
  - selected-content-reviewed
- **PAPER-YUZUKI-V851S-BRIEF** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/Hardware/Datasheets/V851S_Brief_EN_V1.0.pdf
  - bytes-verified-content-scope-below
- **PAPER-YUZUKI-E907** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/Hardware/Datasheets/T-Head%20XuanTie%20E907%20Processor%20Datasheet_20221108.pdf
  - bytes-verified-content-scope-below
- **PAPER-YUZUKI-EA3059** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/Hardware/Datasheets/Everanalog-EA3059.pdf
  - bytes-verified-content-scope-below
- **PAPER-YUZUKI-AW8010** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/Hardware/Datasheets/Awinic-AW8010AFCR.pdf
  - bytes-verified-content-scope-below
- **PAPER-YUZUKI-CH343** — https://github.com/rafaellupo/Yuzukilizard/blob/089561bbb9bcc48dd77772535659c53e359a9f18/Hardware/Datasheets/WCH-CH343.pdf
  - bytes-verified-content-scope-below
- **BOM-TINY200-R1-IDENTITY-LEAD** — https://github.com/HandsomeYingyan/TINY200/blob/2ee6cd838db2f71b9bb45dd8fffbc88024e1385c/r1/Tiny200-BOM.xlsx
  - bytes-verified-content-scope-below
- **BOM-TINY200-R3-IDENTITY-LEAD** — https://github.com/HandsomeYingyan/TINY200/blob/2ee6cd838db2f71b9bb45dd8fffbc88024e1385c/r3/Tiny200r3-BOM.xlsx
  - bytes-verified-content-scope-below
- **TINY200-README** — https://github.com/HandsomeYingyan/TINY200/blob/2ee6cd838db2f71b9bb45dd8fffbc88024e1385c/README.md
  - selected-content-reviewed
- **TINY200-LICENSE** — https://github.com/HandsomeYingyan/TINY200/blob/2ee6cd838db2f71b9bb45dd8fffbc88024e1385c/LICENSE
  - selected-content-reviewed
- **DOC-LICHEE-ZERO** — https://github.com/sipeed/sipeed_wiki/blob/70d8b083ca057c4d8c4f82350b49237333a68d88/docs/hardware/en/lichee/Zero/Zero.md
  - selected-content-reviewed
- **DOC-LICHEE-NANO** — https://github.com/sipeed/sipeed_wiki/blob/70d8b083ca057c4d8c4f82350b49237333a68d88/docs/hardware/en/lichee/Nano/Nano.md
  - selected-content-reviewed
- **DOC-LICHEE-RV** — https://github.com/sipeed/sipeed_wiki/blob/70d8b083ca057c4d8c4f82350b49237333a68d88/docs/hardware/en/lichee/RV/RV.md
  - selected-content-reviewed
- **DOC-LICHEE-RV-NANO** — https://github.com/sipeed/sipeed_wiki/blob/70d8b083ca057c4d8c4f82350b49237333a68d88/docs/hardware/en/lichee/RV_Nano/1_intro.md
  - selected-content-reviewed
- **DOC-LICHEE-4A** — https://github.com/sipeed/sipeed_wiki/blob/70d8b083ca057c4d8c4f82350b49237333a68d88/docs/hardware/en/lichee/th1520/lpi4a/1_intro.md
  - selected-content-reviewed
- **DOC-LICHEE-ZEROPLUS** — https://github.com/sipeed/sipeed_wiki/blob/70d8b083ca057c4d8c4f82350b49237333a68d88/docs/hardware/en/lichee/ZeroPlus/ZeroPlus.md
  - selected-content-reviewed
- **DOC-LONGAN-3H** — https://github.com/sipeed/sipeed_wiki/blob/70d8b083ca057c4d8c4f82350b49237333a68d88/docs/hardware/en/longan/h618/lpi3h/1_intro.md
  - selected-content-reviewed
- **DOC-RPI-PICO** — https://github.com/raspberrypi/documentation/blob/adc6175c45fda13ab7f9930436e181811b5dd46a/documentation/asciidoc/microcontrollers/pico-series/about_pico.adoc
  - selected-content-reviewed
- **DOC-RPI-SBC-MODELS** — https://github.com/raspberrypi/documentation/blob/adc6175c45fda13ab7f9930436e181811b5dd46a/documentation/asciidoc/computers/sbcs/sbc-models.adoc
  - selected-content-reviewed
- **DOC-RPI-ZERO-MODELS** — https://github.com/raspberrypi/documentation/blob/adc6175c45fda13ab7f9930436e181811b5dd46a/documentation/asciidoc/computers/zero/zero-models.adoc
  - selected-content-reviewed
- **BPI-PLATFORM-INDEX** — https://docs.banana-pi.org/en/home
  - All three returned chunks. Product index only; linked per-model documents not all read.
- **BPI-M7-PLATFORM** — https://docs.banana-pi.org/en/BPI-M7/BananaPi_BPI-M7
  - Returned chunk0 of4, key parameters and comparison table only.
- **BPI-M7-BOM-ACCESS** — https://forum.banana-pi.org/t/requesting-bom-for-banana-pi-m7-board/23655
  - Chunk0 of2, both substantive posts. Related/footer posts not fully read.
- **OPENWRT-ONE-HARDWARE-INDEX** — https://one.openwrt.org/hardware/
  - Entire one-chunk directory index. No listed native CAD file downloaded/opened.
- **AIPI-EYES-RESOURCES-REVIEW** — https://docs.ai-thinker.com/en/eyes/
  - Entire single returned chunk. Linked XLS/ZIP/PDF documents not acquired.
- **LUCKFOX-PI-PLATFORMS** — https://wiki.luckfox.com/Luckfox-Pico-Pi/
  - Entire single returned chunk.
- **RADXA-ROCK3-RESOURCES** — https://docs.radxa.com/en/rock3
  - Entire single returned chunk.
- **RADXA-ROCK5B-INTERFACE** — https://docs.radxa.com/en/rock5/rock5b/hardware-design/hardware-interface
  - Chunk0 of3 only; chip diagram heading, eMMC and first GPIO tables.
- **RADXA-ROCK5B-DOWNLOADS** — https://docs.radxa.com/en/rock5/rock5b/download
  - Chunk0 of3 only (software downloads); hardware resources later chunks not inspected.
- **FRIENDLYELEC-INDEX** — https://wiki.friendlyelec.com/wiki/index.php/Main_Page
  - Chunk0 of5, NanoPi/NanoPC product-name list only.
- **ORANGEPI-RESOURCE-FAILURE** — https://www.orangepi.org/orangepiwiki/index.php/Main_Page
  - fetch_page failed HTTP500; no body obtained.
- **STOCK-DK-XC6210** — https://www.digikey.com/en/products/detail/torex-semiconductor-ltd/XC6210B332MR-G/2138119
  - Chunks0,10,11 of13. Substantive specifications and price/stock pane in11; remaining footer not read.
- **STOCK-XON-AXP313A** — https://www.xonelec.com/mpn/x-powers/axp313a
  - Chunk0 of4, exact product/price/availability/MOQ pane only; generated cross-sell suggestions ignored.
- **PAPER-TOREX-XC6210** — https://product.torexsemi.com/system/files/series/xc6210.pdf
  - Chunk0 of8 only: general description, ordercode/selection/pin tables, abs-max and first electrical rows. No byte download/hash.
- **WHITEPAPER-RP2350-SECURITY** — https://pip-assets.raspberrypi.com/categories/1260-security/documents/RP-009377-WP-1-Understanding%20RP2350_s%20security%20features.pdf
  - Chunks0,1,2 of5; colophon/scope, security architecture and implementation introduction. No downloaded PDF/byte hash.
- **WHITEPAPER-RZV2H-ROBOTICS** — https://www.renesas.com/ja/document/whp/simulation-real-world-robotics-renesas-rzv2h
  - Chunks0,1 of3 only: abstract, platform, DDS/DRP-AI3 and initial evaluation discussion; conclusion/footer not reviewed.
- **DOC-WALNUTPI-1** — https://github.com/walnutpi/walnutpi-1/blob/977d660ade7a8e00c83ce3858773f928e03a21b9/README.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **NOTICE-WALNUTPI-1** — https://github.com/walnutpi/walnutpi-1/blob/977d660ade7a8e00c83ce3858773f928e03a21b9/LICENSE
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-2** — https://github.com/walnutpi/walnutpi-2/blob/b96231a65670989928dd3b720a06bd488ccc1319/README.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-2B-ACCESS** — https://github.com/walnutpi/walnutpi-2/blob/b96231a65670989928dd3b720a06bd488ccc1319/hardware/2B/schematic/README.txt
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-1-PARAMETERS** — https://github.com/walnutpi/walnutpi_wiki/blob/f465c3507be888339ac9a4b729758afc2f477cf3/docs/walnutpi_1/intro/hw-parameter.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-2-PARAMETERS** — https://github.com/walnutpi/walnutpi_wiki/blob/f465c3507be888339ac9a4b729758afc2f477cf3/docs/walnutpi_2/intro/hw-parameter.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-1-RESOURCES** — https://github.com/walnutpi/walnutpi_wiki/blob/f465c3507be888339ac9a4b729758afc2f477cf3/docs/walnutpi_1/intro/download.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-2-RESOURCES** — https://github.com/walnutpi/walnutpi_wiki/blob/f465c3507be888339ac9a4b729758afc2f477cf3/docs/walnutpi_2/intro/download.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-CM1** — https://github.com/walnutpi/walnutpi_wiki/blob/f465c3507be888339ac9a4b729758afc2f477cf3/docs/walnutpi_1/getting_start/cm1-peripherals.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-ZEROW** — https://github.com/walnutpi/walnutpi_wiki/blob/f465c3507be888339ac9a4b729758afc2f477cf3/docs/walnutpi_1/getting_start/zerow-peripherals.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **DOC-WALNUTPI-CM2** — https://github.com/walnutpi/walnutpi_wiki/blob/f465c3507be888339ac9a4b729758afc2f477cf3/docs/walnutpi_2/getting_start/cm2-peripherals.md
  - Entire verified UTF-8 text file; linked pictures, CAD, software, stores and external resources not acquired/executed.
- **STOCK-LCSC-CH343P** — https://www.lcsc.com/product-detail/USB-Converters_WCH-Jiangsu-Qin-Heng-CH343P_C2846043.html
  - Chunk0 of2: exact MPN/package, primary LCSC stock/MOQ/price pane. Separate other-supplier pane not chosen; AI-translated technical prose not manufacturer authentication.
- **STOCK-LCSC-AW8010AFCR** — https://www.lcsc.com/product-detail/C164085.html
  - Chunk0 of2: exact MPN/package and LCSC primary stock/MOQ/price pane; no cart/quote/notification used.
- **STOCK-LCSC-EA3059QDR** — https://www.lcsc.com/product-detail/Power-Management-Specialized_Everanalog-IC-design-EA3059_C111586.html
  - Chunk0 of2: exact MPN/package and LCSC primary stock/MOQ/reference-price pane; separated two other-supplier panes.
- **PAPER-EA3059-ORDERING** — https://datasheet.lcsc.com/datasheet/pdf/07dbbf18a8e26d0c14f568a24dffd882.pdf?productCode=C111586
  - Chunks0,1 of4; feature/pin/conditional operating tables and explicit ordering table. No PDF bytes/hash/full waveform or remaining chapters reviewed.
- **PICO-ALLEGRO-ACCESS-FAILURE** — https://pip.raspberrypi.com/documents/RP-008379-DS
  - fetch_page HTTP500. Previously verified documentation identifies this as nonwireless Pico Allegro design files; linked ZIP never obtained.
- **AIPI-BOM-GITHUB-SEARCH** — https://github.com/Ai-Thinker-AIoT/AiPi-Open-Kits
  - Read-only GitHub BOM code search within maker repo returned only unrelated cJSON.c; global exact S1 XLS search0. Official docs lists distinct external S1 XLS/S2 ZIP; direct host is outside configured download allowlist.
- **DOC-ARTPI-README** — https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/blob/d46b683271294eeb1a47973ec4e8a48d410a115c/README.md
  - All94text lines read. Embedded SDK/mklink/scons instructions were read only; no source builds or commands run.
- **DOC-ARTPI-DEVELOPMENT** — https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/blob/d46b683271294eeb1a47973ec4e8a48d410a115c/documents/UM5002-RT-Thread%20ART-Pi%20%E5%BC%80%E5%8F%91%E6%89%8B%E5%86%8C.md
  - All99text lines read as development documentation only; no scripts/toolchains/firmware run.
- **PAPER-ARTPI-AW9364** — https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/blob/d46b683271294eeb1a47973ec4e8a48d410a115c/documents/board/%E5%85%83%E5%99%A8%E4%BB%B6%E6%89%8B%E5%86%8C/AW9364.pdf
  - PDF pages 1, 2, 3, 4 (ordering information and absolute ratings), 13 (DFN2x2-8L package dimensions), 14 (recommended land pattern), and 17 (disclaimer) extracted and reviewed; not full electrical or board-population review.
- **PAPER-ARTPI-W25Q128** — https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/blob/d46b683271294eeb1a47973ec4e8a48d410a115c/documents/board/%E5%85%83%E5%99%A8%E4%BB%B6%E6%89%8B%E5%86%8C/W25Q128.pdf
  - Bytes acquired/hash/pin-verified only. Bounded extraction refused encrypted/restricted PDF; no decryption or content review.
- **DOC-ARTPI-WEBSITE-DEVELOPMENT** — https://github.com/ART-Pi/website/blob/e4500bbddbbb802e3939b58863c02ca20cd3f5a8/docs/development/ART-Pi_%E5%BC%80%E5%8F%91%E6%89%8B%E5%86%8C.md
  - All99text lines read. Linked images, SDK tools and remote tutorials not fetched/executed.
- **DOC-ARTPI-WEBSITE-TUTORIAL** — https://github.com/ART-Pi/website/blob/e4500bbddbbb802e3939b58863c02ca20cd3f5a8/docs/tutorial/README.md
  - All39long text lines of tutorial index read; linked article bodies not fetched.
- **DOC-ARTPI-QUICKSTART** — https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/blob/d46b683271294eeb1a47973ec4e8a48d410a115c/documents/UM5001-RT-Thread%20ART-Pi%20%E5%BF%AB%E9%80%9F%E4%B8%8A%E6%89%8B.md
  - All54text lines read; no board networking, credentials, firmware uploads, ADB, mini-program or linked QR action performed.
- **DOC-ARTPI-HARDWARE-METADATA** — https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi/blob/d46b683271294eeb1a47973ec4e8a48d410a115c/RealThread_STMH750-ART-Pi.yaml
  - Only YAML text lines1–76/hardware fields reviewed; YAML was not interpreted and following project/build directives not executed.
- **DOC-BPI-SCHEMATICS-README** — https://github.com/BPI-SINOVOIP/BPI-Schematics/blob/452a0bd6d31ad8114cbf78d4771155576e9190c9/README.md
  - selected-content-reviewed
- **DOC-BPI-M1-SCH** — https://github.com/BPI-SINOVOIP/BPI-Schematics/blob/452a0bd6d31ad8114cbf78d4771155576e9190c9/M1/M1-Schematic.pdf
  - bytes-verified-content-scope-below
- **DOC-BPI-M1P-SCH** — https://github.com/BPI-SINOVOIP/BPI-Schematics/blob/452a0bd6d31ad8114cbf78d4771155576e9190c9/M1_Plus/M1_Plus-Schematic.pdf
  - bytes-verified-content-scope-below
- **DOC-BPI-M2-SCH** — https://github.com/BPI-SINOVOIP/BPI-Schematics/blob/452a0bd6d31ad8114cbf78d4771155576e9190c9/M2/M2-Schematic.pdf
  - bytes-verified-content-scope-below
- **DOC-RADXA-HWDESIGN-README** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/README.md
  - selected-content-reviewed
- **DOC-RADXA-HWDESIGN-LICENSE** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/LICENSE
  - selected-content-reviewed
- **DOC-RADXA-N10-PADS-DSN** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/PADS/ROCK-PI-N10-V1.3.DSN
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-PADS-PCB** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/PADS/ROCK-PI-N10-V1.3.pcb
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-PCBDOC** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-PCB-V1.3.PrjPcb/dalang-v1.3_20211125.PcbDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-PCBPRJ** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-PCB-V1.3.PrjPcb/dalang-v1.3_20211125.PrjPcb
  - selected-content-reviewed
- **DOC-RADXA-N10-AD-SCH01** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/01.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH02** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/02.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH03** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/03.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH04** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/04.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH05** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/05.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH06** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/06.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH07** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/07.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH08** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/08.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH09** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/09.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH10** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/10.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH11** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/11.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCH12** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/12.SchDoc
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-RADXA-N10-AD-SCHPRJ** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/VC099_V13_20211125.PrjPcb
  - selected-content-reviewed
- **DOC-RADXA-N10-AD-PRJSTRUCT** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/VC099_V13_20211125.PrjPcbStructure
  - selected-content-reviewed
- **DOC-RADXA-N10-AD-SCHLIB** — https://github.com/radxa/hw-design/blob/d1fdb2be2045bdc7488c0989382c62b63100fad6/rockpi_n10/AD/ROCK-PI-N10-SCH-V1.3.PrjPcb/VC099_V13_20211125_Library.SchLib
  - bytes-verified-native-cad-binary-not-parsed
- **DOC-ALLWINNER-A20-DS** — https://github.com/BPI-SINOVOIP/Allwinner-Official-Documents/blob/39682f48c77ce8d206ec27fea30aac745c1c4a77/A20/A20_Datasheet_v1.5_20150510.pdf
  - selected-content-reviewed
- **DOC-ALLWINNER-A31S-DS** — https://github.com/BPI-SINOVOIP/Allwinner-Official-Documents/blob/39682f48c77ce8d206ec27fea30aac745c1c4a77/A31s/A31s_Datasheet_v1.5_20150510.pdf
  - selected-content-reviewed
- **DOC-ALLWINNER-A83T-DS** — https://github.com/BPI-SINOVOIP/Allwinner-Official-Documents/blob/39682f48c77ce8d206ec27fea30aac745c1c4a77/A83T/A83T_Datasheet_v1.3_20150510.pdf
  - selected-content-reviewed
- **DOC-RPI-RP2040-OVERVIEW** — https://github.com/raspberrypi/documentation/blob/4cd2a62e2eed2fc26f5637d6415419f581cd2f47/documentation/asciidoc/microcontrollers/microcontroller-chips/rp2040.adoc
  - Selected overview paragraphs naming RP2040/QFN-56 and the boards, and describing/linking the datasheet and Pico/Pico W design files. The linked PDF and CAD files were not acquired or reviewed.
- **DOC-RPI-RP2350-OVERVIEW** — https://github.com/raspberrypi/documentation/blob/4cd2a62e2eed2fc26f5637d6415419f581cd2f47/documentation/asciidoc/microcontrollers/microcontroller-chips/rp2350.adoc
  - Selected RP2350 variant/package table and statements naming the Pico 2 family. The linked datasheet, Minimal Viable Board and VGA Carrier design downloads were not acquired.
- **DOC-BEARPI-GD32F303-LINKER** — https://github.com/BearPi/BearPi-IoT_GD_GD32F303/blob/1febedaddf5d30cc31f7ea74866d830c42726450/BearPi-IoT_GD32F303_Demo_Suites/Projects/01_GPIO_Running_LED/GCC/GD32F303RGT6.ld
  - The selected GCC linker script is named GD32F303RGT6.ld and declares 512 KiB flash and 64 KiB RAM. It is a demo build target, not a board BOM or proof of as-fitted silicon.
- **DOC-BEARPI-GD32F303-LED-README** — https://github.com/BearPi/BearPi-IoT_GD_GD32F303/blob/1febedaddf5d30cc31f7ea74866d830c42726450/BearPi-IoT_GD32F303_Demo_Suites/Projects/01_GPIO_Running_LED/readme.txt
  - The selected demo README says it is based on the BearPi-IoT_GD32F303 board and identifies the running LED at PB0. It does not identify exact PCB revision, fitted MCU suffix or full assembly BOM.
