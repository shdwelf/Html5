#!/usr/bin/env python3
"""Expose only bounded, non-secret lab logs through GitHub check annotations."""
from pathlib import Path
import sys

NAMES = (
    'build-tail.log', 'installation.log', 'container.log', 'host-exit-code.txt',
    'exit-code.txt', 'receipt.json', 'unit-runner.log',
)


def escape(text):
    return text.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')


def emit(folder):
    folder = Path(folder)
    # No glob of configuration/credential files; never publish .htpasswd,
    # environment dumps, container filesystem archives, or arbitrary artifacts.
    for name in NAMES:
        path = folder / name
        if not path.is_file() or path.is_symlink():
            continue
        with path.open('rb') as handle:
            handle.seek(max(0, path.stat().st_size - 12000))
            text = handle.read(12000).decode('utf-8', errors='replace')
        # Check annotations can be truncated to 4096 characters by the API.
        # Emit ordered smaller chunks so the final error/receipt is preserved.
        chunks = [text[i:i + 3000] for i in range(0, len(text), 3000)] or ['']
        for index, chunk in enumerate(chunks, 1):
            title = 'Open GEE lab ' + name + ' part ' + str(index) + '/' + str(len(chunks))
            print('::notice title=' + title + '::' + escape(chunk), flush=True)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: emit-lab-diagnostics.py EVIDENCE_DIRECTORY')
    emit(sys.argv[1])
