#!/usr/bin/env python3
"""Bounded, passive ZIP/DOS-header inspection. No extraction or execution.
Metadata and heuristics only: neither entropy nor a DOS extender proves encryption.
"""
import argparse
from collections import Counter
import hashlib
from io import BytesIO
import json
import math
from pathlib import Path, PurePosixPath
import re
import stat
import struct
from zipfile import ZipFile

MAX_ARCHIVE = 16*1024*1024
MAX_EXPANDED = 64*1024*1024
MAX_EXE = 8*1024*1024


def executable_header(data):
    result = {'bytes':len(data), 'sha256':hashlib.sha256(data).hexdigest(),
              'format':'unknown', 'encryption':'not established by header inspection'}
    if len(data) < 28 or data[:2] not in (b'MZ', b'ZM'):
        return result
    result['format'] = 'DOS MZ'
    u16 = lambda off: struct.unpack_from('<H', data, off)[0]
    last, pages, relocs, paragraphs = (u16(off) for off in (2,4,6,8))
    module_end = (pages-1)*512+(last or 512) if pages else 0
    result.update({'headerBytes':paragraphs*16, 'mzClaimedBytes':module_end,
                   'relocations':relocs, 'entryCS':u16(22), 'entryIP':u16(20),
                   'overlayBytes':max(0, len(data)-module_end)})
    result['headerConsistent'] = 28 <= paragraphs*16 <= module_end <= len(data) and last <= 511
    if len(data) >= 64:
        off = struct.unpack_from('<I', data, 60)[0]
        if 64 <= off <= len(data)-4:
            signature = data[off:off+4]
            result['secondaryHeaderOffset'] = off
            result['secondaryFormat'] = ('PE' if signature == b'PE\0\0' else
                signature[:2].decode('ascii') if signature[:2] in (b'LE', b'LX', b'NE') else 'unrecognized')
    result['recognizedMarkers'] = [x.decode('ascii') for x in
        (b'DOS/4G', b'DOS4GW', b'PKLITE', b'LZEXE', b'UPX!') if x in data]
    counts = Counter(data)
    result['wholeFileEntropyBitsPerByte'] = round(-sum((n/len(data))*math.log2(n/len(data)) for n in counts.values()), 5)
    return result


def inspect_archive(data):
    if len(data) > MAX_ARCHIVE:
        raise ValueError('archive exceeds 16 MiB')
    result = {'schema':'dos-archive-static/1', 'archiveBytes':len(data),
              'archiveSha256':hashlib.sha256(data).hexdigest(), 'members':[],
              'scope':'Header inspection only. Nothing extracted, run, emulated, patched or decrypted. No copyright/redistribution or malware-safety verdict.'}
    with ZipFile(BytesIO(data)) as archive:
        entries = archive.infolist()
        if not 1 <= len(entries) <= 256 or sum(e.file_size for e in entries) > MAX_EXPANDED:
            raise ValueError('ZIP entry/expansion bound exceeded')
        names = set()
        for entry in entries:
            name = entry.filename
            normalized = name.rstrip('/').casefold()
            if ('\\' in name or '\x00' in name or re.match(r'^[A-Za-z]:', name)
                or name.startswith('/') or '..' in PurePosixPath(name).parts
                or normalized in names or stat.S_ISLNK(entry.external_attr >> 16)):
                raise ValueError('unsafe/duplicate archive member name or symlink')
            names.add(normalized)
        for entry in entries:
            encrypted = bool(entry.flag_bits & 0x41)
            row = {'name':entry.filename, 'bytes':entry.file_size,
                   'compressedBytes':entry.compress_size, 'method':entry.compress_type,
                   'zipFlags':entry.flag_bits, 'zipEncryptionFlag':encrypted,
                   'crc32':f'{entry.CRC:08x}'}
            if encrypted:
                row['analysis'] = 'encrypted member not read; no password/bypass'
            elif not entry.is_dir() and entry.filename.lower().endswith('.exe'):
                if entry.file_size > MAX_EXE:
                    row['analysis'] = 'executable exceeds 8 MiB read bound'
                else:
                    with archive.open(entry) as stream:
                        payload = stream.read(MAX_EXE+1)
                    if len(payload) != entry.file_size or len(payload) > MAX_EXE:
                        raise ValueError('member length mismatch')
                    row['executable'] = executable_header(payload)
            else:
                row['analysis'] = 'contents not read (metadata only)'
            result['members'].append(row)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, help='lawfully obtained local ZIP; not a URL')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.archive.stat().st_size > MAX_ARCHIVE:
        parser.error('archive exceeds 16 MiB')
    result = json.dumps(inspect_archive(args.archive.read_bytes()), indent=2)+'\n'
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(result)
    else:
        print(result, end='')


if __name__ == '__main__':
    main()
