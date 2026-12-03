"""Original synthetic ISO fixtures only; no actual DSL download/boot implied."""
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

import pycdlib

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('dsl_static', ROOT/'tools/vm-backlog/inspect-dsl.py')
dsl = importlib.util.module_from_spec(spec); spec.loader.exec_module(dsl)


def squashfs(compression=5, used=96):
    value = bytearray(128); value[:4] = b'hsqs'
    struct.pack_into('<I', value, 12, 131072)
    for off, number in [(20, compression), (28, 4), (30, 0)]: struct.pack_into('<H', value, off, number)
    struct.pack_into('<Q', value, 40, used)
    return bytes(value)


def kernel():
    value = bytearray(2048); value[0x1fe:0x200] = b'\x55\xaa'; value[0x202:0x206] = b'HdrS'
    struct.pack_into('<H', value, 0x206, 0x20c)
    return bytes(value)


def make_iso(path, *, compression=5, extra_kernel=False, omit_initrd=False, initrd_directory=False, boot=True):
    iso = pycdlib.PyCdlib(); iso.new(interchange_level=3, rock_ridge='1.09', vol_ident='ORIGINAL_TEST_ONLY')
    streams = []
    try:
        iso.add_directory('/ANTIX', rr_name='antiX')
        files = [('LINUXFS.;1', 'linuxfs', squashfs(compression)), ('VMLINUX.;1', 'vmlinuz', kernel()),
                 ('INITMD5.;1', 'initrd.gz.md5', b'original inert synthetic checksum-sidecar bytes')]
        if initrd_directory: iso.add_directory('/ANTIX/INITRD', rr_name='initrd.gz')
        elif not omit_initrd: files.append(('INITRD.;1', 'initrd.gz', b'original inert synthetic initrd bytes'))
        if boot: files.append(('MENU.CFG;1', 'menu.cfg', b'kernel /antiX/vmlinuz\nappend initrd=/antiX/initrd.gz\n'))
        if extra_kernel: files.append(('OTHER.;1', 'vmlinuz-copy', b'not a kernel'))
        for primary, rr, value in files:
            fp = io.BytesIO(value); streams.append(fp)
            iso.add_fp(fp, len(value), iso_path='/ANTIX/'+primary, rr_name=rr)
        iso.write(str(path))
    finally: iso.close()


class DslBacklogControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_pin_is_exact_vm_oriented_publisher_iso_not_a_disk(self):
        value = json.loads(dsl.PINS.read_text())
        self.assertEqual(value['filename'], 'dsl-2024.rc7.lz4.iso'); self.assertEqual(value['bytes'], 1223892992)
        self.assertEqual(value['md5'], 'd6babbc62c47952d838bf140c488720f')
        self.assertFalse(value['publisherSignatureVerified']); self.assertIn('No VM/disk/installer execution', value['scope'])

    def test_honest_identification_hashes_require_exact_size_md5_and_sha1(self):
        path = self.root/'original.bin'; path.write_bytes(b'original synthetic bytes only')
        actual = dsl.hash_file(path)
        expected = {'bytes': len(path.read_bytes()), 'md5': actual['md5'], 'archiveSHA1': actual['sha1']}
        dsl.verify_hashes(actual, expected)
        self.assertEqual(actual['sha256'], hashlib.sha256(path.read_bytes()).hexdigest())
        for key, value in [('bytes', True), ('bytes', actual['bytes']+1), ('md5', '0'*32), ('sha1', '0'*40), ('sha256', '')]:
            bad = {**actual, key: value}
            with self.subTest(key=key), self.assertRaises(ValueError): dsl.verify_hashes(bad, expected)
        link = self.root/'link'; link.symlink_to(path)
        with self.assertRaises(ValueError): dsl.hash_file(link)

    def test_existing_iso_is_not_overwritten_or_deleted(self):
        path = self.root/'existing.iso'; path.write_text('keep')
        with self.assertRaises(ValueError): dsl.acquire(path, {'url': 'https://evil.example/unrelated.iso'})
        self.assertEqual(path.read_text(), 'keep')

    def test_bad_or_overlong_download_is_removed_not_accepted(self):
        class Response(io.BytesIO): headers = {}
        data = b'original synthetic downloaded bytes only'
        expected = {'url': 'https://www.damnsmalllinux.org/download/dsl-2024.rc7.lz4.iso', 'bytes': len(data),
                    'md5': hashlib.md5(data).hexdigest(), 'archiveSHA1': hashlib.sha1(data).hexdigest()}
        for content, succeeds in [(data, True), (data+b'x', False), (b'changed', False)]:
            path = self.root/'download.iso'; path.unlink(missing_ok=True)
            with self.subTest(size=len(content)), patch.object(dsl.urllib.request, 'build_opener') as opener:
                opener.return_value.open.return_value = Response(content)
                if succeeds: self.assertEqual(dsl.acquire(path, expected)['bytes'], len(data))
                else:
                    with self.assertRaises(ValueError): dsl.acquire(path, expected)
                    self.assertFalse(path.exists())

    def test_arbitrary_cors_proxy_auth_and_wrong_media_redirects_refused(self):
        for url in ['http://www.damnsmalllinux.org/download/dsl-2024.rc7.lz4.iso',
                    'https://www.damnsmalllinux.org/download/dsl-2024.rc7.iso',
                    'https://evil.example/dsl-2024.rc7.lz4.iso',
                    'https://user:password@www.damnsmalllinux.org/download/dsl-2024.rc7.lz4.iso',
                    'https://www.damnsmalllinux.org/download/dsl-2024.rc7.lz4.iso?bypass=1']:
            with self.subTest(url=url), self.assertRaises(ValueError): dsl.PublisherRedirects().redirect_request(None, None, 302, '', {}, url)

    def test_inventory_path_traversal_absolute_depth_and_controls_refused(self):
        self.assertEqual(dsl.image_path('/antiX/linuxfs'), '/antiX/linuxfs')
        for path in ['relative', '/a/../b', '/a/./b', '/a//b', '/a\\b', '/a\0b', '/'+'/'.join(['a']*17), '/'+('a'*513)]:
            with self.subTest(path=path), self.assertRaises(ValueError): dsl.image_path(path)

    def test_real_static_reader_handles_original_lz4_header_kernel_and_boot_configs(self):
        path = self.root/'original.iso'; make_iso(path)
        value = dsl.inspect_iso(path)
        self.assertEqual(value['pathNamespace'], 'rr_path'); self.assertEqual(value['liveFilesystem']['compression'], 'lz4')
        self.assertFalse(value['liveFilesystem']['expandedRootFilesystemInspected'])
        self.assertEqual(value['kernel']['format'], 'Linux x86 bzImage'); self.assertFalse(value['kernel']['declares64BitKernel'])
        self.assertEqual(value['initrdPaths'], ['/antiX/initrd.gz'])
        self.assertTrue(value['bootConfigs'][0]['referencesKernel']); self.assertTrue(value['bootConfigs'][0]['referencesInitrd'])

    def test_wrong_live_compression_missing_initrd_or_no_boot_references_fail(self):
        for kwargs in [{'compression': 4}, {'omit_initrd': True}, {'boot': False}]:
            path = self.root/'negative.iso'; make_iso(path, **kwargs)
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError): dsl.inspect_iso(path)

    def test_checksum_sidecar_or_directory_cannot_substitute_for_regular_initrd(self):
        for kwargs in [{'omit_initrd': True}, {'initrd_directory': True}]:
            path = self.root/'not-an-initrd.iso'; make_iso(path, **kwargs)
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError): dsl.inspect_iso(path)

    def test_squashfs_bounds_and_x86_boot_markers_not_just_filenames(self):
        for data in [b'not an ISO', squashfs(4), squashfs(5, 1000000)]:
            with self.assertRaises(ValueError): dsl.squashfs_header(data, 128)
        for data in [b'not a kernel', bytes(1024), kernel()[:600]]:
            with self.assertRaises(ValueError): dsl.linux_header(data)

    def test_extent_bounds_and_symlinks_never_mount_or_extract_files(self):
        class Record:
            data_length = 2048
            def is_dir(self): return False
            def is_symlink(self): return False
            def extent_location(self): return 20
        record = Record()
        self.assertEqual(dsl.extent_prefix(io.BytesIO(bytes(45056)), record, 96, 45056), bytes(96))
        with self.assertRaises(ValueError): dsl.extent_prefix(io.BytesIO(bytes(45056)), record, 96, 41000)
        with patch.object(Record, 'is_symlink', return_value=True):
            with self.assertRaises(ValueError): dsl.extent_prefix(io.BytesIO(bytes(45056)), record, 96, 45056)

    def test_no_stale_report_or_false_vm_acceptance_after_bad_input(self):
        reports = self.root/'reports'; reports.mkdir()
        with self.assertRaises(ValueError): dsl.run(reports, 'a'*40, '12345678901')
        with self.assertRaises(ValueError): dsl.run(self.root/'new-reports', 'not-a-commit', '12345678901')
        self.assertFalse((reports/'dsl-static-receipt.json').exists())

    def test_synthetic_receipt_keeps_all_boot_install_and_delivery_gates_false(self):
        path = self.root/'fixture.iso'; make_iso(path); measured = dsl.hash_file(path)
        def acquire(destination, expected): destination.write_bytes(path.read_bytes()); return measured
        with patch.object(dsl, 'acquire', side_effect=acquire):
            result = dsl.run(self.root/'reports', 'a'*40, '12345678901')
        for field in ['publisherSignatureVerified', 'rawISORetained', 'mounted', 'guestBytesExecuted', 'installedToDisk', 'diskBootedWithoutISO', 'qcow2Delivered']:
            self.assertIs(result[field], False)
        self.assertIn('not independent publisher authentication', result['sha256Meaning'])


if __name__ == '__main__': unittest.main()
