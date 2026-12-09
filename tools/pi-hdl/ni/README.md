# NI LabVIEW FPGA source integration — vendor compile pending

Files in compile order:

1. `rtl/alvc244_logic.vhd`
2. `ni/ni_alvc244_ip.vhd` for a reusable controlled primitive; OR
   `generated/blueberry_vga_buffers.vhd` for the actual always-enabled board block.

Both top entities expose only `std_logic`/`std_logic_vector` ports. The primitive
has `data_in[7:0]`, `oe1_n`, `oe2_n`, `data_out[7:0]`, `output_drive[7:0]`.
The board entity has three18-bit vectors. **Bit0 corresponds to array element1**
in the MATLAB reference; retain the generated CSV lane order. Treat output drive
as a logical control to reviewed external FPGA I/O, not a voltage or internal
fabric tri-state. The reusable primitive's OE ports are not actual board controls:
Blueberry ties both controls low on each of the three devices.

On an authorized NI workstation, after choosing the actual device and supported
LabVIEW FPGA/Xilinx compilation-tool versions:

1. Create/open the real device project and FPGA VI; add an IP Integration Node
   inside a Single-Cycle Timed Loop (SCTL).
2. Add the files above as synthesis files and select the intended top entity,
   architecture `rtl`. Generate NI's support/simulation files in the NI tool.
3. Select **No Clock** for this purely combinational model. Do not invent a clock,
   enable, reset, one-cycle register or handshake. No reset signal is present.
4. Set the vector ports to reviewed Boolean arrays or unsigned integer terminals
   of exactly8/18bits. Preserve bit ordering; no sign extension or truncation.
5. Run NI simulation against `generated/truth-vectors.csv` and the board walking-
   one checks, then perform the actual device compile/timing/I/O validation.
   Keep exact target/software/version reports before claiming compatibility.

No NI `.vi` or `.lvbitx` has been generated. This repository does not fabricate
proprietary binary project files, a selected target, passing timing or a license.
A generic/GHDL compile cannot certify an NI FPGA device or electrical interface.

Manufacturer documentation reviewed for this recipe:

- [NI IP Integration example](https://learn-cf.ni.com/teach/riodevguide/code/fpga_vhdl.html),
  the combinational **No Clock** example and top-level port/SCTL restrictions.
- [NI third-party IP manual](https://www.ni.com/docs/en-US/bundle/labview-fpga-module/page/integrating-third-party-ip-fpga-module.html),
  target/tool compatibility, IPIN/CLIP and external-I/O distinctions.

These are integration references, not evidence that NI tools ran here. No NI
account, device connection, remote compile, downloaded example installer or
external license action was used.
