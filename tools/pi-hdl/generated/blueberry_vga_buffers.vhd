-- SPDX-License-Identifier: Unlicense
-- GENERATED from the hash-verified Blueberry four-layer explicit nets.
-- Digital U2/U3/U4 boundary ONLY, not analog VGA or the complete board.
-- Both OE controls are tied low in the actual source, not invented ports.
library ieee;
use ieee.std_logic_1164.all;

entity blueberry_vga_buffers is
  port (
    lane_i     : in  std_logic_vector(17 downto 0);
    lane_data  : out std_logic_vector(17 downto 0);
    lane_drive : out std_logic_vector(17 downto 0)
  );
end entity;

architecture rtl of blueberry_vga_buffers is
  signal a_U2, d_U2, en_U2 : std_logic_vector(7 downto 0);
  signal a_U3, d_U3, en_U3 : std_logic_vector(7 downto 0);
  signal a_U4, d_U4, en_U4 : std_logic_vector(7 downto 0);
begin
  a_U2(1 downto 0) <= "00"; -- unused1A1/1A2 are GND in source
  bank_U2 : entity work.alvc244_logic(rtl)
    port map(a => a_U2, oe1_n => '0', oe2_n => '0',
             y_data => d_U2, y_drive => en_U2);
  a_U3(1 downto 0) <= "00"; -- unused1A1/1A2 are GND in source
  bank_U3 : entity work.alvc244_logic(rtl)
    port map(a => a_U3, oe1_n => '0', oe2_n => '0',
             y_data => d_U3, y_drive => en_U3);
  a_U4(1 downto 0) <= "00"; -- unused1A1/1A2 are GND in source
  bank_U4 : entity work.alvc244_logic(rtl)
    port map(a => a_U4, oe1_n => '0', oe2_n => '0',
             y_data => d_U4, y_drive => en_U4);
  -- lane0: U2/1A3 pad6 CSI_D0/LCD_D2 -> N$14
  a_U2(2) <= lane_i(0);
  lane_data(0) <= d_U2(2);
  lane_drive(0) <= en_U2(2);
  -- lane1: U2/1A4 pad8 CSI_D1/LCD_D3 -> N$15
  a_U2(3) <= lane_i(1);
  lane_data(1) <= d_U2(3);
  lane_drive(1) <= en_U2(3);
  -- lane2: U2/2A1 pad11 CSI_D2/LCD_D4 -> N$16
  a_U2(4) <= lane_i(2);
  lane_data(2) <= d_U2(4);
  lane_drive(2) <= en_U2(4);
  -- lane3: U2/2A2 pad13 CSI_D3/LCD_D5 -> N$17
  a_U2(5) <= lane_i(3);
  lane_data(3) <= d_U2(5);
  lane_drive(3) <= en_U2(5);
  -- lane4: U2/2A3 pad15 CSI_D4/LCD_D6 -> N$19
  a_U2(6) <= lane_i(4);
  lane_data(4) <= d_U2(6);
  lane_drive(4) <= en_U2(6);
  -- lane5: U2/2A4 pad17 CSI_D5/LCD_D7 -> N$24
  a_U2(7) <= lane_i(5);
  lane_data(5) <= d_U2(7);
  lane_drive(5) <= en_U2(7);
  -- lane6: U3/1A3 pad6 CSI_D6/LCD_D10 -> N$25
  a_U3(2) <= lane_i(6);
  lane_data(6) <= d_U3(2);
  lane_drive(6) <= en_U3(2);
  -- lane7: U3/1A4 pad8 CSI_D7/LCD_D11 -> N$27
  a_U3(3) <= lane_i(7);
  lane_data(7) <= d_U3(3);
  lane_drive(7) <= en_U3(3);
  -- lane8: U3/2A1 pad11 CSI_D8/LCD_D12 -> N$31
  a_U3(4) <= lane_i(8);
  lane_data(8) <= d_U3(4);
  lane_drive(8) <= en_U3(4);
  -- lane9: U3/2A2 pad13 CSI_D9/LCD_D13 -> N$34
  a_U3(5) <= lane_i(9);
  lane_data(9) <= d_U3(5);
  lane_drive(9) <= en_U3(5);
  -- lane10: U3/2A3 pad15 CSI_D10/LCD_D14 -> N$37
  a_U3(6) <= lane_i(10);
  lane_data(10) <= d_U3(6);
  lane_drive(10) <= en_U3(6);
  -- lane11: U3/2A4 pad17 CSI_D11/LCD_D15 -> N$38
  a_U3(7) <= lane_i(11);
  lane_data(11) <= d_U3(7);
  lane_drive(11) <= en_U3(7);
  -- lane12: U4/1A3 pad6 CSI_D12/LCD_D18 -> N$51
  a_U4(2) <= lane_i(12);
  lane_data(12) <= d_U4(2);
  lane_drive(12) <= en_U4(2);
  -- lane13: U4/1A4 pad8 CSI_D13/LCD_D19 -> N$50
  a_U4(3) <= lane_i(13);
  lane_data(13) <= d_U4(3);
  lane_drive(13) <= en_U4(3);
  -- lane14: U4/2A1 pad11 CSI_D14/LCD_D20 -> N$45
  a_U4(4) <= lane_i(14);
  lane_data(14) <= d_U4(4);
  lane_drive(14) <= en_U4(4);
  -- lane15: U4/2A2 pad13 CSI_D15/LCD_D21 -> N$44
  a_U4(5) <= lane_i(15);
  lane_data(15) <= d_U4(5);
  lane_drive(15) <= en_U4(5);
  -- lane16: U4/2A3 pad15 LCD_D22 -> N$40
  a_U4(6) <= lane_i(16);
  lane_data(16) <= d_U4(6);
  lane_drive(16) <= en_U4(6);
  -- lane17: U4/2A4 pad17 LCD_D23 -> N$39
  a_U4(7) <= lane_i(17);
  lane_data(17) <= d_U4(7);
  lane_drive(17) <= en_U4(7);
end architecture;
