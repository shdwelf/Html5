"""Synthetic/adversarial verifier controls only. No real Ghidra acceptance here."""
import copy
import importlib.util
import io
import json
from pathlib import Path
import struct
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('sdr_firmware_lab', ROOT / 'tools/sdr/firmware_lab.py')
lab = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lab)

def synthetic():
    data = bytearray(2048)
    struct.pack_into('<II', data, 0, 0x10087fe0, 0x421)
    data[0x420:0x424] = bytes.fromhex('00bf7047')
    return bytes(data)

def archive(entries=None):
    out = io.BytesIO()
    with tarfile.open(fileobj=out, mode='w:xz') as tar:
        for name, data, kind in entries or [('hackrf-control/firmware-bin/hackrf_one_usb.bin', synthetic(), 'file')]:
            item = tarfile.TarInfo(name)
            if kind == 'link':
                item.type = tarfile.SYMTYPE
                item.linkname = '/tmp/not-used'
            else:
                item.size = len(data)
            tar.addfile(item, io.BytesIO(data) if kind != 'link' else None)
    return out.getvalue()

class FirmwareControls(unittest.TestCase):
    def test_stream_extract_reads_one_file_without_writing_archive_paths(self):
        name, data = lab.extract_firmware(archive(), 'firmware-bin/hackrf_one_usb.bin')
        self.assertTrue(name.endswith('hackrf_one_usb.bin'))
        self.assertEqual(data, synthetic())

    def test_reject_traversal_links_duplicate_or_absent_firmware(self):
        suffix = 'firmware-bin/hackrf_one_usb.bin'
        for entries in [[('../escape', b'x', 'file')], [(suffix, b'', 'link')], [(suffix, synthetic(), 'file'), ('other/' + suffix, synthetic(), 'file')], [('unrelated', b'no firmware', 'file')]]:
            with self.subTest(entries=entries[0][0]), self.assertRaises(ValueError):
                lab.extract_firmware(archive(entries), suffix)

    def test_vector_layout_not_a_generic_arm_or_qcow2_import(self):
        result = lab.firmware_inventory(synthetic())
        self.assertEqual(result['loadBase'], 0)
        self.assertEqual(result['resetAddress'], 0x420)
        self.assertEqual(result['initialStack'], 0x10087fe0)
        self.assertIn('do not prove encryption', result['scope'])
        for index, value in [(0, 0x20000000), (0, 0x10087fe1), (4, 0x420), (4, 0x10000421), (4, 0x80000001)]:
            data = bytearray(synthetic())
            struct.pack_into('<I', data, index, value)
            with self.assertRaises(ValueError):
                lab.firmware_inventory(bytes(data))

    def test_raw_crypto_indicators_are_explicitly_not_encryption_proof(self):
        data = bytearray(synthetic())
        text = b'Synthetic control: encrypt AES sha256 indicator'
        data[0x500:0x500+len(text)] = text
        result = lab.firmware_inventory(bytes(data))
        self.assertEqual(len(result['cryptoStringIndicators']), 1)
        self.assertEqual(result['cryptoConstantIndicators'], [])
        self.assertIn('recover keys', result['scope'])

    def test_byte_count_and_hash_gate_both_matter(self):
        expected = {'bytes': 3, 'sha256': lab.sha256(b'abc')}
        lab.check_bytes(b'abc', expected)
        with self.assertRaises(ValueError):
            lab.check_bytes(b'abd', expected)
        with self.assertRaises(ValueError):
            lab.check_bytes(b'abcd', expected)

    def fixture(self, root):
        # Custom synthetic pins, not the production archive digest. A valid
        # schema control cannot be confused with actual official/Ghidra proof.
        reports = root / 'reports'
        reports.mkdir()
        inputs = root / 'inputs'
        inputs.mkdir()
        blob = archive()
        (inputs / 'hackrf-release.tar.xz').write_bytes(blob)
        (inputs / 'hackrf_one_usb.bin').write_bytes(synthetic())
        pins = {'firmware': {'bytes': len(blob), 'sha256': lab.sha256(blob), 'memberSuffix': 'firmware-bin/hackrf_one_usb.bin', 'processor': 'ARM:LE:32:Cortex'}, 'ghidra': {'version': '12.1.4'}, 'qemu': {'commit': 'SYNTHETIC-CONTROL-NOT-UPSTREAM'}, 'sourceFiles': []}
        pins['java'] = {'distribution': 'synthetic-control', 'package': 'jdk', 'version': '21.0.synthetic+1', 'javaVersion': '21.0.synthetic', 'platform': 'linux-x64', 'sha256': '3'*64, 'bytes': 123, 'vendor': 'Original synthetic schema control'}
        jdk = {'schema': 'signal-lab-jdk/1', 'archiveChecksumVerified': True, 'fullJdk': True, 'compilerJarRuntimeRoundtrip': True, **{key: pins['java'][source] for key, source in [('distribution', 'distribution'), ('version', 'version'), ('package', 'package'), ('platform', 'platform'), ('archiveSHA256', 'sha256'), ('archiveBytes', 'bytes')]}, 'tools': {'javac': 'javac '+pins['java']['javaVersion']}, 'runtime': {'java.vendor': pins['java']['vendor'], 'java.version': pins['java']['javaVersion'], 'java.runtime.version': pins['java']['version']+'-CONTROL', 'sun.arch.data.model': '64'}}
        (reports / 'jdk-dependency.json').write_text(json.dumps(jdk))
        inv = lab.firmware_inventory(synthetic())
        inv['release'] = {'sha256': pins['firmware']['sha256'], 'archiveChecksumVerified': True}
        observed = {'schema': 'hackrf-ghidra-static/1', 'sha256': inv['sha256'], 'resetAddress': inv['resetAddress'], 'loadBase': 0, 'language': 'ARM:LE:32:Cortex', 'ghidraVersion': '12.1.4', 'instructions': 200, 'functions': 2, 'scriptCompleted': True, 'decompilations': [{'address': 0x420, 'completed': True, 'code': '/* SYNTHETIC verifier fixture, not decompiler evidence. */'}]}
        source = {'qemu': {'completeTree': True, 'commit': pins['qemu']['commit']}, 'files': []}
        for name, value in [('firmware-inventory.json', inv), ('hackrf-one.ghidra.json', observed), ('source-review.json', source)]:
            (reports / name).write_text(json.dumps(value))
        (reports / 'qemu-machines.txt').write_text('mps2-an386 ARM MPS2 Cortex-M4\n')
        (reports / 'qemu-version.txt').write_text('QEMU emulator SYNTHETIC CONTROL\n')
        return pins, observed

    def test_verifier_schema_control_explicitly_disclaims_vm_usb_radio(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            pins, _ = self.fixture(root)
            with patch('builtins.print'):
                receipt = lab.verify_report(root, pins)
            for flag in ['firmwareExecution', 'qemuHackRFVM', 'usbEmulation', 'radioDecryption']:
                self.assertIs(receipt[flag], False)
            self.assertEqual(receipt['completedDecompilations'], 1)

    def test_native_report_fails_closed_on_missing_mismatched_or_empty_evidence(self):
        cases = [('sha256', '0' * 64), ('instructions', 0), ('loadBase', 0x10000000), ('language', 'ARM:LE:32:v7'), ('ghidraVersion', '0'), ('resetAddress', 0), ('scriptCompleted', False), ('decompilations', [])]
        for field, value in cases:
            with self.subTest(field=field), tempfile.TemporaryDirectory() as d:
                root = Path(d)
                pins, observed = self.fixture(root)
                observed[field] = value
                (root / 'reports/hackrf-one.ghidra.json').write_text(json.dumps(observed))
                with self.assertRaises(ValueError):
                    lab.verify_report(root, pins)
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            pins, _ = self.fixture(root)
            (root / 'inputs/hackrf_one_usb.bin').write_bytes(b'not official firmware')
            with self.assertRaises(ValueError):
                lab.verify_report(root, pins)
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            pins, _ = self.fixture(root)
            (root / 'inputs/hackrf-release.tar.xz').write_bytes(b'not official archive')
            with self.assertRaises(ValueError):
                lab.verify_report(root, pins)

    def test_jre_wrong_build_or_uncompiled_java_receipt_refuses_native_acceptance(self):
        for key, value in [('package', 'jre'), ('version', '21'), ('fullJdk', False), ('archiveChecksumVerified', False), ('archiveSHA256', '0'*64), ('compilerJarRuntimeRoundtrip', False)]:
            with self.subTest(key=key), tempfile.TemporaryDirectory() as d:
                root = Path(d)
                pins, _ = self.fixture(root)
                path = root/'reports/jdk-dependency.json'
                jdk = json.loads(path.read_text()); jdk[key] = value
                path.write_text(json.dumps(jdk))
                with self.assertRaises(ValueError):
                    lab.verify_report(root, pins)

    def test_failed_static_reverification_removes_stale_receipt(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d); pins, _ = self.fixture(root)
            receipt = root/'reports/receipt.json'; receipt.write_text('{"stale":true}')
            (root/'reports/jdk-dependency.json').unlink()
            with self.assertRaises(ValueError): lab.verify_report(root, pins)
            self.assertFalse(receipt.exists())

    def test_source_pins_and_workflow_preserve_static_only_boundaries(self):
        pins = json.loads((ROOT / 'tools/sdr/research-pins.json').read_text())
        self.assertEqual(pins['schema'], 'signal-lab-research/1')
        self.assertEqual(pins['firmware']['loadBase'], 0)
        self.assertEqual(len(pins['sourceFiles']), 17)
        for item in pins['sourceFiles']:
            self.assertRegex(item['commit'], r'^[a-f0-9]{40}$')
            self.assertRegex(item['sha256'], r'^[a-f0-9]{64}$')
        workflow = (ROOT / '.github/workflows/hackrf-static-analysis.yml').read_text()
        runner = (ROOT / 'tools/sdr/run-ghidra.sh').read_text()
        self.assertIn('contents: read', workflow)
        self.assertIn('archive checksum', (ROOT / 'tools/sdr/firmware_lab.py').read_text().lower())
        self.assertIn('-loader-baseAddr 0x0', runner)
        self.assertNotIn('qemu-img convert', workflow)
        self.assertNotIn('git push', workflow)
        self.assertIn('firmware_lab.py" verify', runner)

if __name__ == '__main__':
    unittest.main()
