#!/usr/bin/env python3
"""Expose only bounded, non-secret lab logs through GitHub check annotations."""
import argparse
import importlib.util
import json
from pathlib import Path

# GitHub retains at most ten notice annotations from one step. Prefer actual
# runtime failures/status over a long, already-successful compiler/test tail.
NAMES = (
    'host-exit-code.txt', 'verification.log', 'exit-code.txt', 'checks.tsv', 'runtime-pre-cleanup.json',
    'gesystemmanager.log.tail.txt', 'geresourceprovider.log.tail.txt',
    'receipt.json', 'error_log.tail.txt', 'installation.log', 'container.log', 'build-tail.log',
    'unit-runner.log',
)
MAX_ANNOTATIONS = 10



def escape(text):
    return text.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')


def recheck(folder):
    """Explain this verifier's first rejection; do not write or accept a receipt."""
    spec = importlib.util.spec_from_file_location('gee_lab_diagnostic_verifier', Path(__file__).with_name('verify-lab.py'))
    verifier = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(verifier)
    result = {'diagnosticOnly': True,
              'scope': 'Read-only recheck of prior evidence, not another installation or a change to the original job conclusion.'}
    try:
        verifier.validate(folder)
        result['evidenceRevalidated'] = True
    except Exception as error:
        result.update(evidenceRevalidated=False, errorType=type(error).__name__, firstRejection=str(error)[:1600])
    # Only the specific isolation fields under review, never Config.Env/keys,
    # arbitrary Docker inspect text, credentials or an environment dump.
    try:
        instance = verifier.one_object(folder, 'container-inspect.json')
        host = instance['HostConfig']
        def bounded(value):
            if value is None or type(value) is bool:
                return value
            if isinstance(value, str):
                return value[:96]
            if isinstance(value, list):
                return [row[:96] if isinstance(row, str) else type(row).__name__ for row in value[:4]]
            return type(value).__name__
        result['observedIsolation'] = {key: bounded(host.get(key)) for key in ('NetworkMode', 'ExtraHosts', 'CapAdd', 'PidMode', 'Privileged')}
        result['observedIsolation'].update(mountsPresent=bool(instance.get('Mounts')), bindsPresent=bool(host.get('Binds')),
                                          portsPresent=bool(host.get('PortBindings') or instance['NetworkSettings'].get('Ports')))
    except (ValueError, KeyError, TypeError, OSError):
        result['observedIsolation'] = 'Known inspect evidence absent or invalid.'
    return json.dumps(result, sort_keys=True)


def emit(folder, recheck_prior=False):
    folder = Path(folder)
    emitted = 0
    if recheck_prior:
        print('::notice title=Open GEE lab read-only evidence recheck::' + escape(recheck(folder)), flush=True)
        emitted += 1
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('evidence_directory', type=Path)
    parser.add_argument('--recheck', action='store_true', help='Explain prior evidence rejection without writing a receipt')
    args = parser.parse_args()
    emit(args.evidence_directory, recheck_prior=args.recheck)
