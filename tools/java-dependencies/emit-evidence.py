#!/usr/bin/env python3
"""Bounded known-file CI transport, never environment/config/guest content dumps."""
import argparse
import hashlib
import json
from pathlib import Path


def sections(kind, folder):
    name = 'oracle-compatibility.json' if kind == 'oracle' else 'dsl-static-receipt.json'
    path = folder/name
    if path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= 2000000:
        raw = path.read_bytes(); value = json.loads(raw)
        if kind == 'dsl' and len(raw) > 16000:
            # Do not truncate JSON into an apparent complete receipt.
            value['layout'].pop('paths', None)
            value['fullReceiptSHA256'] = hashlib.sha256(raw).hexdigest()
            value['transportScope'] = 'Summary without full path list; retrieve complete report artifact for that list.'
        text = json.dumps(value, indent=2)
        if len(text.encode()) <= 18000:
            yield kind+' verified receipt', text
        else:
            yield kind+' receipt transport', 'Report exceeds bounded transport; no complete receipt is shown. Use the report artifact.'
    else:
        yield kind+' verified receipt', 'No current verified receipt; no acceptance inferred.'
    names = ['host-driver.log'] + (['container-console.log', 'ghidra/headless.log'] if kind == 'oracle' else [])
    for name in names:
        path = folder/name
        if path.is_file() and not path.is_symlink():
            with path.open('rb') as stream:
                stream.seek(max(0, path.stat().st_size-2400))
                yield kind+' diagnostic '+name, stream.read(2400).decode('utf-8', errors='replace')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=['oracle', 'dsl']); parser.add_argument('folder', type=Path)
    args = parser.parse_args(); emitted = 0
    for title, text in sections(args.kind, args.folder):
        data = text.encode()
        chunks = [data[n:n+2400].decode('utf-8', errors='replace') for n in range(0, len(data), 2400)] or ['']
        for index, chunk in enumerate(chunks, 1):
            if emitted >= 10: return
            escaped = chunk.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
            print(f'::notice title=Ordered backlog {title} {index}/{len(chunks)}::{escaped}', flush=True)
            emitted += 1


if __name__ == '__main__': main()
