// SPDX-License-Identifier: Unlicense
// Independent combinational contracts for Yosys SAT; this is not a PDK model.
module primitive_contract (
  input wire [7:0] a,
  input wire oe1_n,
  input wire oe2_n,
  output wire all_ok
);
  wire [7:0] data_out, drive;
  alvc244_logic dut(a, oe1_n, oe2_n, data_out, drive);
  wire [7:0] expected_drive;
  assign expected_drive = (!oe1_n && !oe2_n) ? 8'hff :
                          (!oe1_n &&  oe2_n) ? 8'h0f :
                          ( oe1_n && !oe2_n) ? 8'hf0 : 8'h00;
  assign all_ok = (data_out == a) && (drive == expected_drive);
endmodule

module board_contract (
  input wire [17:0] lane_i,
  output wire all_ok
);
  wire [17:0] data_out, drive;
  blueberry_vga_buffers dut(lane_i, data_out, drive);
  assign all_ok = (data_out == lane_i) && (drive == 18'h3ffff);
endmodule
