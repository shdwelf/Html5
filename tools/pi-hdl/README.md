# Schematics → bounded HDL / VLSI handoff

**Implemented scope: Blueberry-PI four-layer U2/U3/U4 digital video buffers.**
This is original, ideal Boolean RTL and traceable board wiring—not 356 complete
chip designs, a Raspberry Pi motherboard conversion, TI transistor-level IP,
an ADV7611 implementation, an FPGA bitstream or a fabrication-ready ASIC.

## 1. Where the actual schematics are

Download [the native EAGLE/BOM ZIP](../../docs/catalogues/pi-research/blueberry-native-eagle-and-boms.zip).
It retains both original schematic/board pairs, BOMs, README files and notices:

| Catalogue entry | Schematic member inside that ZIP | Board member |
|---|---|---|
| PI0314, Blueberry two-layer | `upstream/Hardware/2-Layer-Version/Blueberry Pi.sch` | same directory, `Blueberry Pi.brd` |
| PI0315, Blueberry four-layer | `upstream/Hardware/4-Layer-Version/Blueberry Pi.sch` | same directory, `Blueberry Pi.brd` |

Source: `petit-miner/Blueberry-PI` commit
`8e5f529aa944d0ec7fb9a602106b28ec3f422d60`, root tree
`c579b2eb7e0b0ae51e4dd3e1605b7fd01dabdf36`. The four-layer schematic SHA256 is
`03d5e3eb21dbc863cbbc30606fd25f1764b4c333d026cb364942133f34e2d0c1`.
The other **354 catalogue entries still do not have delivered native EAGLE
pairs**. Reduced PDFs, pinouts, mechanical files and module footprints are not
full native designs. [All 356 source dispositions](../../docs/catalogues/pi-research/design-source-matrix.csv)
remain visible. The four-layer author's board is explicitly **UNTESTED**.

No original CAD, BOM, library or upstream bytes are changed by this project.
No EAGLE application, ERC or DRC has run. Source verification and the new pin
comparisons are not substitutes for those gates.

## 2. VLSI / synthesizable logic and VHDL — first

- [`rtl/alvc244_logic.vhd`](rtl/alvc244_logic.vhd) and
  [`rtl/alvc244_logic.v`](rtl/alvc244_logic.v): original two-enable, eight-channel
  buffer truth-table model. **Bit0..3 = 1A1..1A4; bit4..7 = 2A1..2A4**.
- [`generated/blueberry_vga_buffers.vhd`](generated/blueberry_vga_buffers.vhd) and
  [Verilog](generated/blueberry_vga_buffers.v): three instantiated buffers,
  **18 selected lanes**, grounded unused inputs and grounded OE controls, as in
  the verified native schematic **and board**. This is not an invented interface
  with software-controlled OE or added pipeline stages.
- [`generated/video-lane-map.csv`](generated/video-lane-map.csv): every logical
  lane maps to its original net, reference, gate, pad and schematic sheet.
- [`generated/manufacturer-pin-checks.csv`](generated/manufacturer-pin-checks.csv):
  **125 comparisons**: 60 TI buffer assignments and 65 ADV7611 assignments,
  including the explicitly documented exposed-pad alias. Manufacturer tables
  were manually transcribed from the listed reviewed PDF chunks; matching them
  does not model the HDMI receiver or prove its function/footprint.
- [`generated/bom-placement-gaps.csv`](generated/bom-placement-gaps.csv): all
  **375 CAD placements across both original boards**; raw BOM values, explicit
  MPN fields and unresolved procurement/specification/assembly gates are retained.
  A raw value-text difference can be notation/precision/assembly context, **not
  automatically an electrical error or permission to repair it**.
- [`generated/source-map.json`](generated/source-map.json): pinned source bytes,
  exact digital boundary and concrete outstanding engineering findings.

`y_data` and `y_drive` are separate signals. A low drive bit means **external
high impedance is required**; the value in `y_data` is then not a driven voltage.
This avoids internal FPGA tri-state assumptions. No 5V tolerance, drive strength,
power-up behavior, delay, analog resistor DAC, synchronizer or metastability
behavior is synthesized. Never connect the logical model to a board without
independent electrical/I/O review.

See [the VLSI boundary](vlsi/README.md). Generic synthesis may optimize the
always-enabled board boundary into wires. Yosys `$scopeinfo` hierarchy/debug
entries are retained and counted separately, **not counted as logic gates**.
That is correct for this ideal logic model, **not replacement physical buffers
or a routed ASIC**. Technology cells,
pads, process/library, timing/area/power constraints, DFT, physical verification
and independent signoff remain unselected/unperformed.

## 3. National Instruments — second

[`ni/ni_alvc244_ip.vhd`](ni/ni_alvc244_ip.vhd) is actual VHDL for the
LabVIEW FPGA **IP Integration Node**, with only `std_logic`/`std_logic_vector`
ports. It is combinational; choose **No Clock**, no reset and no added latency.
The board entity can also be imported with its core dependency. Read the
[NI import instructions and target gate](ni/README.md).

There is no fabricated binary `.vi`, device project, NI compile result or bitfile.
No NI connector is offered in this environment; that is separate from preparing
source files. Exact NI hardware, LabVIEW FPGA/Xilinx versions, target I/O and a
legitimate local tool installation are still required for a vendor compile.

## 4. MATLAB / HDL Coder — third

[`matlab/alvc244_ref.m`](matlab/alvc244_ref.m), the generated board `.m` function,
[MATLAB testbench](matlab/tb_alvc244.m) and
[optional HDL Coder invocation](matlab/generate_hdl.m) are delivered as source.
**Array element1 = RTL bit0**, explicitly tested by the supplied vectors.

See [MATLAB usage](matlab/README.md). There is no claim that MATLAB, Octave,
Simulink or HDL Coder ran here; neither MATLAB nor a MATLAB connector is available
in this session. No licensed software, license files or device credentials are
bundled or requested. HDL Coder generation and NI import are distinct gates.

## Rebuild and real-tool verification

From the repository root, with its retained native ZIP present:

```sh
python3 tools/pi-hdl/build.py
python3 tools/pi-hdl/build.py --check
python3 -W error::ResourceWarning tests/test_pi_hdl.py -v
python3 tools/pi-hdl/build.py --check --package dist/pi-hdl/blueberry-hdl.zip
```

The generated package is separate from and never overwrites the original native
EAGLE package. `.cache/` and `dist/` are ignored, not published into app corpora.
A source checkout/native ZIP is required to rerun the generator; the delivered
HDL/MATLAB files themselves can be imported independently.

For the actual optional WASM synthesis tool (Linux x86_64; pinned transitive
hashes; isolated from application dependencies):

```sh
python3 -m pip install --require-hashes --only-binary=:all: \
  --target .cache/pi-hdl-tools/python -r tools/pi-hdl/requirements-tools.txt
PYTHONPATH=.cache/pi-hdl-tools/python \
  python3 tools/pi-hdl/verify.py \
  --yosys .cache/pi-hdl-tools/python/bin/yowasp-yosys --require-yosys
# On a host with a legitimate installed GHDL as well, require the VHDL run:
PYTHONPATH=.cache/pi-hdl-tools/python \
  python3 tools/pi-hdl/verify.py \
  --yosys .cache/pi-hdl-tools/python/bin/yowasp-yosys \
  --ghdl /path/to/installed/ghdl --require-yosys --require-ghdl
```

The second command's GHDL path is an operator-selected real executable, not a
bundled tool. GHDL must actually compile, elaborate and complete the self-checking
VHDL-1993 simulation: 1,024 primitive/NI cases, all 262,144 Boolean board inputs
and one meta-value case. Yosys separately runs two universal Boolean SAT
contracts and two generic logical syntheses on the **Verilog** implementation.
A Verilog SAT result is **not a VHDL simulation receipt**. Missing required tools
cause nonzero exit, never a fabricated pass. `dist/pi-hdl/verification/` contains
actual run receipts/logs/netlists only when that verifier has run.

## Concrete engineering gaps found, not silently repaired

1. U2/U3/U4 OE pins are grounded. TI's power-up/down high-impedance recommendation
   therefore needs review for this board's actual startup/contention conditions.
2. ADV7611 RESET pad56 is explicitly on `ADV7611_3V3`. ADI requires a minimum
   **5ms active-low reset** and reset held low during rail power-up. A compliant
   held-low reset is not demonstrated by this net; review the actual circuit,
   ramp behavior and UG180 before fabrication. This block is excluded from HDL.
3. Complete BOM specifications, footprints, power/analog/layout validation,
   embedded-library rights and physical tests remain incomplete. Narrow TI
   carrier and BSS138TA order-code identity findings do not close these gates.

Sources, selected chunks, aliases and review basis are retained in
[`pi-design-evidence.json`](../../docs/catalogues/pi-design-evidence.json).
A recorded review label is not an independently timestamped retrieval or stock
receipt. No orders, target programming, seller messages or uploads occur.
