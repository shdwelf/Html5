#!/usr/bin/env python3
"""Expose only bounded, non-secret lab logs through GitHub check annotations."""
from pathlib import Path
import sys

# GitHub retains at most ten notice annotations from one step. Prefer actual
# runtime failures/status over a long, already-successful compiler/test tail.
NAMES = (
    'host-exit-code.txt', 'exit-code.txt', 'checks.tsv', 'runtime-pre-cleanup.json',
    'gesystemmanager.log.tail.txt', 'geresourceprovider.log.tail.txt',
    'receipt.json', 'error_log.tail.txt', 'installation.log', 'container.log', 'build-tail.log',
    'unit-runner.log',
)
MAX_ANNOTATIONS = 10



def escape(text):
    return text.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')


def emit(folder):
    folder = Path(folder)
    emitted = 0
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
            if emitted >= MAX_ANNOTATIONS:
                return
            emitted += 1
            title = 'Open GEE lab ' + name + ' part ' + str(index) + '/' + str(len(chunks))
            print('::notice title=' + title + '::' + escape(chunk), flush=True)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: emit-lab-diagnostics.py EVIDENCE_DIRECTORY')
    emit(sys.argv[1])
