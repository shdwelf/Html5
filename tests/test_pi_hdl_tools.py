"""ACTUAL optional HDL tool regressions, including real fault-injection controls.

No tool output is mocked. An absent tool is a visible class skip unless
PI_HDL_REQUIRE_TOOLS=1, in which case it fails. A GHDL run is never inferred
from a Yosys result, and neither certifies NI/MATLAB/device/physical design.
"""
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools/pi-hdl'))
from pi_hdl import verify as verification


def actual_tool(name, variable):
    explicit = os.environ.get(variable)
    found = verification.locate(name, explicit)
    if not found:
        message = f'{name} unavailable: real-tool controls NOT run; set {variable} to an actual executable'
        if os.environ.get('PI_HDL_REQUIRE_TOOLS') == '1':
            raise AssertionError(message)
        raise unittest.SkipTest(message)
    return found


class ActualYosysTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.executable = actual_tool('yosys', 'PI_HDL_YOSYS')

    def setUp(self):
        cache = ROOT / '.cache/pi-hdl-tests'
        cache.mkdir(parents=True, exist_ok=True)
        self.temp = tempfile.TemporaryDirectory(dir=cache)
        self.addCleanup(self.temp.cleanup)
        self.work = Path(self.temp.name)
        self.project = self.work / 'source'
        for name in verification.VERILOG:
            target = self.project / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(verification.PROJECT / name, target)
        self.out = self.work / 'logs'
        self.out.mkdir()

    def rejects_mutation(self, path, old, new):
        target = self.project / path
        text = target.read_text()
        self.assertEqual(text.count(old), 1, 'fault injection must affect exactly the intended source statement')
        target.write_text(text.replace(old, new))
        with self.assertRaisesRegex(ValueError, 'proof did fail|proof failed'):
            verification.yosys_checks(self.executable, self.out, project=self.project)

    def test_real_sat_and_generic_synthesis_have_expected_wire_not_cell_boundary(self):
        result = verification.yosys_checks(self.executable, self.out, project=self.project)
        self.assertIn('Yosys', result['version'])
        self.assertEqual(len(result['checks']), 4)
        self.assertTrue(all(r['passed'] for r in result['checks']))
        netlist = json.loads((self.out / 'blueberry_vga_buffers-generic-netlist.json').read_text())
        top = netlist['modules']['blueberry_vga_buffers']
        self.assertEqual(top['ports']['lane_i']['bits'], top['ports']['lane_data']['bits'])
        self.assertEqual(top['ports']['lane_drive']['bits'], ['1'] * 18)
        cells = top.get('cells', {})
        self.assertTrue(all(c['type'] == '$scopeinfo' and not c.get('connections')
                            and not c.get('port_directions') for c in cells.values()),
                        'flattened board may contain debug scope metadata, never functional cells')
        board = next(r for r in result['checks'] if r['top'] == 'blueberry_vga_buffers')
        self.assertEqual(board['generic_cells'], 0)
        self.assertEqual(board['raw_netlist_cells'], len(cells))
        self.assertEqual(board['scope_metadata_cells'], len(cells))
        primitive = next(r for r in result['checks'] if r['top'] == 'alvc244_logic')
        self.assertEqual(primitive['generic_cells_by_type'], {'$_NOT_': 2})

    def test_actual_sat_rejects_inverted_primitive_data(self):
        self.rejects_mutation('rtl/alvc244_logic.v', 'assign y_data = a;', 'assign y_data = ~a;')

    def test_actual_sat_rejects_swapped_active_low_groups(self):
        self.rejects_mutation('rtl/alvc244_logic.v',
                              'assign y_drive = {{4{~oe2_n}}, {4{~oe1_n}}};',
                              'assign y_drive = {{4{~oe1_n}}, {4{~oe2_n}}};')

    def test_actual_sat_rejects_wrong_board_lane(self):
        self.rejects_mutation('generated/blueberry_vga_buffers.v',
                              'assign a_U2[2] = lane_i[0];', 'assign a_U2[2] = lane_i[1];')


class ActualGhdlTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.executable = actual_tool('ghdl', 'PI_HDL_GHDL')

    def setUp(self):
        cache = ROOT / '.cache/pi-hdl-tests'
        cache.mkdir(parents=True, exist_ok=True)
        self.temp = tempfile.TemporaryDirectory(dir=cache)
        self.addCleanup(self.temp.cleanup)
        self.work = Path(self.temp.name)
        self.project = self.work / 'source'
        for name in verification.VHDL:
            target = self.project / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(verification.PROJECT / name, target)
        self.out = self.work / 'logs'
        self.out.mkdir()

    def test_actual_vhdl93_simulation_exhausts_all_binary_primitive_and_board_inputs(self):
        result = verification.ghdl_checks(self.executable, self.out, project=self.project)
        self.assertTrue(result['passed'])
        self.assertEqual((result['primitive_and_NI_vectors'], result['board_vectors'], result['meta_value_cases']),
                         (1024, 262144, 1))

    def test_actual_ghdl_rejects_swapped_ni_enable_mapping(self):
        target = self.project / 'ni/ni_alvc244_ip.vhd'
        text = target.read_text()
        old = 'oe1_n => oe1_n, oe2_n => oe2_n'
        self.assertEqual(text.count(old), 1)
        target.write_text(text.replace(old, 'oe1_n => oe2_n, oe2_n => oe1_n'))
        with self.assertRaisesRegex(ValueError, 'NI wrapper mismatch'):
            verification.ghdl_checks(self.executable, self.out, project=self.project)

    def test_actual_ghdl_rejects_wrong_vhdl_board_lane(self):
        target = self.project / 'generated/blueberry_vga_buffers.vhd'
        text = target.read_text()
        old = 'a_U2(2) <= lane_i(0);'
        self.assertEqual(text.count(old), 1)
        target.write_text(text.replace(old, 'a_U2(2) <= lane_i(1);'))
        with self.assertRaisesRegex(ValueError, 'board lane mismatch'):
            verification.ghdl_checks(self.executable, self.out, project=self.project)


if __name__ == '__main__':
    unittest.main()
