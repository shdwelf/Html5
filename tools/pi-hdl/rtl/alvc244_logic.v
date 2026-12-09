// SPDX-License-Identifier: Unlicense
// Original ideal Boolean truth-table model, not proprietary silicon or I/O pads.
// Bit order matches alvc244_logic.vhd. Data and drive-enable are separate.
module alvc244_logic (
  input wire [7:0] a,
  input wire oe1_n,
  input wire oe2_n,
  output wire [7:0] y_data,
  output wire [7:0] y_drive
);
  assign y_data = a;
  assign y_drive = {{4{~oe2_n}}, {4{~oe1_n}}};
endmodule
