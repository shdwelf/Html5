-- SPDX-License-Identifier: Unlicense
-- LabVIEW FPGA IP Integration Node source, NOT a .vi or a compiled bitfile.
-- Combinational: select No Clock; no reset or added pipeline latency.
-- All ports are std_logic/std_logic_vector. External pads belong to target I/O.
-- This reusable primitive exposes OE controls; the actual Blueberry board ties
-- both OE pins low on U2/U3/U4. See generated/blueberry_vga_buffers.vhd.
library ieee;
use ieee.std_logic_1164.all;

entity ni_alvc244_ip is
  port (
    data_in      : in  std_logic_vector(7 downto 0);
    oe1_n        : in  std_logic;
    oe2_n        : in  std_logic;
    data_out     : out std_logic_vector(7 downto 0);
    output_drive : out std_logic_vector(7 downto 0)
  );
end entity;

architecture rtl of ni_alvc244_ip is
begin
  primitive : entity work.alvc244_logic(rtl)
    port map (a => data_in, oe1_n => oe1_n, oe2_n => oe2_n,
              y_data => data_out, y_drive => output_drive);
end architecture;
