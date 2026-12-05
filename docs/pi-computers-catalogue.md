# Pi / *pi hardware catalogue

**Review date: 2026-11-17.** This is a source-backed **name and hardware-class register**, not a buying guide, compatibility certification, or claim to have found every product ever called “Pi”.

**Files:** this readable catalogue and [the filterable, one-entry-per-row CSV](catalogues/pi-hardware-catalogue.csv). The register contains **356 named entries in 29 family/project groups**, including modules, carriers, microcontrollers, named variants, historical products and explicitly unresolved leads. **That is not 356 different Linux computers, 356 tested boards, or 356 products currently on sale.** No supplied/private document is reproduced here.

## 1. The requested names, resolved

| Name | What it actually identifies | Finding and sources |
| --- | --- | --- |
| **Raspberry Pi** | A manufacturer's computer, compute-module and microcontroller ranges | Pi 1–5, Zero and keyboard computers belong in the computer list. Compute Modules need carriers. Pico boards belong in a separate MCU list. [Official products](https://www.raspberrypi.com/products/) and [pinned model/revision documentation](https://github.com/raspberrypi/documentation/blob/dca9d9cedacc285d6376b89a3079dfea04a304d2/documentation/asciidoc/computers/raspberry-pi/revision-codes.adoc). |
| **Banana Pi** | A broad board/platform brand, not just one Raspberry Pi replacement | Its own index separates SBCs, routers, compute modules, industrial systems and MCU boards. “M4”, “M4 Berry”, “M4 Zero” and “M4 Super” are not interchangeable names. [Manufacturer index](https://docs.banana-pi.org/en/home). |
| **Blackberry Pi / BlackberryPi** | At least two separate maker-built handheld computers using Raspberry Pi boards and BlackBerry-style keyboards | **Zhou Xu:** Pi Zero W, BBQ20KBD keyboard, 320×240 display and custom case. **Taylor Hay:** Pi 4, Q10 keyboard and HyperPixel 4 Square. Neither source describes a BlackBerry-manufactured SBC family. [Xu's build](https://zxmake.dev/2023/08/05/blackberry-pi/), [Hay's build](https://hackaday.io/project/195587-blackberrypi-handheld). |
| **Pico Pi V2.0 / Pico PC** | 9Tripod's RK3588S Linux/Android SBC | The manufacturer calls it **Pico PC RK3588S**; historical reporting connects the **Pico Pi V2.0** name/silkscreen to that product. This is not an RP2040/RP2350 board. [Manufacturer](http://www.9tripod.com/showpro.php?id=137), [name cross-check](https://liliputing.com/pico-pi-v2-0-is-another-raspberry-pi-clone-with-a-rk3588s-processor/). Advertised RAM/storage maxima do not establish stocked configurations. |
| **Luckfox Pico Pi** | Four small embedded-Linux boards | **Pi A / A W:** RV1106G3, 256 MB RAM. **Pi B / B W:** RV1106G2, 128 MB RAM. Manufacturer documents Buildroot, 8 GB eMMC and 100 Mbps Ethernet; W adds wireless. **microSD is storage-only, not system boot.** [Manufacturer model page](https://wiki.luckfox.com/Luckfox-Pico-Pi/). |
| **TechNexion PICO-PI** | SoM-plus-carrier development kits | PICO-PI-IMX6, IMX7, IMX8M and IMX8M-MINI are Linux/Android development platforms, not Raspberry Pi Pico MCUs. The IMX7 kit explicitly combines a **PICO-PI-GL carrier** and **PICO-IMX7 module**. [IMX6](https://www.technexion.com/products/system-on-modules/evk/pico-pi-imx6/), [IMX7](https://developer.technexion.com/docs/system-on-modules/pico/pico-imx7/development-kits/pico-pi-imx7), [IMX8M](https://www.technexion.com/products/system-on-modules/evk/pico-pi-imx8m/), [IMX8M Mini](https://www.technexion.com/products/pico-pi-imx8m-mini). |
| **Raspberry Pi Pico** | Microcontroller boards, not ordinary desktop-Linux SBCs | **Pico, H, W, WH:** RP2040. **Pico 2, Pico 2 W:** RP2350. H/WH are header-populated variants. [Pico](https://www.raspberrypi.com/products/raspberry-pi-pico/), [Pico 2](https://www.raspberrypi.com/products/raspberry-pi-pico-2/). |
| Other **Pico/PicoW** collisions | Different products from different vendors | Banana Pi **Pico-RP2040** and **PicoW-S3** are MCU boards; **DongshanPI-PicoW** is an SSD210 embedded-Linux board. ClockworkPi **PicoCalc** is a Pico-based MCU handheld in its stock configuration. The shared string does not establish a processor, OS or pinout. [Banana index](https://docs.banana-pi.org/en/home), [Dongshan index](https://dongshanpi.com/index.ES/), [ClockworkPi](https://www.clockworkpi.com/). |

**Blackberry is not Blueberry:** [Blueberry-PI](https://github.com/petit-miner/Blueberry-PI) is a separate Allwinner V3s DIY SBC design with 64 MB RAM and two-/four-layer PCB variants. It is not one of the BlackBerry-keyboard handhelds.

## 2. How to read the register

### Hardware classes

- **SBC / embedded-Linux board:** a CPU board capable of the manufacturer's documented Linux workload. A minimal Buildroot device is not automatically a usable desktop computer.
- **Network computer:** router/headless SBC or networking appliance. Do not assume HDMI, desktop acceleration or onboard Wi-Fi.
- **SoM / compute module:** CPU/RAM core requiring a carrier or integration. “CM4” from different vendors does not establish interchangeability.
- **Carrier:** I/O board without the module's main CPU. Not a second independently bootable computer.
- **SoM/carrier kit / development platform:** an assembled platform or kit; do not count its module again as a new architecture.
- **MCU / MCU+FPGA:** firmware, RTOS or MicroPython-class boards. Included because the requested names include Pico, not because they are equivalent to Linux SBCs.
- **Handheld / keyboard / industrial computer:** complete systems or form factors, separated from bare CPU boards.
- **Index/unresolved lead:** a name found in an index or conflicting source, retained to prevent an apparent “complete list” from hiding unfinished verification.

### Evidence is not availability

The CSV keeps **evidence** and **availability** separate:

| Evidence value | What was established | What was not established |
| --- | --- | --- |
| `primary-product` / `primary-document` | Manufacturer's model page or technical documentation was read | Independent testing, complete driver support, stock, support lifetime or safety certification |
| `primary-index` | Name appears in the maker's catalogue/wiki index | Every linked product page, shipping status, present support or a complete historical family tree |
| `primary-project` | Creator/publisher repository or project description was read | Commercial availability, reproducible manufacture or blanket licensing of every file |
| `primary-kernel-source` | Board name and compatible identifier read in a tagged upstream Linux device tree | Shipped inventory, current driver completeness, present-day support or independent hardware testing |
| `primary-directory` | Name appears in the manufacturer's public file directory | That the filename is a distinct board, not an unreleased page, variant, accessory or revision |
| `indexed-primary-article` / `indexed-lead` | Search index exposes a relevant announcement/family name | Complete article body or current primary-page verification |
| `secondary-hands-on` / `secondary-historical` | A specific independent review or historical report exists | Current manufacturer support, current price/stock or fulfillment of old crowdfunding promises |
| `conflicting-primary-name` | A primary repository uses inconsistent names | Resolution of that contradiction |

`not-checked` in availability means **unknown, not unavailable**. Only an explicit source statement is recorded as `discontinued-per-source`. No prices, retail inventory claims or present-day cellular-network usability are inferred from old pages.

### Counting and scope rules

1. Entries are **named products/platforms/variants**, not unique chip designs. Headered Pico variants are visible; RAM/eMMC options, locale keyboards, ordinary PCB revisions, heatsinks, enclosures and bundles are generally not separate rows. Alternative names are in `aliases`.
2. The `scope` column identifies Pi-family items, ROCK-Pi successors, same-maker adjacent products, historical Banana products and unresolved leads. NanoPC and OpenWrt One are labelled adjacent, not silently renamed to Pi.
3. Family names are research groupings, **not an assertion that all names in a group have one current manufacturer**. LeMaker Banana, Blueberry-PI, the two Blackberry builders, and Purple Pi board IDs retain their own identities.
4. An entry based only on a primary index stays index-level even if a product is likely familiar. The catalogue does not silently promote familiarity to a tested specification.
5. Public pages change. Some directory mtimes and page metadata conflict with the review date. They are **not used as release dates**. Raspberry Pi's historical revision reference is pinned to a particular source commit; live catalogues are not immutable snapshots.

## 3. Family coverage and consequential caveats

| Family / group | Coverage in this register | Important qualification |
| --- | --- | --- |
| Raspberry Pi | 1/2/3/4/5, Zero, 400/500/500+, Compute Modules/IO boards and Pico | Original A/B and discontinued CM3 retained. Zero WH and Lite/storage options are aliases/configurations. Internal revision-code slots and Alpha prototype are not retail models. |
| Banana Pi | M/P/F/Forge SBCs; R/W routers; CM/AI/SM/core modules; selected industrial, MCU and carrier platforms | **CM7 (H618)** and **CM7s (RK3588S)** are different. The original **A31s M2** is separately verified in the maker’s historical source, not guessed from M2 Plus. The industrial index is broader than SBCs. |
| Orange Pi | Official wiki's model names plus separately marked directory leads | Main retail catalogue fetch failed; wiki/directory names are supplemented by explicitly labelled Linux v6.12 legacy board identities. Directory names such as 6, Zero 4, O1 and AIFLY are not promoted to verified shipped boards. 5/5B/5 Plus “32GB” pages, board revisions and metal-case bundles do not create more models. |
| FriendlyELEC | NanoPi, ZeroPi, NEO/Core, M/K/Fire/Duo, R-series; NanoPC adjacent rows | Headless routers are separate. The index is not proof that every LTS/RAM/revision SKU has been enumerated. |
| Radxa | ROCK Pi S/S0/E/X/N10 and ROCK 3/4/5 successor ranges | ROCK Pi 4 and ROCK 4 aliases are not double-counted. ROCK Pi X is **x86**, not Arm, and officially discontinued. N10 A/A+/B/C are grouped configurations; the maker marks original A EoL and warns of firmware differences. ROCK 4C is officially discontinued. The ROCK 4 family overview misdescribes RK3576 CPU cores; those core counts are deliberately not copied. |
| Sipeed | LicheePi Zero/Nano/Zero Plus, LicheeRV/RV Nano, LicheePi 4A and LonganPi 3H | LicheeRV is a module; 4A is LM4A plus carrier. Tiny Linux boards and RISC-V platforms have very different application/driver limitations. |
| MangoPi | Primary-verified MQ Pro; other names retained as leads | Allwinner's developer reference confirms MQ Pro. Main vendor/forum retrieval failed; MQ/MQ-R/Quad, R3 and mCore/platform variants remain a separate unresolved set. |
| Cool Pi | CP4B product plus indexed CP/CM/platform names | Only CP4B details were independently opened during this review. Broken/repeated pinout tables are not electrical verification. CM3/CM5 here are **Cool Pi**, not Raspberry modules. |
| WalnutPi | 1B/ZeroW/CM1 and 2B/CM2 | Publisher repositories separate H618 and T527 families. Modules are not extra standalone SBCs. |
| CherryPi | PC V7, V3S and H6 | Manufacturer's three-record series index was read. No questionable historical overclock/frequency claim is adopted. |
| Blueberry-PI | Two-/four-layer V3s DIY designs | Creator project, not BlackBerry hardware and not guaranteed purchasable stock. |
| DongshanPi / YuzukiPi | D1s/Nezha/One/Seven/PicoW and Lizard/Chameleon | Official documentation lists them; some are embedded development/module platforms rather than desktop SBCs. |
| Durian Pi | Documented HYY-P1 and HYY-D1; HYY-D2 unresolved | Repository “About” says D2 while actual README/documents describe P1/D1. D2 is not counted as a verified third model. |
| 9Tripod / Luckfox / TechNexion | The three non-Raspberry Pico Pi groups in §1 | Different processor families, form factors and software stacks; no shared-image or pinout assumption. |
| RUBIK Pi | RUBIK Pi 3 | Qualcomm QCS6490 development platform, not a Raspberry Pi OS compatibility promise. |
| Sakura Pi | RK3308B Linux board and Elara 1 MCU+FPGA | Not the same class of computer. Elara documentation has photo/benchmark placeholders. |
| SpacemiT MUSE Pi | MUSE Pi and MUSE Pi Pro | Announcement indexed, direct body sparse. K1/M1 chip naming differs between source revisions; exact chip is not resolved by copying a search snippet. |
| Atomic Pi | Intel Atom board | Real x86 Pi-named computer; power/breakout requirements differ from Raspberry Pi. |
| Purple Pi | R1/IDO-SBC2D06, OH and OH Pro | Manufacturer page mixes “OH” and “Purple Nano” wording. Retain board ID: SSD20x R1 and RK3566 OH must not be collapsed. |
| LeMaker Banana | Banana Pro historical ecosystem | Kept apart from the modern BPI-M naming catalogue. |
| Lemon Pi / Roseapple Pi | Historical S500 boards | Historical report explicitly corrects its earlier speculation: **different companies using the same reference design**, not simply a rename. |
| ART-Pi / AiPi / BearPi | Individually sourced MCU products | These family registers are bounded subsets, not every MCU board ever released by those vendors. |
| ClockworkPi | GameShell, DevTerm, uConsole and stock PicoCalc | Linux modular handhelds versus MCU handheld. DevTerm/uConsole chassis are not multiplied by all core/RAM options. |
| Blackberry Pi | Xu and Hay builds | Two complete Raspberry-Pi-based DIY handheld projects, **not two new SBC designs**. |

Primary starting points for the larger ranges: [Raspberry Pi](https://www.raspberrypi.com/products/), [Banana Pi](https://docs.banana-pi.org/en/home), [Orange Pi wiki](http://www.orangepi.org/orangepiwiki/index.php?title=Main_Page&mobileaction=toggle_view_mobile), [Orange directory](http://www.orangepi.org/html/hardWare/computerAndMicrocontrollers/details/), [FriendlyELEC](https://wiki.friendlyelec.com/wiki/index.php/Main_Page), [ROCK 3](https://docs.radxa.com/en/rock3), [ROCK 4](https://docs.radxa.com/en/rock4), [ROCK 5](https://docs.radxa.com/en/rock5), [Sipeed](https://wiki.sipeed.com/en/). Every CSV row also carries its own source URL.

## 4. Open verification register — not hidden behind “conclusive”

These are explicit remaining boundaries, **not negative existence claims**:

- **Legacy coverage:** the original Banana Pi M2 is now sourced separately; Orange Pi A20/Mini/2/Plus/Plus 2/Win and both Zero Plus 2 H3/H5 identities are backed by tagged Linux device trees; ROCK Pi S0 and N10 have maker pages. Still unreconciled: Orange Pi Mini 2/other early catalogue omissions, FriendlyELEC LTS/revision variants, Radxa legacy ROCK/Rock2 and same-vendor ZERO/module ranges. These remaining names are research leads, not independently verified additional CSV products.
- **MangoPi:** confirm each MQ/MQ Dual/MQ-R/Quad/R3, mCore and CyberPad/IOBoard name against original board documents; classify module versus carrier, and reconcile revisions/aliases.
- **Orange directory-only and Cool Pi index-only products:** read individual technical documents; distinguish released hardware from pending pages and distinguish complete systems from carriers/accessories. Directory mtime is not product release evidence.
- **Durian HYY-D2:** obtain primary documentation matching the title, or establish that it is a stale/mistyped description.
- **MUSE Pi / Pi Pro:** reconcile exact PCB/processor revisions against the current manufacturer manual, rather than treating K1/M1 labels in separate sources as equivalent.
- **Purple Pi:** reconcile board IDs, maker/reseller naming and configuration names; the SSD20x and RK3566 products are not interchangeable.
- **MCU family breadth:** BearPi HM/HM Nano/Pico and other ART-Pi/AiPi revisions need their own primary-model review; this register deliberately does not invent their spec tables from brand names.
- **Purchasability/support:** vendor-index presence is insufficient. A purchasing pass must independently check exact SKU, shipping destination, stock, power supply, cooling, image release, kernel provenance, graphics/video/camera/NPU drivers and license/firmware terms.
- **Global completeness:** there is no authoritative global registry of “*pi” names, and maker one-offs can appear at any time. No finite web survey can honestly prove an unrestricted, all-time exhaustive list.

## 5. Exclusions and compatibility warning

This is a **Pi-name/family survey**, not a list of every Raspberry Pi alternative. ODROID, BeagleBoard/BeagleBone, ASUS Tinker Board, Libre Computer, PINE64, Khadas, UDOO, LattePanda, Milk-V, VisionFive, Orange Pi accessories and other nonmatching product families would need a broader SBC catalogue. Their omission does **not** mean they are less capable or do not run Linux.

PiKVM/Pi-hole and similar software/appliance ecosystems are not silently added as independent generic CPU-board families. Bare chips (RP2040/RP2350), debug probes, Wi-Fi/NPU sticks, cameras, HATs, display boards, PoE modules and keyboard-controller MCUs do not become additional Linux computers because they appear beside an SBC in a shop.

**“Raspberry Pi compatible” must be decomposed:** board dimensions, mounting holes, connector placement, GPIO voltage, pin mux, HAT EEPROM, camera/display wiring, boot firmware, kernel device tree, peripheral drivers and OS images are separate checks. A 40-pin header, a shared SoC, “CM4” or “Pico” in a product name proves none of the others. No real hardware was purchased or exercised for this research.

## 6. Sources for smaller/historical families

The register links exact sources per row. Additional key source checks:

- [Compute Module technical documentation, pinned](https://github.com/raspberrypi/documentation/blob/dca9d9cedacc285d6376b89a3079dfea04a304d2/documentation/asciidoc/computers/compute-module/introduction.adoc): module/carrier distinction and CM3 discontinuation.
- [ROCK Pi X official wiki](https://wiki.radxa.com/RockpiX): A/B models, Intel x86 and discontinuation. [S0](https://docs.radxa.com/en/rockpi/rockpis0) and [N10 configurations](https://wiki.radxa.com/RockpiN10/hardware/models) resolve additional Pi-named ranges.
- [Original Banana Pi M2 publisher source](https://github.com/BPI-SINOVOIP/BPI-A31S-Android): A31s model identity, not an instruction to install the old Android SDK.
- [Linux v6.12 Allwinner Arm device trees](https://github.com/torvalds/linux/tree/v6.12/arch/arm/boot/dts/allwinner) and [Arm64 device trees](https://github.com/torvalds/linux/tree/v6.12/arch/arm64/boot/dts/allwinner): legacy Orange identities; each CSV row links its exact file. These names are source evidence, not a claim that a board was boot-tested.
- [MangoPi MQ Pro — Allwinner developer reference](https://www.aw-ol.com/solutions/24): primary ecosystem product evidence when the MangoPi site was unavailable.
- [Cool Pi homepage](https://www.cool-pi.com/) and [CP4B page](https://www.cool-pi.com/product/cp4b/).
- [WalnutPi 1](https://github.com/walnutpi/walnutpi-1), [WalnutPi 2](https://github.com/walnutpi/walnutpi-2): publisher model tables.
- [CherryPi manufacturer series index](http://www.chinalctech.com/cpzx/CherryPi_series/), [Dongshan/Yuzuki documentation index](https://dongshanpi.com/index.ES/), [Durian publisher repository](https://github.com/industrialtablet/Durian-Pi).
- [RUBIK Pi](https://rubikpi.ai/), [Sakura RK3308B](https://docs.sakurapi.org/en/article/sakurapi-rk3308b/introduce), [Sakura Elara 1](https://docs.sakurapi.org/en/article/sakurapi-elara-1/introduce).
- [Atomic Pi manufacturer](https://www.digital-loggers.com/api.html), [Purple Pi / IDO board page](https://en.wireless-tag.com/product-item-34.html), [Purple OH hands-on comparison](https://www.cnx-software.com/2024/03/20/review-purple-pi-oh-2gb-16gb-purple-pi-oh-pro-4gb-32gb-wireless-tag/).
- [LeMaker publisher](https://github.com/LeMaker), [Lemon Pi historical report](https://www.cnx-software.com/2015/05/20/lemon-pi-board-is-a-35-raspberry-pi-2-alternative-powered-by-actions-semi-s500-soc-crowdfunding/), [Roseapple report with explicit maker correction](https://www.cnx-software.com/2015/10/06/lemon-pi-board-becomes-roseapple-pi-gets-an-upgrade-to-2gb-ram/).
- [ART-Pi publisher SDK](https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi), [AiPi Eyes manufacturer documentation](https://docs.ai-thinker.com/en/eyes/), [BearPi publisher account](https://github.com/BearPi).
- [GameShell](https://www.clockworkpi.com/gameshell), [DevTerm](https://www.clockworkpi.com/devterm), [uConsole](https://www.clockworkpi.com/uconsole), [ClockworkPi/PicoCalc](https://www.clockworkpi.com/).

No retailer price, benchmark figure or unsupported marketing superlative is imported into the register. A catalogue source is evidence about the named product, not an instruction to execute a vendor installer or visit its account/login flows.

## 7. Full named register, grouped for reading

The [CSV](catalogues/pi-hardware-catalogue.csv) is the exact per-row record, with aliases, evidence, scope, availability, notes and source URLs. The grouped view below contains the same 356 entries; parentheses in the evidence column describe research status, not hardware availability.

<!-- NAMED REGISTER -->

### Raspberry Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **Pi 1 Model A**, **Pi 1 Model B**, **Pi 1 Model A+**, **Pi 1 Model B+**, **Pi 2 Model B**, **Pi 3 Model A+**, **Pi 3 Model B**, **Pi 3 Model B+**, **Pi 4 Model B**, **Pi 5**, **Pi Zero**, **Pi Zero W**, **Pi Zero 2 W** | [primary-document](https://github.com/raspberrypi/documentation/blob/dca9d9cedacc285d6376b89a3079dfea04a304d2/documentation/asciidoc/computers/raspberry-pi/revision-codes.adoc) |
| keyboard-computer | **Pi 400**, **Pi 500**, **Pi 500+** | [primary-index](https://www.raspberrypi.com/products/) |
| som | **Compute Module 1**, **Compute Module 3+**, **Compute Module 4**, **Compute Module 4S**, **Compute Module 5**, **Compute Module 3** | [primary-document](https://github.com/raspberrypi/documentation/blob/dca9d9cedacc285d6376b89a3079dfea04a304d2/documentation/asciidoc/computers/compute-module/introduction.adoc) |
| som | **Compute Module Zero** | [primary-index](https://www.raspberrypi.com/products/) |
| carrier | **Compute Module IO Board**, **Compute Module 4 IO Board**, **Compute Module 5 IO Board** | [primary-index](https://www.raspberrypi.com/products/) |
| microcontroller | **Pico**, **Pico H**, **Pico W**, **Pico WH** | [primary-product](https://www.raspberrypi.com/products/raspberry-pi-pico/) |
| microcontroller | **Pico 2**, **Pico 2 W** | [primary-product](https://www.raspberrypi.com/products/raspberry-pi-pico-2/) |

### Banana Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **BPI-M2** | [primary-project](https://github.com/BPI-SINOVOIP/BPI-A31S-Android) |
| sbc | **BPI-M1**, **BPI-M1 Plus**, **BPI-M1 Super**, **BPI-M2 Plus**, **BPI-M2 Zero**, **BPI-M2 Ultra**, **BPI-M2 Berry**, **BPI-M2 Magic**, **BPI-M2 Pro**, **BPI-M2S**, **BPI-M2C**, **BPI-M3**, **BPI-M4**, **BPI-M4 Berry**, **BPI-M4 Zero**, **BPI-M4 Super**, **BPI-M5**, **BPI-M5 Pro**, **BPI-M6**, **BPI-M7**, **BPI-M7S**, **BPI-M8**, **BPI-M64**, **BPI-P2 Zero**, **BPI-P2 Pro**, **BPI-Forge1**, **BPI-F2**, **BPI-F2P**, **BPI-F2S**, **BPI-F3**, **BPI-F4**, **BPI-F5**, **BPI-CanMV-K230D Zero** | [primary-index](https://docs.banana-pi.org/en/home) |
| network-computer | **BPI-R1**, **BPI-R2**, **BPI-R2 Mini**, **BPI-R2 Pro**, **BPI-R3**, **BPI-R3 Mini**, **BPI-R4**, **BPI-R4 Pro**, **BPI-R4 Lite**, **BPI-R4 Mini**, **BPI-R64**, **BPI-RV2 Gateway**, **BPI-W2**, **BPI-W3**, **BPI-RT2**, **BPI-WiFi5 Router**, **BPI-WiFi6 Router**, **BPI-WiFi6 Mini**, **BPI-MNF**, **OpenWrt One** | [primary-index](https://docs.banana-pi.org/en/home) |
| som | **BPI-CM2**, **BPI-CM4**, **BPI-CM5**, **BPI-CM5 Pro**, **BPI-CM6**, **BPI-CM7**, **BPI-CM7s**, **BPI-AIM7**, **BPI-LM7 Core Board**, **BPI-RK3588 Core Board**, **BPI-AI2H**, **BPI-AI2N**, **BPI-SM9**, **BPI-SM10**, **BPI-S64 Core** | [primary-index](https://docs.banana-pi.org/en/home) |
| carrier | **BPI-CM4IO**, **BPI-CM7IO**, **BPI-AI2N-Carrier** | [primary-index](https://docs.banana-pi.org/en/home) |
| development-platform | **K3 Pico-ITX** | [primary-index](https://docs.banana-pi.org/en/home) |
| embedded-controller | **BPI-Secure-Pi**, **BPI-FSM1819D**, **BPI-VP10**, **BPI-JC10** | [primary-index](https://docs.banana-pi.org/en/home) |
| microcontroller | **BPI-Pico-RP2040**, **BPI-PicoW-S3**, **BPI-Leaf-S3**, **BPI-Centi-S3**, **BPI-Bit**, **BPI-Bit-S2**, **BPI-AI** | [primary-index](https://docs.banana-pi.org/en/home) |
| industrial-computer | **BPI-6202**, **BPI-6204**, **BPI-5202**, **BPI-3A5000**, **BPI-2K3000**, **BPI-3A6000** | [primary-index](https://docs.banana-pi.org/en/home) |
| embedded-appliance | **BPI-KVM**, **BPI-OM7** | [primary-index](https://docs.banana-pi.org/en/home) |

### Orange Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **Zero**, **Zero LTS**, **Zero Plus**, **Zero 2**, **Zero 2W**, **Zero 3**, **One**, **One Plus**, **Lite**, **Lite 2**, **PC**, **PC Plus**, **PC 2**, **Plus 2E**, **Prime**, **Win Plus**, **2G-IoT**, **3G-IoT-A**, **3G-IoT-B**, **4G-IoT**, **i96**, **3**, **3 LTS**, **4**, **4 LTS**, **4B**, **4A**, **RK3399**, **5**, **5 Plus**, **5 Ultra**, **RV2** | [primary-index](http://www.orangepi.org/orangepiwiki/index.php?title=Main_Page&mobileaction=toggle_view_mobile) |
| sbc | **Original (A20)** | [primary-kernel-source](https://github.com/torvalds/linux/blob/v6.12/arch/arm/boot/dts/allwinner/sun7i-a20-orangepi.dts) |
| sbc | **Mini** | [primary-kernel-source](https://github.com/torvalds/linux/blob/v6.12/arch/arm/boot/dts/allwinner/sun7i-a20-orangepi-mini.dts) |
| sbc | **2** | [primary-kernel-source](https://github.com/torvalds/linux/blob/v6.12/arch/arm/boot/dts/allwinner/sun8i-h3-orangepi-2.dts) |
| sbc | **Plus**, **Plus 2** | [primary-kernel-source](https://github.com/torvalds/linux/blob/v6.12/arch/arm/boot/dts/allwinner/sun8i-h3-orangepi-plus.dts) |
| sbc | **Win** | [primary-kernel-source](https://github.com/torvalds/linux/blob/v6.12/arch/arm64/boot/dts/allwinner/sun50i-a64-orangepi-win.dts) |
| sbc | **Zero Plus 2 H3** | [primary-kernel-source](https://github.com/torvalds/linux/blob/v6.12/arch/arm/boot/dts/allwinner/sun8i-h3-orangepi-zero-plus2.dts) |
| sbc | **Zero Plus 2 H5** | [primary-kernel-source](https://github.com/torvalds/linux/blob/v6.12/arch/arm64/boot/dts/allwinner/sun50i-h5-orangepi-zero-plus2.dts) |
| network-computer | **R1**, **R1 Plus**, **R1 Plus LTS** | [primary-index](http://www.orangepi.org/orangepiwiki/index.php?title=Main_Page&mobileaction=toggle_view_mobile) |
| keyboard-computer | **800** | [primary-index](http://www.orangepi.org/orangepiwiki/index.php?title=Main_Page&mobileaction=toggle_view_mobile) |
| som | **CM4** | [primary-index](http://www.orangepi.org/orangepiwiki/index.php?title=Main_Page&mobileaction=toggle_view_mobile) |
| index-lead | **3B**, **3 Plus**, **4 Pro**, **4 Ultra**, **5B**, **5 Pro**, **5 Max**, **6**, **6 Plus**, **Zero 3W**, **Zero 4**, **RV**, **O1**, **AIFLY**, **AI Station**, **AIpro (8/12T)**, **AIpro (20T)**, **R2S**, **R6** | [primary-directory](http://www.orangepi.org/html/hardWare/computerAndMicrocontrollers/details/) |
| som | **CM5** | [primary-directory](http://www.orangepi.org/html/hardWare/computerAndMicrocontrollers/details/) |
| carrier | **CM5 Board**, **CM5 Tablet Board** | [primary-directory](http://www.orangepi.org/html/hardWare/computerAndMicrocontrollers/details/) |

### FriendlyELEC NanoPi / ZeroPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **NanoPi**, **NanoPi 2**, **NanoPi 2 Fire**, **NanoPi Fire2A**, **NanoPi Fire3**, **NanoPi S2**, **NanoPi A64**, **NanoPi Duo**, **NanoPi Duo2**, **NanoPi K1 Plus**, **NanoPi K2**, **NanoPi M1**, **NanoPi M1 Plus**, **NanoPi M2**, **NanoPi M2A**, **NanoPi M3**, **NanoPi M4**, **NanoPi M4V2**, **NanoPi M4B**, **NanoPi M5**, **NanoPi M6**, **NanoPi M6V2**, **NanoPi NEO**, **NanoPi NEO2**, **NanoPi NEO2 Black**, **NanoPi NEO3**, **NanoPi NEO3 Plus**, **NanoPi NEO4**, **NanoPi NEO Air**, **NanoPi NEO Plus2**, **NanoPi Zero2**, **ZeroPi**, **NanoPC-T1**, **NanoPC-T2**, **NanoPC-T3**, **NanoPC-T3 Plus**, **NanoPC-T4**, **NanoPC-T6**, **NanoPC-T6 Plus** | [primary-index](https://wiki.friendlyelec.com/wiki/index.php/Main_Page) |
| som | **NanoPi NEO Core**, **NanoPi NEO Core2** | [primary-index](https://wiki.friendlyelec.com/wiki/index.php/Main_Page) |
| network-computer | **NanoPi R1**, **NanoPi R1S-H3**, **NanoPi R1S-H5**, **NanoPi R2S**, **NanoPi R2C**, **NanoPi R2C Plus**, **NanoPi R2S Plus**, **NanoPi R3S**, **NanoPi R4S**, **NanoPi R4SE**, **NanoPi R5S**, **NanoPi R5C**, **NanoPi R6S**, **NanoPi R6C**, **NanoPi R76S**, **NanoPi R28S** | [primary-index](https://wiki.friendlyelec.com/wiki/index.php/Main_Page) |

### Radxa ROCK / ROCK Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **ROCK 3A**, **ROCK 3B**, **ROCK 3C** | [primary-index](https://docs.radxa.com/en/rock3) |
| sbc | **ROCK 4A**, **ROCK 4B**, **ROCK 4A+**, **ROCK 4B+**, **ROCK 4C+**, **ROCK 4 SE**, **ROCK 4D**, **ROCK 4C** | [primary-index](https://docs.radxa.com/en/rock4) |
| sbc | **ROCK 5A**, **ROCK 5B**, **ROCK 5B+**, **ROCK 5C**, **ROCK 5C Lite**, **ROCK 5T**, **ROCK 5T Industrial**, **ROCK 5 ITX** | [primary-index](https://docs.radxa.com/en/rock5) |
| sbc | **ROCK Pi S** | [primary-product](https://docs.radxa.com/en/rockpi/rockpis) |
| sbc | **ROCK Pi S0** | [primary-product](https://docs.radxa.com/en/rockpi/rockpis0) |
| sbc | **ROCK Pi N10** | [primary-product](https://wiki.radxa.com/RockpiN10/hardware/models) |
| network-computer | **ROCK Pi E** | [primary-product](https://docs.radxa.com/en/rockpi/rockpie) |
| sbc | **ROCK Pi X Model A**, **ROCK Pi X Model B** | [primary-product](https://wiki.radxa.com/RockpiX) |

### Sipeed Lichee / Longan

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **LicheePi Zero**, **LicheePi Nano**, **LicheeRV Nano**, **LonganPi 3H** | [primary-index](https://wiki.sipeed.com/en/) |
| som | **LicheeRV** | [primary-index](https://wiki.sipeed.com/en/) |
| som-carrier-kit | **LicheePi 4A** | [primary-product](https://wiki.sipeed.com/hardware/en/lichee/th1520/lpi4a/1_intro.html) |
| sbc | **LicheePi Zero Plus** | [primary-index](https://wiki.sipeed.com/hardware/en/lichee/index.html) |

### MangoPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **MQ Pro** | [primary-product](https://www.aw-ol.com/solutions/24) |
| unresolved-lead | **MQ / Nezha MQ**, **MQ Dual**, **MQ-R**, **MQ Quad**, **R3**, **mCore-H616**, **mCore-R818**, **CyberPad**, **IOBoard** | [indexed-lead](https://forum.mangopi.org/) |

### Cool Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **CP4B** | [primary-product](https://www.cool-pi.com/product/cp4b/) |
| index-lead | **CP1B**, **CP2B**, **CP2B-P**, **CP3B**, **CP3B-P**, **CP3B-HMI10**, **GenBook** | [primary-index](https://www.cool-pi.com/) |
| som | **CM3**, **CM5** | [primary-index](https://www.cool-pi.com/) |
| development-platform | **CM5-EVB**, **CM5-LZ**, **CM5-NOTEBOOK**, **CM5-AI**, **CM3-AI** | [primary-index](https://www.cool-pi.com/) |

### WalnutPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **1B**, **ZeroW** | [primary-project](https://github.com/walnutpi/walnutpi-1) |
| som | **CM1** | [primary-project](https://github.com/walnutpi/walnutpi-1) |
| sbc | **2B** | [primary-project](https://github.com/walnutpi/walnutpi-2) |
| som | **CM2** | [primary-project](https://github.com/walnutpi/walnutpi-2) |

### CherryPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **PC V7**, **V3S**, **H6** | [primary-index](http://www.chinalctech.com/cpzx/CherryPi_series/) |

### Blueberry-PI

| Class | Named entries | Evidence |
| --- | --- | --- |
| diy-sbc | **2-layer design**, **4-layer design** | [primary-project](https://github.com/petit-miner/Blueberry-PI) |

### DongshanPi / YuzukiPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| embedded-linux-board | **DongshanPI-D1s**, **DongshanPI-Nezha**, **DongshanPI-One**, **DongshanPI-Seven**, **DongshanPI-PicoW**, **YuzukiPI-Lizard**, **YuzukiPI-Chameleon** | [primary-index](https://dongshanpi.com/index.ES/) |

### Durian Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **HYY-P1**, **HYY-D1** | [primary-project](https://github.com/industrialtablet/Durian-Pi) |
| unresolved-lead | **HYY-D2** | [conflicting-primary-name](https://github.com/industrialtablet/Durian-Pi) |

### 9Tripod Pico Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **Pico PC RK3588S** | [primary-product](http://www.9tripod.com/showpro.php?id=137) |

### Luckfox Pico Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| embedded-linux-board | **Pi A**, **Pi A W**, **Pi B**, **Pi B W** | [primary-product](https://wiki.luckfox.com/Luckfox-Pico-Pi/) |

### TechNexion PICO-PI

| Class | Named entries | Evidence |
| --- | --- | --- |
| som-carrier-kit | **PICO-PI-IMX6** | [primary-product](https://www.technexion.com/products/system-on-modules/evk/pico-pi-imx6/) |
| som-carrier-kit | **PICO-PI-IMX7** | [primary-product](https://developer.technexion.com/docs/system-on-modules/pico/pico-imx7/development-kits/pico-pi-imx7) |
| som-carrier-kit | **PICO-PI-IMX8M** | [primary-product](https://www.technexion.com/products/system-on-modules/evk/pico-pi-imx8m/) |
| som-carrier-kit | **PICO-PI-IMX8M-MINI** | [primary-product](https://www.technexion.com/products/pico-pi-imx8m-mini) |

### RUBIK Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **RUBIK Pi 3** | [primary-product](https://rubikpi.ai/) |

### Sakura Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| embedded-linux-board | **RK3308B** | [primary-product](https://docs.sakurapi.org/en/article/sakurapi-rk3308b/introduce) |
| microcontroller-fpga | **Elara 1** | [primary-product](https://docs.sakurapi.org/en/article/sakurapi-elara-1/introduce) |

### SpacemiT MUSE Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **MUSE Pi**, **MUSE Pi Pro** | [indexed-primary-article](https://www.spacemit.com/news/%E8%BF%9B%E8%BF%AD%E6%97%B6%E7%A9%BA%E6%8E%A8%E5%87%BA%E5%85%A8%E6%96%B01-8%E5%AF%B8risc-v%E5%8D%95%E6%9D%BF%E8%AE%A1%E7%AE%97%E6%9C%BAmuse-pi-pro/) |

### Atomic Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **Atomic Pi** | [primary-product](https://www.digital-loggers.com/api.html) |

### Purple Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| network-computer | **R1 / IDO-SBC2D06** | [primary-product](https://en.wireless-tag.com/product-item-34.html) |
| sbc | **OH**, **OH Pro** | [secondary-hands-on](https://www.cnx-software.com/2024/03/20/review-purple-pi-oh-2gb-16gb-purple-pi-oh-pro-4gb-32gb-wireless-tag/) |

### LeMaker Banana

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **Banana Pro** | [primary-project](https://github.com/LeMaker) |

### Lemon Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **Lemon Pi** | [secondary-historical](https://www.cnx-software.com/2015/05/20/lemon-pi-board-is-a-35-raspberry-pi-2-alternative-powered-by-actions-semi-s500-soc-crowdfunding/) |

### Roseapple Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| sbc | **Roseapple Pi** | [secondary-historical](https://www.cnx-software.com/2015/10/06/lemon-pi-board-becomes-roseapple-pi-gets-an-upgrade-to-2gb-ram/) |

### ART-Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| microcontroller | **ART-Pi** | [primary-project](https://github.com/RT-Thread-Studio/sdk-bsp-stm32h750-realthread-artpi) |

### AiPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| microcontroller | **AiPi-Eyes-S1**, **AiPi-Eyes-S2** | [primary-product](https://docs.ai-thinker.com/en/eyes/) |

### BearPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| microcontroller | **BearPi-IoT GD32F303** | [primary-index](https://github.com/BearPi) |

### ClockworkPi

| Class | Named entries | Evidence |
| --- | --- | --- |
| handheld-computer | **GameShell** | [primary-product](https://www.clockworkpi.com/gameshell) |
| modular-handheld | **DevTerm** | [primary-product](https://www.clockworkpi.com/devterm) |
| modular-handheld | **uConsole** | [primary-product](https://www.clockworkpi.com/uconsole) |
| microcontroller-handheld | **PicoCalc** | [primary-product](https://www.clockworkpi.com/) |

### Blackberry Pi

| Class | Named entries | Evidence |
| --- | --- | --- |
| diy-handheld | **Zhou Xu Blackberry Pi** | [primary-project](https://zxmake.dev/2023/08/05/blackberry-pi/) |
| diy-handheld | **Taylor Hay BlackberryPi Handheld** | [primary-project](https://hackaday.io/project/195587-blackberrypi-handheld) |
