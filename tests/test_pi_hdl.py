"""Offline source/generator/policy controls, NOT execution of VHDL or MATLAB.

Uses original synthetic adversarial fixtures plus the retained public native CAD.
Real HDL tool controls are separate in test_pi_hdl_tools.py / verify.py.
"""
import copy
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch
import warnings
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools/pi-hdl'))
from pi_hdl import build as hdl_build
from pi_hdl import evidence as evidence
from pi_hdl import verify as verification


def synthetic_native(root, change=None, extra=()):
    """Tiny authored EAGLE-shaped XML only; no real board or imported logic."""
    files = {}
    for layer in ('2', '4'):
        for ext, tag in (('sch', 'schematic'), ('brd', 'board')):
            name = f'Hardware/{layer}-Layer-Version/Blueberry Pi.{ext}'
            files[name] = f'<eagle><drawing><{tag}/></drawing></eagle>'.encode()
    entries = []
    for name, data in files.items():
        entries.append(dict(path=name, bytes=len(data), sha256=hashlib.sha256(data).hexdigest(),
                            git_blob_sha1=hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()))
    lock = dict(repository='authored/fixture', commit='a' * 40, tree_sha='b' * 40,
                tree_truncated=False, files=entries)
    if change:
        change(lock, files)
    target = root / evidence.LOCK_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(lock))
    target = root / evidence.NATIVE_PACKAGE
    target.parent.mkdir(parents=True, exist_ok=True)
    with warnings.catch_warnings():
        warnings.simplefilter('ignore', UserWarning)  # intentional duplicate ZIP fixture
        with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
            for name, data in list(('upstream/' + n, b) for n, b in files.items()) + list(extra):
                archive.writestr(name, data)
    return target


def clone_inputs(root):
    for name in (evidence.LOCK_PATH, evidence.NATIVE_PACKAGE, evidence.DESIGN_PATH, evidence.CATALOGUE_PATH):
        target = root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, target)
    shutil.copytree(ROOT / 'tools/pi-hdl', root / 'tools/pi-hdl',
                    ignore=shutil.ignore_patterns('__pycache__'))
    shutil.copyfile(ROOT / 'LICENSE', root / 'LICENSE')
    for name in hdl_build.CONTROL_INPUTS:
        target = root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, target)


class NativeBoundsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_authored_native_fixture_parses_without_execution_or_extraction(self):
        synthetic_native(self.root)
        lock, originals, docs = evidence.load_native(self.root)
        self.assertEqual(len(originals), 4)
        self.assertEqual(set(docs), {'2', '4'})
        self.assertEqual(lock['repository'], 'authored/fixture')
        self.assertFalse((self.root / 'upstream').exists())

    def test_native_changed_bytes_rejected_before_xml(self):
        def mutate(lock, files):
            name = next(iter(files))
            files[name] = files[name].replace(b'eagle', b'other')
        synthetic_native(self.root, mutate)
        with self.assertRaisesRegex(ValueError, 'SHA256 mismatch'):
            evidence.load_native(self.root)

    def test_native_git_blob_identity_independently_checked(self):
        synthetic_native(self.root, lambda lock, _: lock['files'][0].update(git_blob_sha1='0' * 40))
        with self.assertRaisesRegex(ValueError, 'Git blob SHA1 mismatch'):
            evidence.load_native(self.root)

    def test_native_length_mismatch_rejected(self):
        synthetic_native(self.root, lambda lock, _: lock['files'][0].update(bytes=1))
        with self.assertRaisesRegex(ValueError, 'size mismatch'):
            evidence.load_native(self.root)

    def test_duplicate_zip_member_rejected(self):
        synthetic_native(self.root, extra=(('upstream/Hardware/2-Layer-Version/Blueberry Pi.sch', b'other'),))
        with self.assertRaisesRegex(ValueError, 'duplicate/encryption/expansion'):
            evidence.load_native(self.root)

    def test_unsafe_zip_names_rejected_even_if_not_selected(self):
        for name in ('../escape', '/absolute', 'upstream\\escape'):
            with self.subTest(name=name):
                synthetic_native(self.root, extra=((name, b'inert'),))
                with self.assertRaisesRegex(ValueError, 'unsafe native member'):
                    evidence.load_native(self.root)

    def test_zip_entry_bound_rejected(self):
        synthetic_native(self.root, extra=tuple((f'inert/{i}', b'') for i in range(253)))
        with self.assertRaisesRegex(ValueError, 'duplicate/encryption/expansion'):
            evidence.load_native(self.root)

    def test_compressed_bound_rejected_without_large_fixture(self):
        synthetic_native(self.root)
        with patch.object(evidence, 'MAX_PACKAGE', 16):
            with self.assertRaisesRegex(ValueError, 'compressed bound'):
                evidence.load_native(self.root)

    def test_duplicate_source_lock_and_truncated_tree_rejected(self):
        for change, message in ((lambda lock, _: lock['files'].append(lock['files'][0]), 'duplicate'),
                                (lambda lock, _: lock.update(tree_truncated=True), 'complete')):
            synthetic_native(self.root, change)
            with self.assertRaisesRegex(ValueError, message):
                evidence.load_native(self.root)

    def test_entity_xml_is_never_followed(self):
        malicious = b'<!DOCTYPE eagle [<!ENTITY x SYSTEM "file:///not-accessed">]><eagle>&x;</eagle>'
        with self.assertRaisesRegex(ValueError, 'entity declarations/internal DTDs'):
            evidence.xml_bytes(malicious)


class ReviewedNativeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lock, cls.originals, cls.docs = evidence.load_native()
        cls.design = json.loads((ROOT / evidence.DESIGN_PATH).read_text())
        cls.summary = evidence.source_evidence()

    def test_unchanged_original_source_commit_tree_and_all_eleven_files(self):
        self.assertEqual(len(self.originals), 11)
        self.assertEqual(self.lock['commit'], '8e5f529aa944d0ec7fb9a602106b28ec3f422d60')
        self.assertEqual(self.lock['tree_sha'], 'c579b2eb7e0b0ae51e4dd3e1605b7fd01dabdf36')
        self.assertEqual(self.summary['schematic_sha256'], '03d5e3eb21dbc863cbbc30606fd25f1764b4c333d026cb364942133f34e2d0c1')
        self.assertEqual(self.summary['board_sha256'], '4b35b62a4eedb61520f5cb0cfeeea530944c18a762c4cb54e88cdae1461df8b3')

    def test_125_assignments_match_with_unconnected_pins_explicitly_distinct(self):
        s = self.summary
        self.assertEqual((s['pin_assignment_comparisons'], s['pin_assignment_mismatches']), (125, 0))
        self.assertEqual((s['pins_with_explicit_nets'], s['pins_without_explicit_nets']), (107, 18))
        self.assertEqual({ref: sum(r['reference'] == ref for r in s['pin_checks'])
                          for ref in ('U2', 'U3', 'U4', 'U$5')}, {'U2': 20, 'U3': 20, 'U4': 20, 'U$5': 65})
        empty = [r for r in s['pin_checks'] if not r['schematic_sheet_net_pairs']]
        self.assertTrue(all(r['explicit_connection_status'] == 'no-explicit-net-in-either-file' for r in empty))
        self.assertTrue(all(r['board_net_names'] == [] for r in empty))

    def test_exact_source_lane_pin_pad_and_output_order_independent_control(self):
        lanes = self.summary['lanes']
        expected_outputs = ['N$14', 'N$15', 'N$16', 'N$17', 'N$19', 'N$24',
                            'N$25', 'N$27', 'N$31', 'N$34', 'N$37', 'N$38',
                            'N$51', 'N$50', 'N$45', 'N$44', 'N$40', 'N$39']
        self.assertEqual([r['output_net'] for r in lanes], expected_outputs)
        for bank, reference in enumerate(('U2', 'U3', 'U4')):
            rows = lanes[bank * 6:bank * 6 + 6]
            self.assertEqual([r['input_pad'] for r in rows], ['6', '8', '11', '13', '15', '17'])
            self.assertEqual([r['output_pad'] for r in rows], ['14', '12', '9', '7', '5', '3'])
            self.assertEqual([r['primitive_bit'] for r in rows], list(range(2, 8)))
            self.assertTrue(all(r['reference'] == reference and r['schematic_sheet'] == 6 for r in rows))
        self.assertEqual([r['lane'] for r in lanes], list(range(18)))
        self.assertEqual([r['matlab_index'] for r in lanes], list(range(1, 19)))

    def test_grounded_enables_and_unused_inputs_not_fabricated_controls(self):
        schematic, board = self.docs['4']
        for ref in ('U2', 'U3', 'U4'):
            for pin in ('1~OE', '2~OE', '1A1', '1A2'):
                self.assertEqual(evidence.checked_pin(schematic, board, ref, pin)['net'], 'GND')
        text = hdl_build.board_vhdl(self.summary['lanes']).decode()
        self.assertEqual(text.count("oe1_n => '0', oe2_n => '0'"), 3)
        self.assertNotIn('oe1_n   : in', text)

    def test_function_swapped_on_same_grounded_net_is_detected(self):
        schematic = copy.deepcopy(self.docs['4'][0])
        connects = evidence.part_device(schematic, 'U2').findall('connects/connect')
        for c in connects:
            if c.get('pin') == '1~OE': c.set('pad', '19')
            if c.get('pin') == '2~OE': c.set('pad', '1')
        rows = evidence.pin_review(schematic, self.docs['4'][1], self.design)
        self.assertTrue(any(r['status'] != 'matched-assignment-and-CAD-connectivity' for r in rows))

    def test_missing_or_duplicate_cad_pad_is_a_finding_not_dropped(self):
        schematic = copy.deepcopy(self.docs['4'][0])
        next(c for c in evidence.part_device(schematic, 'U2').findall('connects/connect')
             if c.get('pin') == '1A3').set('pad', '8')
        rows = evidence.pin_review(schematic, self.docs['4'][1], self.design)
        self.assertTrue(any(r['status'] == 'missing-or-multiple-CAD-pad' and r['manufacturer_pad'] == '6' for r in rows))
        self.assertTrue(any(r['status'] == 'missing-or-multiple-CAD-pad' and r['manufacturer_pad'] == '8' for r in rows))

    def test_explicit_exposed_pad_alias_is_required_not_digit_stripping(self):
        design = copy.deepcopy(self.design)
        design['pin_assignment_reviews'][1]['cad_pad_aliases'] = {}
        rows = evidence.pin_review(*self.docs['4'], design)
        bad = [r for r in rows if r['status'] != 'matched-assignment-and-CAD-connectivity']
        self.assertTrue(any(r['manufacturer_pad'] == '0' for r in bad))
        self.assertTrue(any(r['manufacturer_pad'] == 'P$1' for r in bad))

    def test_manual_table_drift_duplicate_reference_or_wrong_design_rejected(self):
        for mutate, message in ((lambda r: r['pin_functions_by_pad'].update({'1': 'invented'}), 'transcription'),
                                (lambda r: r['references'].append('U2'), 'duplicate'),
                                (lambda r: r.update(design_model='2-layer design'), 'different native')):
            design = copy.deepcopy(self.design)
            mutate(design['pin_assignment_reviews'][0])
            with self.assertRaisesRegex(ValueError, message):
                evidence.pin_review(*self.docs['4'], design)

    def test_board_net_change_blocks_selected_hdl_boundary(self):
        board = copy.deepcopy(self.docs['4'][1])
        next(s for s in board.findall('signals/signal') if s.get('name') == 'N$14').set('name', 'DIFFERENT')
        with self.assertRaisesRegex(ValueError, 'different explicit nets'):
            evidence.video_mapping(self.docs['4'][0], board)

    def test_enable_change_in_both_native_views_is_not_silently_modeled(self):
        schematic, board = copy.deepcopy(self.docs['4'])
        for sheet in schematic.findall('sheets/sheet'):
            for net in sheet.findall('nets/net'):
                for segment in net.findall('segment'):
                    for pin in list(segment.findall('pinref')):
                        if pin.get('part') == 'U2' and pin.get('pin') == '1~OE':
                            segment.remove(pin)
                            added = ET.SubElement(sheet.find('nets'), 'net', name='ALTERED_OE')
                            ET.SubElement(added, 'segment').append(pin)
        for signal in list(board.findall('signals/signal')):
            for contact in list(signal.findall('contactref')):
                if contact.get('element') == 'U2' and contact.get('pad') == '1':
                    signal.remove(contact)
                    ET.SubElement(board.find('signals'), 'signal', name='ALTERED_OE').append(contact)
        with self.assertRaisesRegex(ValueError, 'supply/OE/unused-input scope changed'):
            evidence.video_mapping(schematic, board)

    def test_375_placement_gaps_retain_raw_values_mechanical_roles_and_unknowns(self):
        rows = self.summary['bom_gaps']
        self.assertEqual(len(rows), 375)
        self.assertEqual(sum(r['design'] == '2-layer' for r in rows), 173)
        self.assertEqual(sum(r['design'] == '4-layer' for r in rows), 202)
        self.assertEqual(sum(r['raw_value_text_matches'] is False for r in rows), 15)
        mpns = {r['reference']: r['source_bom_explicit_mpn'] for r in rows if r['source_bom_explicit_mpn']}
        self.assertEqual(mpns, {'U2': 'SN74ALVC244PW', 'U3': 'SN74ALVC244PW', 'U4': 'SN74ALVC244PW',
                                'U5': 'BSS138TA', 'U6': 'BSS138TA'})
        self.assertTrue(all(not r['procurement_approved'] and r['price'] is None and r['landed_total'] is None for r in rows))
        self.assertTrue(any('mechanical-or-graphic' in r['classification'] for r in rows))
        self.assertTrue(all(r['remaining_gates'] for r in rows))

    def test_concrete_reset_and_oe_findings_preserve_unperformed_signoff(self):
        findings = {f['id']: f for f in self.summary['engineering_findings']}
        self.assertEqual(findings['ADV7611-RESET-SEQUENCING']['cad_reset_pad'], '56')
        self.assertEqual(findings['ADV7611-RESET-SEQUENCING']['cad_reset_net'], 'ADV7611_3V3')
        self.assertIn('5ms', findings['ADV7611-RESET-SEQUENCING']['requirement'])
        for flag in ('original_native_bytes_changed', 'eagle_opened', 'erc_run', 'drc_run',
                     'semiconductor_internals_reconstructed', 'fabrication_ready'):
            self.assertIs(self.summary[flag], False)

    def test_immutable_catalogue_is_checked_before_source_generation(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'docs/catalogues').mkdir(parents=True)
            (root / evidence.CATALOGUE_PATH).write_text('not the catalogue')
            (root / evidence.DESIGN_PATH).write_text(json.dumps(self.design))
            with self.assertRaisesRegex(ValueError, 'immutable 356-entry catalogue'):
                evidence.source_evidence(root)


class GeneratorAndRefusalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.generated = hdl_build.generated_files()

    def test_all_1024_golden_vectors_have_independent_two_group_masks(self):
        rows = list(csv.DictReader(io.StringIO(self.generated['generated/truth-vectors.csv'].decode('utf-8-sig'))))
        self.assertEqual(len(rows), 1024)
        self.assertEqual(len({(r['a_unsigned'], r['oe1_n'], r['oe2_n']) for r in rows}), 1024)
        for row in rows:
            lower = 15 if row['oe1_n'] == '0' else 0
            upper = 240 if row['oe2_n'] == '0' else 0
            self.assertEqual(int(row['expected_drive_mask']), lower + upper)
        self.assertEqual({int(r['a_unsigned']) for r in rows}, set(range(256)))

    def test_matlab_indexing_and_no_silent_pipeline_or_analog_values(self):
        text = self.generated['generated/blueberry_vga_ref.m'].decode()
        for bank, ref in enumerate(('U2', 'U3', 'U4')):
            for k in range(6):
                self.assertIn(f'a_{ref}({k+3}) = lane_i({bank*6+k+1});', text)
                self.assertIn(f'lane_data({bank*6+k+1}) = d_{ref}({k+3});', text)
            self.assertIn(f'alvc244_ref(a_{ref}, false, false)', text)
        self.assertNotIn('NaN', text)
        self.assertNotIn('persistent ', text)

    def test_csv_formula_text_is_inert_but_original_numbers_preserved(self):
        data = hdl_build.csv_bytes([{'source': '=HYPERLINK("not-executed")', 'lane': 0, 'gates': ['open']}])
        row = next(csv.DictReader(io.StringIO(data.decode('utf-8-sig'))))
        self.assertEqual(row['source'], "'=HYPERLINK(\"not-executed\")")
        self.assertEqual(row['lane'], '0')
        self.assertEqual(json.loads(row['gates']), ['open'])

    def test_generated_evidence_is_deterministic_and_current(self):
        self.assertEqual(self.generated, hdl_build.generated_files())
        self.assertEqual(len(hdl_build.build(check=True)['generated']), 8)

    def test_modified_generated_file_is_not_a_freshness_pass(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            clone_inputs(root)
            (root / 'tools/pi-hdl/generated/blueberry_vga_buffers.vhd').write_text('-- stale')
            with self.assertRaisesRegex(ValueError, 'stale/missing generated'):
                hdl_build.build(root=root, check=True)

    def test_package_reproducible_complete_checksums_and_full_upstream_license(self):
        cache = ROOT / '.cache/pi-hdl-tests'
        cache.mkdir(parents=True, exist_ok=True)
        native_before = hashlib.sha256((ROOT / evidence.NATIVE_PACKAGE).read_bytes()).hexdigest()
        with tempfile.TemporaryDirectory(dir=cache) as folder:
            a, b = Path(folder) / 'a.zip', Path(folder) / 'b.zip'
            hdl_build.build(check=True, package=a)
            hdl_build.build(check=True, package=b)
            self.assertEqual(a.read_bytes(), b.read_bytes())
            with zipfile.ZipFile(a) as archive:
                names = set(archive.namelist())
                sums = archive.read('SHA256SUMS.txt').decode().splitlines()
                self.assertEqual(len(sums), len(names) - 1)
                for line in sums:
                    digest, path = line.split('  ', 1)
                    self.assertEqual(hashlib.sha256(archive.read(path)).hexdigest(), digest, path)
                self.assertIn('ni/ni_alvc244_ip.vhd', names)
                self.assertIn('matlab/generate_hdl.m', names)
                self.assertIn('sim/tb_alvc244.vhd', names)
                self.assertIn('upstream-notices/Blueberry-PI/LICENSE', names)
                license_bytes = archive.read('upstream-notices/Blueberry-PI/LICENSE')
                self.assertEqual(hashlib.sha256(license_bytes).hexdigest(),
                                 'be65a7564431e729b63c57a272e499f30098314478b98baddaa96e2469ace96e')
                self.assertIn('Copyright (c) 2018, Marcel Thürmer', license_bytes.decode())
                self.assertFalse(any(n.endswith(('.vi', '.lvbitx', '.iso', '.qcow2', '.sch', '.brd')) for n in names))
        self.assertEqual(hashlib.sha256((ROOT / evidence.NATIVE_PACKAGE).read_bytes()).hexdigest(), native_before)

    def test_package_cannot_overwrite_native_or_leave_ignored_output_directories(self):
        for path in (ROOT / evidence.NATIVE_PACKAGE, ROOT / 'tools/pi-hdl/unsafe.zip', ROOT / '../outside.zip'):
            with self.subTest(path=str(path)):
                with self.assertRaisesRegex(ValueError, 'separate HDL ZIP|repository .cache/'):
                    hdl_build.build(check=True, package=path)

    def test_relative_pythonpath_survives_tool_cwd_change(self):
        env = verification.tool_environment({'PYTHONPATH': '.cache/relative-tools' + os.pathsep + '', 'PRESERVED': 'yes'})
        self.assertEqual(env['PYTHONPATH'].split(os.pathsep), [str(ROOT / '.cache/relative-tools'), str(ROOT)])
        self.assertEqual(env['PRESERVED'], 'yes')

    def test_missing_tools_are_explicit_not_ghdl_ni_matlab_or_silicon_passes(self):
        cache = ROOT / '.cache/pi-hdl-tests'
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cache) as folder:
            with patch.object(verification, 'locate', return_value=None):
                result = verification.verify(Path(folder) / 'required', require_yosys=True, require_ghdl=True)
                self.assertEqual(result['status'], 'failed')
                self.assertEqual(len(result['errors']), 2)
                partial = verification.verify(Path(folder) / 'optional')
                self.assertEqual(partial['status'], 'partial-RTL-validation')
                self.assertFalse(partial['ghdl']['passed'])
                self.assertEqual(partial['yosys']['checks'], [])
            for flag in ('ni_vendor_compile_performed', 'matlab_executed', 'hdl_coder_executed',
                         'FPGA_bitstream_produced', 'PDK_bound', 'placed_routed', 'GDSII_produced', 'manufacturing_approved'):
                self.assertIs(result[flag], False)

    def test_no_stale_success_receipt_survives_a_freshness_failure(self):
        cache = ROOT / '.cache/pi-hdl-tests'
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cache) as folder:
            out = Path(folder)
            receipt = out / 'verification.json'
            receipt.write_text('{"status":"old success"}')
            with patch.object(verification, 'build', side_effect=ValueError('stale source fixture')):
                with self.assertRaisesRegex(ValueError, 'stale source fixture'):
                    verification.verify(out)
            self.assertFalse(receipt.exists())

    def test_verification_output_cannot_write_into_sources_or_outside_checkout(self):
        for out in (ROOT / 'tools/pi-hdl', ROOT.parent / 'outside'):
            with self.assertRaises(ValueError):
                verification.verify(out)


class SynthesisMetadataTests(unittest.TestCase):
    """Authored JSON controls for reporting only; no mocked HDL proof."""
    def fixture(self, cells):
        return ({'modules': {'dut': {'cells': cells}}},
                {'modules': {'dut': {'num_cells': len(cells)}}})

    def test_only_connectionless_scopeinfo_is_metadata_not_a_gate(self):
        cells = {'bank': {'type': '$scopeinfo', 'connections': {}, 'port_directions': {}},
                 'inverter': {'type': '$_NOT_', 'connections': {'A': [1], 'Y': [2]}}}
        result = verification.synthesis_summary(*self.fixture(cells), 'dut')
        self.assertEqual(result, dict(generic_cells=1, generic_cells_by_type={'$_NOT_': 1},
                                      scope_metadata_cells=1, raw_netlist_cells=2))

    def test_unknown_functional_cells_are_counted_not_silently_ignored(self):
        result = verification.synthesis_summary(*self.fixture({'x': {'type': 'custom_gate'}}), 'dut')
        self.assertEqual(result['generic_cells'], 1)
        self.assertEqual(result['scope_metadata_cells'], 0)

    def test_connected_scope_claim_and_statistics_drift_are_rejected(self):
        for field in ('connections', 'port_directions'):
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'circuit connections'):
                verification.synthesis_summary(*self.fixture({'x': {'type': '$scopeinfo', field: {'A': [1]}}}), 'dut')
        netlist, stats = self.fixture({})
        stats['modules']['dut']['num_cells'] = 1
        with self.assertRaisesRegex(ValueError, 'statistics disagree'):
            verification.synthesis_summary(netlist, stats, 'dut')


if __name__ == '__main__':
    unittest.main()
