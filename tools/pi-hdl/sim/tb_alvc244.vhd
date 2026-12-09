-- SPDX-License-Identifier: Unlicense
-- Self-checking VHDL-1993 testbench: original golden function, not DUT feedback.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity tb_alvc244 is end entity;
architecture test of tb_alvc244 is
  signal a, data_out, drive, ni_data, ni_drive : std_logic_vector(7 downto 0);
  signal oe1_n, oe2_n : std_logic;
  signal lanes_in, lanes_out, lanes_drive : std_logic_vector(17 downto 0);
  function bit_value(n : natural) return std_logic is
  begin
    if n = 0 then return '0'; else return '1'; end if;
  end;
begin
  dut : entity work.alvc244_logic(rtl)
    port map(a => a, oe1_n => oe1_n, oe2_n => oe2_n,
             y_data => data_out, y_drive => drive);
  ni : entity work.ni_alvc244_ip(rtl)
    port map(data_in => a, oe1_n => oe1_n, oe2_n => oe2_n,
             data_out => ni_data, output_drive => ni_drive);
  board : entity work.blueberry_vga_buffers(rtl)
    port map(lane_i => lanes_in, lane_data => lanes_out, lane_drive => lanes_drive);
  stimulus : process
    variable expected_drive : std_logic_vector(7 downto 0);
    variable expected_lanes : std_logic_vector(17 downto 0);
    variable cases : natural := 0;
  begin
    lanes_in <= (others => '0');
    for word in 0 to 255 loop
      for controls in 0 to 3 loop
        a <= std_logic_vector(to_unsigned(word, 8));
        oe1_n <= bit_value(controls mod 2);
        oe2_n <= bit_value(controls / 2);
        for i in 0 to 7 loop
          if (i < 4 and controls mod 2 = 0) or
             (i >= 4 and controls / 2 = 0) then
            expected_drive(i) := '1';
          else
            expected_drive(i) := '0';
          end if;
        end loop;
        wait for 1 ns;
        assert data_out = std_logic_vector(to_unsigned(word, 8))
          report "primitive data mismatch" severity failure;
        assert drive = expected_drive report "primitive OE mismatch" severity failure;
        assert ni_data = std_logic_vector(to_unsigned(word, 8)) and ni_drive = expected_drive
          report "NI wrapper mismatch" severity failure;
        cases := cases + 1;
      end loop;
    end loop;
    for word in 0 to 262143 loop
      expected_lanes := std_logic_vector(to_unsigned(word, 18));
      lanes_in <= expected_lanes;
      wait for 1 ns;
      assert lanes_out = expected_lanes report "board lane mismatch" severity failure;
      assert lanes_drive = "111111111111111111" report "board OE mismatch" severity failure;
    end loop;
    -- Meta-value propagation is NOT an analog transient or metastability model.
    a <= (others => 'X'); oe1_n <= 'X'; oe2_n <= '1';
    wait for 1 ns;
    assert data_out = "XXXXXXXX" and drive(3 downto 0) = "XXXX" and
           drive(7 downto 4) = "0000" report "meta-value propagation mismatch" severity failure;
    report "PASS: 1024 primitive + NI vectors; 262144 board vectors; 1 meta-value case" severity note;
    wait;
  end process;
end architecture;
