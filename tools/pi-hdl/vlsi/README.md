# VLSI boundary: real RTL / generic logic, not a physical chip

VLSI is a design discipline, not a separate programming language. This handoff
provides synthesizable **VHDL and Verilog**, an explicit I/O contract and a real
Yosys logical-synthesis/SAT verification driver. It is not a full PCB-to-ASIC
conversion or proprietary semiconductor-internals reconstruction.

`rtl/alvc244_logic.v` models two active-low enables and eight non-inverting
channels. `generated/blueberry_vga_buffers.v` instantiates three such blocks with
18 used data lanes, grounded OE and grounded unused inputs exactly as traced in
the source. Both expose **data + drive-enable**, NOT technology I/O cells.

Run `verify.py --require-yosys` with an actual Yosys executable. The driver emits
technology-independent netlist/stat JSON under ignored `dist/pi-hdl/verification/`.
SAT contracts cover all defined binary inputs, not analog transients or a model
of the physical chips. Always-enabled channels may optimize to wires; that does
not mean the physical board's buffers/drive characteristics may be removed.

Before a legitimate physical-VLSI flow, select and verify:

- An authorized process/PDK, exact standard-cell Liberty/LEF/GDS identities and
  compatible synthesis/place-and-route/signoff tool versions.
- Actual pad/ESD/voltage domains and output-enable behavior. Do not drive FPGA or
  ASIC pins using an assumed SN74ALVC244 voltage tolerance/current rating.
- Real interface timing/load/slew/area/power requirements; this combinational
  model has **no invented clock, frequency, delay or geometry**.
- Reset/power sequencing, isolation/level shifting, DFT and physical verification
  (DRC/LVS/antenna/ERC), corner/variation/timing and independent engineering/rights.

No `.gds`, `.lef`, foundry netlist, approved cell mapping, FPGA pin constraints,
area/power/timing closure or fabrication release is claimed. Providing invented
PDK names or arbitrary timing constraints would not close those gaps. The
processor, RF/HDMI devices, power converters and analog resistor network remain
outside this digital block.
