// SPDX-License-Identifier: Unlicense
// GENERATED: digital buffer boundary; not analog VGA or IC internals.
module blueberry_vga_buffers (
  input wire [17:0] lane_i,
  output wire [17:0] lane_data,
  output wire [17:0] lane_drive
);
  wire [7:0] a_U2, d_U2, en_U2;
  assign a_U2[1:0] = 2'b00;
  alvc244_logic bank_U2(a_U2, 1'b0, 1'b0, d_U2, en_U2);
  wire [7:0] a_U3, d_U3, en_U3;
  assign a_U3[1:0] = 2'b00;
  alvc244_logic bank_U3(a_U3, 1'b0, 1'b0, d_U3, en_U3);
  wire [7:0] a_U4, d_U4, en_U4;
  assign a_U4[1:0] = 2'b00;
  alvc244_logic bank_U4(a_U4, 1'b0, 1'b0, d_U4, en_U4);
  // lane0: CSI_D0/LCD_D2 -> U2 -> N$14
  assign a_U2[2] = lane_i[0];
  assign lane_data[0] = d_U2[2];
  assign lane_drive[0] = en_U2[2];
  // lane1: CSI_D1/LCD_D3 -> U2 -> N$15
  assign a_U2[3] = lane_i[1];
  assign lane_data[1] = d_U2[3];
  assign lane_drive[1] = en_U2[3];
  // lane2: CSI_D2/LCD_D4 -> U2 -> N$16
  assign a_U2[4] = lane_i[2];
  assign lane_data[2] = d_U2[4];
  assign lane_drive[2] = en_U2[4];
  // lane3: CSI_D3/LCD_D5 -> U2 -> N$17
  assign a_U2[5] = lane_i[3];
  assign lane_data[3] = d_U2[5];
  assign lane_drive[3] = en_U2[5];
  // lane4: CSI_D4/LCD_D6 -> U2 -> N$19
  assign a_U2[6] = lane_i[4];
  assign lane_data[4] = d_U2[6];
  assign lane_drive[4] = en_U2[6];
  // lane5: CSI_D5/LCD_D7 -> U2 -> N$24
  assign a_U2[7] = lane_i[5];
  assign lane_data[5] = d_U2[7];
  assign lane_drive[5] = en_U2[7];
  // lane6: CSI_D6/LCD_D10 -> U3 -> N$25
  assign a_U3[2] = lane_i[6];
  assign lane_data[6] = d_U3[2];
  assign lane_drive[6] = en_U3[2];
  // lane7: CSI_D7/LCD_D11 -> U3 -> N$27
  assign a_U3[3] = lane_i[7];
  assign lane_data[7] = d_U3[3];
  assign lane_drive[7] = en_U3[3];
  // lane8: CSI_D8/LCD_D12 -> U3 -> N$31
  assign a_U3[4] = lane_i[8];
  assign lane_data[8] = d_U3[4];
  assign lane_drive[8] = en_U3[4];
  // lane9: CSI_D9/LCD_D13 -> U3 -> N$34
  assign a_U3[5] = lane_i[9];
  assign lane_data[9] = d_U3[5];
  assign lane_drive[9] = en_U3[5];
  // lane10: CSI_D10/LCD_D14 -> U3 -> N$37
  assign a_U3[6] = lane_i[10];
  assign lane_data[10] = d_U3[6];
  assign lane_drive[10] = en_U3[6];
  // lane11: CSI_D11/LCD_D15 -> U3 -> N$38
  assign a_U3[7] = lane_i[11];
  assign lane_data[11] = d_U3[7];
  assign lane_drive[11] = en_U3[7];
  // lane12: CSI_D12/LCD_D18 -> U4 -> N$51
  assign a_U4[2] = lane_i[12];
  assign lane_data[12] = d_U4[2];
  assign lane_drive[12] = en_U4[2];
  // lane13: CSI_D13/LCD_D19 -> U4 -> N$50
  assign a_U4[3] = lane_i[13];
  assign lane_data[13] = d_U4[3];
  assign lane_drive[13] = en_U4[3];
  // lane14: CSI_D14/LCD_D20 -> U4 -> N$45
  assign a_U4[4] = lane_i[14];
  assign lane_data[14] = d_U4[4];
  assign lane_drive[14] = en_U4[4];
  // lane15: CSI_D15/LCD_D21 -> U4 -> N$44
  assign a_U4[5] = lane_i[15];
  assign lane_data[15] = d_U4[5];
  assign lane_drive[15] = en_U4[5];
  // lane16: LCD_D22 -> U4 -> N$40
  assign a_U4[6] = lane_i[16];
  assign lane_data[16] = d_U4[6];
  assign lane_drive[16] = en_U4[6];
  // lane17: LCD_D23 -> U4 -> N$39
  assign a_U4[7] = lane_i[17];
  assign lane_data[17] = d_U4[7];
  assign lane_drive[17] = en_U4[7];
endmodule
