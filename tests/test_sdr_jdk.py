"""Synthetic dependency controls only; no installed Java or native run implied."""
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('sdr_jdk', ROOT/'tools/sdr/jdk.py')
jdk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(jdk)


def make_archive(path, additions=(), omit=(), implicit_root=False):
    with tarfile.open(path, 'w:gz') as archive:
        root = tarfile.TarInfo('synthetic-jdk')
        root.type = tarfile.DIRTYPE
        if not implicit_root:
            archive.addfile(root)
        for tool in ('java', 'javac', 'jar', 'jlink'):
            if tool in omit:
                continue
            item = tarfile.TarInfo('synthetic-jdk/bin/'+tool)
            item.mode = 0o755
            item.size = 3
            archive.addfile(item, io.BytesIO(b'not'))
        for item in additions:
            archive.addfile(item, io.BytesIO(b'x'*item.size) if item.isfile() else None)


class JdkControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_full_jdk_pin_is_exact_official_and_not_a_future_release_selection(self):
        pin = json.loads(jdk.PINS.read_text())['java']
        self.assertEqual(pin['repo'], 'adoptium/temurin21-binaries')
        self.assertEqual(pin['version'], '21.0.13+9')
        self.assertLess(pin['publishedAt'][:10], '2026-11-18')
        self.assertEqual(pin['package'], 'jdk')
        self.assertEqual(pin['platform'], 'linux-x64')
        self.assertEqual(pin['bytes'], 207858352)
        self.assertRegex(pin['sha256'], r'^[a-f0-9]{64}$')

    def test_exact_size_and_digest_are_both_required_before_extraction(self):
        path = self.root/'control.tar.gz'
        path.write_bytes(b'abc')
        pin = {'bytes': 3, 'sha256': hashlib.sha256(b'abc').hexdigest()}
        jdk.verify_archive(path, pin)
        for value in (b'abd', b'abcd', b''):
            path.write_bytes(value)
            with self.assertRaises(ValueError): jdk.verify_archive(path, pin)
        path.unlink()
        target = self.root/'target'; target.write_bytes(b'abc')
        path.symlink_to(target)
        with self.assertRaises(ValueError): jdk.verify_archive(path, pin)

    def test_bounded_full_jdk_layout_and_internal_relative_link_are_allowed(self):
        path = self.root/'control.tar.gz'
        link = tarfile.TarInfo('synthetic-jdk/lib/relative')
        link.type = tarfile.SYMTYPE; link.linkname = '../bin/java'
        make_archive(path, [link])
        jdk.archive_layout(path, 'synthetic-jdk')

    def test_only_explicit_oracle_opt_in_accepts_an_implicit_root_without_relaxing_bounds(self):
        path = self.root/'implicit.tar.gz'; make_archive(path, implicit_root=True)
        with self.assertRaises(ValueError): jdk.archive_layout(path, 'synthetic-jdk')
        observed = jdk.archive_layout(path, 'synthetic-jdk', allow_implicit_root=True)
        self.assertIs(observed['explicitRootPresent'], False)
        self.assertEqual(observed['members'], 4); self.assertEqual(observed['expandedBytes'], 12)
        self.assertTrue(all(observed['toolsPresent'].values()))
        for name in ['../outside', 'other/file', 'synthetic-jdk/../outside']:
            item = tarfile.TarInfo(name); item.size = 1
            make_archive(path, [item], implicit_root=True)
            with self.subTest(name=name), self.assertRaises(ValueError):
                jdk.archive_layout(path, 'synthetic-jdk', allow_implicit_root=True)
        make_archive(path, omit=('javac',), implicit_root=True)
        with self.assertRaises(ValueError): jdk.archive_layout(path, 'synthetic-jdk', allow_implicit_root=True)
        make_archive(path, implicit_root=True)
        with self.assertRaises(ValueError): jdk.archive_layout(path, 'wrong-root', allow_implicit_root=True)

    def test_traversal_absolute_paths_duplicate_devices_and_escaping_links_refused(self):
        bad = []
        for name in ('../outside', '/outside', 'other/file', 'synthetic-jdk/../outside', 'synthetic-jdk\\outside', 'synthetic-jdk/bin/java'):
            item = tarfile.TarInfo(name); item.size = 1; bad.append(item)
        for target in ('/outside', '../../outside'):
            item = tarfile.TarInfo('synthetic-jdk/link'); item.type = tarfile.SYMTYPE; item.linkname = target; bad.append(item)
        item = tarfile.TarInfo('synthetic-jdk/device'); item.type = tarfile.CHRTYPE; bad.append(item)
        for index, item in enumerate(bad):
            with self.subTest(name=item.name, index=index):
                path = self.root/'bad.tar.gz'; make_archive(path, [item])
                with self.assertRaises(ValueError): jdk.archive_layout(path, 'synthetic-jdk')

    def test_link_parent_cannot_be_written_through_and_jre_cannot_pass(self):
        parent = tarfile.TarInfo('synthetic-jdk/alias'); parent.type = tarfile.SYMTYPE; parent.linkname = 'bin'
        child = tarfile.TarInfo('synthetic-jdk/alias/control'); child.size = 1
        path = self.root/'bad.tar.gz'; make_archive(path, [parent, child])
        with self.assertRaises(ValueError): jdk.archive_layout(path, 'synthetic-jdk')
        make_archive(path, omit=('javac', 'jar', 'jlink'))
        with self.assertRaises(ValueError): jdk.archive_layout(path, 'synthetic-jdk')

    def test_failed_install_removes_stale_receipt_without_touching_existing_jdk(self):
        report = self.root/'receipt.json'; report.write_text('{"stale": true}')
        with patch.object(jdk, 'fetch', side_effect=OSError('synthetic download failure')):
            with self.assertRaises(OSError): jdk.install(self.root/'new-jdk', report, {})
        self.assertFalse(report.exists())
        destination = self.root/'existing'; destination.mkdir(); (destination/'keep').write_text('keep')
        with self.assertRaises(ValueError): jdk.install(destination, report, {})
        self.assertEqual((destination/'keep').read_text(), 'keep')

    def test_probe_requires_all_real_development_tools(self):
        with self.assertRaises(ValueError): jdk.probe(self.root, {}, self.root)

    def test_workflow_requires_checksum_installer_and_compile_evidence(self):
        workflow = (ROOT/'.github/workflows/hackrf-static-analysis.yml').read_text()
        self.assertIn('python3 tools/sdr/jdk.py', workflow)
        self.assertIn('jdk-dependency.json', workflow)
        self.assertNotIn("java-version: '21'", workflow)
        self.assertIn('compilerJarRuntimeRoundtrip', (ROOT/'tools/sdr/firmware_lab.py').read_text())


if __name__ == '__main__':
    unittest.main()
