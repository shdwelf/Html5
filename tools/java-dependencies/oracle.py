#!/usr/bin/env python3
"""Stage the pinned Oracle OpenJDK without execution; probe only in the lab.

The archived build is intentionally NOT the default or a security upgrade.
Only the independent verify action writes the final compatibility receipt.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
PINS = Path(__file__).with_name('oracle-openjdk.json')
SPEC = importlib.util.spec_from_file_location('shared_jdk_bounds', ROOT/'tools/sdr/jdk.py')
jdk = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(jdk)
CONTROL_SHA256 = '35ff0d98f100f951e95b5a4961426f1d7bec7e97504efa28198d6bbd74ae4fcb'
TOOLS = ('java', 'javac', 'jar', 'jlink')


def pin():
    value = json.loads(PINS.read_text())
    if (value['schema'] != 'oracle-openjdk-compatibility-pin/1'
            or value['distribution'] != 'oracle-openjdk' or value['package'] != 'jdk'
            or value['archiveURL'] != 'https://download.java.net/java/GA/jdk21.0.2/f2283984656d49d69e91c558476027ac/13/GPL/openjdk-21.0.2_linux-x64_bin.tar.gz'
            or value['version'] != '21.0.2+13' or value['vendor'] != 'Oracle Corporation'
            or value['securityStatus'] != 'archived-unmaintained-compatibility-only'
            or value['defaultTemurinReplaced'] is not False):
        raise ValueError('Unsupported reviewed Oracle compatibility pin')
    return value


def digest(path):
    result = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b''):
            result.update(chunk)
    return result.hexdigest()


def read_json(path, maximum=100000):
    if not path.is_file() or path.is_symlink() or not 0 < path.stat().st_size <= maximum:
        raise ValueError('Missing/unsafe/bounded evidence file: '+path.name)
    return json.loads(path.read_text())


def write_new(path, value):
    if path.exists() or path.is_symlink():
        raise ValueError('Refusing stale output: '+path.name)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('x') as stream:
        stream.write(json.dumps(value, indent=2)+'\n')


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError('Pinned Oracle download redirects are not accepted')


def fetch_archive(path, expected):
    request = urllib.request.Request(expected['archiveURL'], headers={'User-Agent': 'Html5-Oracle-OpenJDK-compatibility/1'})
    with urllib.request.build_opener(NoRedirect).open(request, timeout=120) as response, path.open('xb') as stream:
        if int(response.headers.get('Content-Length', 0)) > expected['maximumArchiveBytes']:
            raise ValueError('Oracle archive exceeds byte bound')
        count = 0
        while chunk := response.read(1024*1024):
            count += len(chunk)
            if count > expected['maximumArchiveBytes']:
                raise ValueError('Oracle archive exceeds byte bound')
            stream.write(chunk)
    if not path.stat().st_size or digest(path) != expected['sha256']:
        raise ValueError('Oracle archive pinned SHA-256 mismatch')


def tool_hashes(home):
    result = {}
    for name in TOOLS:
        tool = home/'bin'/name
        if not tool.is_file() or not tool.resolve().is_relative_to(home.resolve()) or not os.access(tool, os.X_OK):
            raise ValueError('Full JDK executable missing or escapes home: '+name)
        result[name] = digest(tool)
    return result


def validate_stage(value, expected):
    if (value.get('schema') != 'oracle-openjdk-staging/1'
            or value.get('archiveURL') != expected['archiveURL']
            or value.get('archiveSHA256') != expected['sha256']
            or type(value.get('archiveBytes')) is not int
            or not 0 < value['archiveBytes'] <= expected['maximumArchiveBytes']
            or value.get('javaExecutedDuringStaging') is not False
            or set(value.get('toolSHA256', {})) != set(TOOLS)
            or any(not isinstance(v, str) or not re.fullmatch('[a-f0-9]{64}', v) for v in value['toolSHA256'].values())):
        raise ValueError('Oracle staging provenance mismatch')


def stage(home, evidence):
    expected = pin()
    if home.exists() or home.is_symlink() or evidence.exists() or evidence.is_symlink():
        raise ValueError('Use fresh Oracle home and evidence; existing installations are not replaced')
    home.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='oracle-openjdk-stage-', dir=home.parent) as folder:
        work = Path(folder); archive = work/'jdk.tar.gz'
        fetch_archive(archive, expected)
        # Match fixed release-channel bytes; this is not an independent signature.
        # The archive's actual measured length is recorded, not invented from "195M".
        # Oracle's tar may omit a separate directory entry for the root; every
        # member must still have the exact root, and all other bounds are unchanged.
        layout = jdk.archive_layout(archive, expected['archiveRoot'], allow_implicit_root=True)
        print('Verified Oracle archive layout: '+json.dumps(layout), flush=True)
        extracted = work/'extracted'; extracted.mkdir()
        subprocess.run(['tar', '--extract', '--gzip', '--file', str(archive), '--directory', str(extracted),
                        '--no-same-owner', '--no-same-permissions', '--keep-old-files'], check=True, timeout=120)
        source = extracted/expected['archiveRoot']
        value = {'schema': 'oracle-openjdk-staging/1', 'archiveURL': expected['archiveURL'],
                 'archiveSHA256': digest(archive), 'archiveBytes': archive.stat().st_size,
                 'toolSHA256': tool_hashes(source), 'javaExecutedDuringStaging': False, 'archiveLayout': layout}
        validate_stage(value, expected)
        shutil.move(str(source), str(home))
    write_new(evidence, value)
    return value


def probe(home, stage_file, receipt):
    if receipt.is_symlink():
        raise ValueError('Non-symlink receipt required')
    receipt.unlink(missing_ok=True)
    expected = pin(); staged = read_json(stage_file)
    validate_stage(staged, expected)
    if tool_hashes(home) != staged['toolSHA256']:
        raise ValueError('Staged JDK tools changed before isolated execution')
    with tempfile.TemporaryDirectory(prefix='oracle-jdk-control-') as folder:
        result = jdk.probe(home, {**expected, 'bytes': staged['archiveBytes']}, Path(folder))
    result.update({'securityStatus': expected['securityStatus'], 'license': expected['license'],
                   'defaultTemurinReplaced': False, 'toolSHA256': staged['toolSHA256']})
    write_new(receipt, result)
    return result


def validate_jdk(value, staged, expected):
    validate_stage(staged, expected)
    fields = {'schema': 'signal-lab-jdk/1', 'distribution': 'oracle-openjdk', 'package': 'jdk',
              'version': expected['version'], 'platform': 'linux-x64', 'archiveSHA256': expected['sha256'],
              'archiveBytes': staged['archiveBytes'], 'toolSHA256': staged['toolSHA256'],
              'securityStatus': expected['securityStatus'], 'license': expected['license'],
              'defaultTemurinReplaced': False, 'archiveChecksumVerified': True, 'fullJdk': True,
              'compilerJarRuntimeRoundtrip': True}
    if any(value.get(k) != v or type(value.get(k)) is not type(v) for k, v in fields.items()):
        raise ValueError('Oracle JDK compiler/receipt identity mismatch')
    runtime = value.get('runtime', {})
    if (runtime.get('java.vendor') != expected['vendor'] or runtime.get('java.version') != expected['javaVersion']
            or runtime.get('java.runtime.version', '').split('-')[0] != expected['version']
            or runtime.get('sun.arch.data.model') != '64' or runtime.get('os.arch') not in ('amd64', 'x86_64')
            or runtime.get('AES-GCM') != 'available'
            or value.get('tools') != {'javac': 'javac 21.0.2', 'jar': 'jar 21.0.2', 'jlink': '21.0.2'}):
        raise ValueError('Oracle runtime/vendor/architecture mismatch')


def isolation(inspect, exit_code, sources):
    if not isinstance(inspect, list) or len(inspect) != 1:
        raise ValueError('Expected exactly one inspected lab container')
    row = inspect[0]; host = row.get('HostConfig', {}); config = row.get('Config', {}); state = row.get('State', {})
    mounts = row.get('Mounts', [])
    binds = [m for m in mounts if m.get('Type') == 'bind']
    other = [m for m in mounts if m.get('Type') != 'bind']
    approved = {'/src': False, '/opt/oracle-jdk': False, '/opt/ghidra': False, '/input': False, '/reports': True}
    if (type(exit_code) is not int or exit_code != 0 or state.get('Status') != 'exited' or state.get('ExitCode') != 0
            or state.get('OOMKilled') is not False or host.get('NetworkMode') != 'none'
            or host.get('Privileged') is not False or host.get('ReadonlyRootfs') is not True
            or host.get('CapAdd') not in (None, []) or host.get('CapDrop') not in (['ALL'], ['CAP_ALL'])
            or host.get('PidMode') != '' or host.get('IpcMode') == 'host'
            or host.get('Devices') or host.get('PortBindings') or config.get('ExposedPorts')
            or host.get('Memory') != 4*1024**3 or host.get('NanoCpus') != 2000000000 or host.get('PidsLimit') != 256
            or not re.fullmatch(r'[1-9][0-9]*:[1-9][0-9]*', config.get('User', ''))
            or 'no-new-privileges:true' not in host.get('SecurityOpt', [])
            or len(binds) != len(approved)
            or {m.get('Destination'): m.get('RW') for m in binds} != approved
            or {m.get('Destination'): m.get('Source') for m in binds} != sources
            or not re.fullmatch('sha256:[a-f0-9]{64}', row.get('Image', ''))
            or len(other) > 1 or any(m.get('Type') != 'tmpfs' or m.get('Destination') != '/tmp' for m in other)):
        raise ValueError('Oracle lab isolation or original container exit rejected')
    return {'networkMode': 'none', 'nonRootUser': config['User'], 'readOnlyRoot': True,
            'addedCapabilities': [], 'droppedCapabilities': ['ALL'], 'privileged': False,
            'hostPIDNamespace': False, 'publishedPorts': False,
            'readOnlyInputMounts': 4, 'writableReportMounts': 1,
            'containerImageID': row['Image'], 'bindSources': sources}


def verify(reports, stage_file, inspect_file, head, run_id, exit_code):
    receipt = reports/'oracle-compatibility.json'
    if receipt.is_symlink():
        raise ValueError('Non-symlink receipt required')
    receipt.unlink(missing_ok=True)
    if not re.fullmatch('[a-f0-9]{40}', head) or not re.fullmatch('[0-9]{1,20}', run_id):
        raise ValueError('Exact repository commit and original workflow run are required')
    expected = pin(); staged = read_json(stage_file); observed = read_json(reports/'jdk-dependency.json')
    validate_jdk(observed, staged, expected)
    native = read_json(reports/'ghidra/control.exe.ghidra.json', 1000000)
    # GenericProgramReport has metadata in JSON, with the actual C in a separate
    # file. Do not reuse the HackRF script's embedded-`code` JSON contract.
    c_file = reports/'ghidra/control.exe.c'
    if not c_file.is_file() or c_file.is_symlink() or not 0 < c_file.stat().st_size <= 1000000:
        raise ValueError('Missing/unsafe/bounded decompiler C evidence')
    decompiled = c_file.read_text()
    completed = []
    for row in native.get('decompilations', []):
        marker = f"/* {row.get('name')} @ {row.get('address')} completed=true */"
        if row.get('completed') is True and marker in decompiled:
            body = decompiled.split(marker, 1)[1].split('\n/* ', 1)[0].strip()
            if len(body) > 30 and '{' in body and '}' in body:
                completed.append(row)
    if (f'/* Ghidra 12.1.4' not in decompiled or CONTROL_SHA256 not in decompiled
            or len(native.get('decompilations', [])) > 48):
        raise ValueError('Native C output identity/limit rejected')
    if (native.get('schemaVersion') != 1 or native.get('ghidraVersion') != '12.1.4' or native.get('sha256', '').lower() != CONTROL_SHA256
            or native.get('program') != 'control.exe' or not native.get('language', '').startswith('x86:LE:16:')
            or 'MZ' not in native.get('executableFormat', '').upper()
            or type(native.get('instructions')) is not int or not 4 <= native['instructions'] <= 200000
            or type(native.get('functions')) is not int or native['functions'] < 1 or not completed):
        raise ValueError('Actual original-control Ghidra import/decompiler evidence rejected')
    lab = stage_file.parent.parent
    sources = {'/src': str(ROOT.resolve()), '/opt/oracle-jdk': str((lab/'oracle-jdk').resolve()),
               '/opt/ghidra': str((lab/'ghidra_12.1.4_PUBLIC').resolve()),
               '/input': str(stage_file.parent.resolve()), '/reports': str(reports.resolve())}
    isolated = isolation(read_json(inspect_file), exit_code, sources)
    result = {'schema': 'oracle-openjdk-compatibility/1', 'repository': 'shdwelf/Html5',
              'repositoryCommit': head, 'workflowRunId': run_id,
              'jdk': {k: observed[k] for k in ('distribution', 'version', 'archiveSHA256', 'archiveBytes', 'compilerJarRuntimeRoundtrip', 'runtime')},
              'ghidra': {'version': native['ghidraVersion'], 'inputSHA256': CONTROL_SHA256,
                         'instructions': native['instructions'], 'functions': native['functions'],
                         'completedDecompilations': len(completed), 'input': 'original CC0 synthetic MZ only'},
              'isolation': isolated, 'license': expected['license'], 'securityStatus': expected['securityStatus'],
              'evidenceSHA256': {'stage': digest(stage_file), 'jdk': digest(reports/'jdk-dependency.json'),
                                 'native': digest(reports/'ghidra/control.exe.ghidra.json'),
                                 'decompiledC': digest(c_file), 'containerInspect': digest(inspect_file)},
              'defaultTemurinReplaced': False, 'productionRecommended': False,
              'firmwareExecuted': False, 'newFusionInstallation': False, 'vmBootTested': False,
              'scope': 'Actual isolated Oracle OpenJDK compiler/JAR/runtime plus Ghidra compatibility only. No unrelated OpenSDK, current security baseline or persistent deployment.'}
    write_new(receipt, result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest='action', required=True)
    s = actions.add_parser('stage'); s.add_argument('--home', type=Path, required=True); s.add_argument('--stage', type=Path, required=True)
    p = actions.add_parser('probe'); p.add_argument('--home', type=Path, required=True); p.add_argument('--stage', type=Path, required=True); p.add_argument('--receipt', type=Path, required=True)
    v = actions.add_parser('verify'); v.add_argument('--reports', type=Path, required=True); v.add_argument('--stage', type=Path, required=True); v.add_argument('--inspect', type=Path, required=True); v.add_argument('--head', required=True); v.add_argument('--run', required=True); v.add_argument('--exit-code', type=int, required=True)
    args = parser.parse_args()
    if args.action == 'stage': value = stage(args.home.absolute(), args.stage.absolute())
    elif args.action == 'probe': value = probe(args.home.absolute(), args.stage.absolute(), args.receipt.absolute())
    else: value = verify(args.reports.absolute(), args.stage.absolute(), args.inspect.absolute(), args.head, args.run, args.exit_code)
    print(json.dumps(value, indent=2))


if __name__ == '__main__':
    main()
