#!/usr/bin/env python3
"""Original CC0 synthetic DOS MZ bytes, for STATIC loader/decompiler controls.
This file creates data only. Never run/emulate the resulting DOS program.
"""
from pathlib import Path
import argparse
import hashlib
import json
import struct


def control_bytes():
    # Entry: AX=7; BX=3; call add; DOS exit. Subroutine: add ax,bx; ret.
    code = bytes.fromhex('b80700bb0300e80500b44ccd219001d8c3')
    header = bytearray(32)
    header[:2] = b'MZ'
    for off, value in {2:32+len(code), 4:1, 8:2, 12:0xffff,
                       16:0xfffe, 24:0x1c}.items():
        struct.pack_into('<H', header, off, value)
    return bytes(header) + code


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    data = control_bytes()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(data)
    print(json.dumps({'kind':'synthetic-control-not-Ramrod', 'bytes':len(data),
                      'sha256':hashlib.sha256(data).hexdigest(),
                      'execution':'never executed; static import only'}))


if __name__ == '__main__':
    main()
