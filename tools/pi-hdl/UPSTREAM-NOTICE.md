# Source and rights boundaries

The new RTL, MATLAB reference functions, generator, tests and glue are original
work under the repository's Unlicense. That license applies only to original
work, NOT to manufacturer documents, third-party CAD libraries, silicon IP,
patents, NI/MATLAB/Xilinx software, FPGA devices, PDKs or standard cells.

The referenced Blueberry native sources remain unchanged in the separate
`docs/catalogues/pi-research/blueberry-native-eagle-and-boms.zip`, pinned to
`petit-miner/Blueberry-PI@8e5f529aa944d0ec7fb9a602106b28ec3f422d60`.
Keep that package's root BSD-3-Clause LICENSE, author README files and embedded
library notices, including SparkFun/GeekAmmo CC BY-SA descriptions. Root BSD
is not a blanket relicense. Embedded library-notice text is retained inertly
with the HDL-source bundle too; no upstream ULP, script or firmware is executed.
The four-layer author explicitly calls the board UNTESTED.

The TI truth table and manufacturer pin assignments are used to describe the
external digital behavior and check names/pads, not to copy or claim TI's
transistor-level implementation. No implementation of the V3S SoC, ADV7611,
RTL8723BS or complete PCB has been reconstructed. Manufacturer purchase,
licensing, export and implementation-rights decisions remain separate.
