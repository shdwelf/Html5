-- SPDX-License-Identifier: Unlicense
-- Original ideal Boolean model of the TI SN74ALVC244 truth table.
-- Not TI transistor-level IP, a voltage translator, a delay model, or an I/O pad.
-- Bit order: 0..3 = 1A1..1A4 / 1Y1..1Y4; 4..7 = 2A1..2A4 / 2Y1..2Y4.
-- y_data has no electrical meaning when the corresponding y_drive bit is '0'.
library ieee;
use ieee.std_logic_1164.all;

entity alvc244_logic is
  port (
    a       : in  std_logic_vector(7 downto 0);
    oe1_n   : in  std_logic;
    oe2_n   : in  std_logic;
    y_data  : out std_logic_vector(7 downto 0);
    y_drive : out std_logic_vector(7 downto 0)
  );
end entity;

architecture rtl of alvc244_logic is
begin
  y_data <= a;
  y_drive(3 downto 0) <= (others => not oe1_n);
  y_drive(7 downto 4) <= (others => not oe2_n);
end architecture;
