#!/usr/bin/env python3
"""Bounded DSL RC7 acquisition and static boot-layout inspection only.

No mount, rootfs extraction, chroot, VM, qemu-img conversion or guest execution.
The raw ISO is temporary; retain only its measured hashes and bounded metadata.
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import struct
import tempfile
import urllib.parse
import urllib.request

PINS = Path(__file__).with_name('dsl-rc7.json')
MAX_ENTRIES = 4096
MAX_DEPTH = 16
MAX_SMALL_FILE = 4*1024**2


class PublisherRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parsed = urllib.parse.urlsplit(newurl)
        if (parsed.scheme != 'https' or parsed.hostname not in ('www.damnsmalllinux.org', 'damnsmalllinux.org')
                or parsed.username or parsed.password or parsed.port not in (None, 443)
                or parsed.path != '/download/dsl-2024.rc7.lz4.iso' or parsed.query or parsed.fragment):
            raise ValueError('DSL publisher redirect leaves the exact reviewed ISO')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def hash_file(path):
    if not path.is_file() or path.is_symlink():
        raise ValueError('Expected a regular non-symlink ISO')
    hashes = {name: hashlib.new(name) for name in ('md5', 'sha1', 'sha256')}
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b''):
            for value in hashes.values(): value.update(chunk)
    return {'bytes': path.stat().st_size, **{name: value.hexdigest() for name, value in hashes.items()}}


def verify_hashes(actual, expected):
    if (type(actual.get('bytes')) is not int or actual['bytes'] != expected['bytes']
            or actual.get('md5') != expected['md5'] or actual.get('sha1') != expected['archiveSHA1']
            or not isinstance(actual.get('sha256'), str) or not re.fullmatch('[a-f0-9]{64}', actual['sha256'])):
        raise ValueError('DSL exact byte count / reviewed MD5 / archive SHA-1 mismatch')


def acquire(path, expected):
    if path.exists() or path.is_symlink():
        raise ValueError('Use a fresh ISO destination; no existing file is replaced')
    if expected['url'] != 'https://www.damnsmalllinux.org/download/dsl-2024.rc7.lz4.iso':
        raise ValueError('Only the reviewed publisher acquisition URL is allowed')
    request = urllib.request.Request(expected['url'], headers={'User-Agent': 'Html5-DSL-static-inspection/1'})
    try:
        with urllib.request.build_opener(PublisherRedirects).open(request, timeout=120) as response, path.open('xb') as stream:
            if int(response.headers.get('Content-Length', 0)) > expected['bytes']:
                raise ValueError('DSL ISO download exceeds exact byte bound')
            count = 0
            while chunk := response.read(1024*1024):
                count += len(chunk)
                if count > expected['bytes']: raise ValueError('DSL ISO stream exceeds exact byte bound')
                stream.write(chunk)
        actual = hash_file(path); verify_hashes(actual, expected)
        return actual
    except BaseException:
        # Do not retain an incomplete/unverified image as an accepted payload.
        path.unlink(missing_ok=True)
        raise


def image_path(value):
    if (not isinstance(value, str) or not value.startswith('/') or len(value) > 512
            or '\\' in value or '\0' in value or any(x in ('.', '..', '') for x in value[1:].split('/'))
            or len(PurePosixPath(value).parts) > MAX_DEPTH):
        raise ValueError('Unsafe/deep ISO inventory path')
    return value


def extent_prefix(stream, record, count, image_bytes):
    if record.is_dir() or record.is_symlink() or record.data_length < count:
        raise ValueError('Expected a sufficiently long regular ISO file')
    start = record.extent_location()*2048
    if start < 32768 or record.data_length < 0 or start+record.data_length > image_bytes:
        raise ValueError('ISO file extent exceeds image bounds')
    stream.seek(start); data = stream.read(count)
    if len(data) != count: raise ValueError('Truncated ISO data extent')
    return data


def squashfs_header(data, available):
    if len(data) < 96 or data[:4] != b'hsqs': raise ValueError('Missing little-endian SquashFS header')
    block_size = struct.unpack_from('<I', data, 12)[0]
    compression, major, minor = (struct.unpack_from('<H', data, offset)[0] for offset in (20, 28, 30))
    used = struct.unpack_from('<Q', data, 40)[0]
    if (major != 4 or minor != 0 or compression != 5 or block_size < 4096 or block_size > 1024**2
            or block_size & (block_size-1) or not 96 <= used <= available):
        raise ValueError('Not the expected bounded SquashFS 4.0 LZ4 live filesystem')
    return {'format': 'SquashFS', 'major': major, 'minor': minor, 'compressionID': compression,
            'compression': 'lz4', 'blockBytes': block_size, 'filesystemBytesUsed': used,
            'expandedRootFilesystemInspected': False}


def linux_header(data):
    if len(data) < 1024 or data[0x202:0x206] != b'HdrS' or data[0x1fe:0x200] != b'\x55\xaa':
        raise ValueError('Missing Linux x86 boot protocol header')
    protocol = struct.unpack_from('<H', data, 0x206)[0]
    flags = struct.unpack_from('<H', data, 0x236)[0] if protocol >= 0x20c else None
    return {'format': 'Linux x86 bzImage', 'bootProtocol': hex(protocol), 'xloadFlags': flags,
            'declares64BitKernel': bool(flags & 1) if flags is not None else None,
            'architectureEvidence': 'Static boot header only, not a running guest uname.'}


def inspect_iso(path):
    import pycdlib  # The workflow installs the exact existing hash-pinned reader.
    iso = pycdlib.PyCdlib(); iso.open(str(path))
    try:
        scheme = 'rr_path' if iso.has_rock_ridge() else 'iso_path'
        entries = []
        for directory, directories, files in iso.walk(**{scheme: '/'}):
            for name in directories + files:
                item = image_path(directory.rstrip('/')+'/'+name)
                entries.append(item)
                if len(entries) > MAX_ENTRIES: raise ValueError('DSL ISO inventory exceeds entry bound')
        if len(entries) != len(set(entries)): raise ValueError('Duplicate ISO inventory path')
        by_name = {re.sub(r';[0-9]+$', '', PurePosixPath(p).name).lower(): [] for p in entries}
        for p in entries: by_name[re.sub(r';[0-9]+$', '', PurePosixPath(p).name).lower()].append(p)
        def single(name):
            values = by_name.get(name, [])
            if len(values) != 1: raise ValueError('Missing/ambiguous DSL live member: '+name)
            return values[0]
        live_path, kernel_path = single('linuxfs'), single('vmlinuz')
        live = iso.get_record(**{scheme: live_path}); kernel = iso.get_record(**{scheme: kernel_path})
        configs = [p for p in entries if re.sub(r';[0-9]+$', '', p).lower().endswith(('.cfg', '.conf'))]
        if len(configs) > 64: raise ValueError('Too many boot-config candidates')
        with path.open('rb') as stream:
            size = path.stat().st_size
            root = squashfs_header(extent_prefix(stream, live, 96, size), live.data_length)
            boot = linux_header(extent_prefix(stream, kernel, 1024, size))
            controls = []
            for item in configs:
                record = iso.get_record(**{scheme: item})
                if record.is_dir() or record.is_symlink() or record.data_length > MAX_SMALL_FILE: continue
                value = extent_prefix(stream, record, record.data_length, size)
                # Only names/hashes and references, never execute parsed boot commands.
                text = value.decode('utf-8', errors='replace')
                if re.search(r'(?im)^\s*(?:linux|kernel|append|initrd)\b', text):
                    controls.append({'path': item, 'bytes': len(value), 'sha256': hashlib.sha256(value).hexdigest(),
                                     'referencesKernel': 'vmlinuz' in text.lower(),
                                     'referencesInitrd': 'initrd' in text.lower()})
        if not controls or not any(c['referencesKernel'] for c in controls):
            raise ValueError('No static boot configuration references the live kernel')
        initrds = [p for p in entries if re.fullmatch(r'initrd(?:\.img)?(?:\.(?:gz|xz|lz4))?(?:;[0-9]+)?', PurePosixPath(p).name, re.I)]
        if not initrds: raise ValueError('No live initrd inventory member')
        with path.open('rb') as stream:
            for item in initrds:
                # A directory, symlink or checksum sidecar is not a live member.
                # Only check a bounded regular extent, not decompression/boot.
                extent_prefix(stream, iso.get_record(**{scheme: item}), 1, size)
        return {'pathNamespace': scheme, 'inventoryEntries': len(entries), 'paths': sorted(entries),
                'kernel': {'path': kernel_path, 'isoMemberBytes': kernel.data_length, **boot},
                'liveFilesystem': {'path': live_path, 'isoMemberBytes': live.data_length, **root},
                'initrdPaths': sorted(initrds), 'bootConfigs': controls}
    finally:
        iso.close()


def run(reports, head, workflow_run):
    if not re.fullmatch('[a-f0-9]{40}', head) or not re.fullmatch('[0-9]{1,20}', workflow_run):
        raise ValueError('Require original exact CI commit and workflow run identity')
    if reports.exists() or reports.is_symlink(): raise ValueError('Use a new DSL report directory; no stale acceptance')
    expected = json.loads(PINS.read_text())
    if expected['schema'] != 'dsl-static-acquisition-pin/1' or expected['publisherSignatureVerified'] is not False:
        raise ValueError('Unsupported static-only DSL source pin')
    if shutil.disk_usage(reports.parent).free < expected['bytes']+512*1024**2:
        raise ValueError('Insufficient disposable download/inspection space')
    with tempfile.TemporaryDirectory(prefix='dsl-static-', dir=reports.parent) as folder:
        image = Path(folder)/expected['filename']
        actual = acquire(image, expected)
        layout = inspect_iso(image)
    # The ISO is gone before evidence is written; no disk image is delivered.
    result = {'schema': 'dsl-rc7-static-acquisition/1', 'repository': 'shdwelf/Html5',
              'repositoryCommit': head, 'workflowRunId': workflow_run,
              'sourceURL': expected['url'], 'filename': expected['filename'], 'measured': actual,
              'reviewedMD5AndArchiveSHA1Matched': True, 'publisherSignatureVerified': False,
              'sha256Meaning': 'New local chain-of-custody measurement, not independent publisher authentication.',
              'layout': layout, 'rawISORetained': False, 'mounted': False, 'guestBytesExecuted': False,
              'installedToDisk': False, 'diskBootedWithoutISO': False, 'qcow2Delivered': False,
              'scope': 'Actual publisher ISO acquisition/hash and static live-media layout only. No guest/installer execution, disk conversion or independently bootable VM acceptance.'}
    reports.mkdir()
    (reports/'dsl-static-receipt.json').write_text(json.dumps(result, indent=2)+'\n')
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--reports', type=Path, required=True); p.add_argument('--head', required=True); p.add_argument('--run', required=True)
    args = p.parse_args()
    value = run(args.reports.absolute(), args.head, args.run)
    print(json.dumps(value, indent=2))


if __name__ == '__main__':
    main()
