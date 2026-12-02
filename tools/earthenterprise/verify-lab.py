#!/usr/bin/env python3
"""Require measured installation evidence; never turn a staged build into a pass."""
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

SOURCE = '893f6b470673e2bad4cacdd8eec5ad1f179b6249'
BASE = 'ubuntu:16.04@sha256:1f1a2d56de1d604801a9671f301190704c25d604a416f59e03c04f5c6ffee0d6'
CHECKS = (
    'install-fusion', 'install-server', 'rotate-default-admin', 'asset-root',
    'installed-users', 'start-server', 'start-fusion', 'first-readiness',
    'first-manager-rpc', 'first-stop-fusion', 'first-stop-server', 'first-stopped',
    'restart-server', 'restart-fusion', 'second-readiness', 'second-manager-rpc',
    'final-stop-fusion', 'final-stop-server', 'final-stopped',
)
BINARIES = {
    '/opt/google/bin/' + name for name in (
        'gesystemmanager', 'geresourceprovider', 'gequery', 'geconfigureassetroot',
        'fusion', 'postgres',
    )
} | {'/opt/google/gehttpd/bin/gehttpd'}
DIRECTORIES = {'/opt/google', '/var/opt/google', '/gevol/assets', '/gevol/published_dbs'}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(folder, name, limit=16 * 1024**2):
    path = folder / name
    require(path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(folder.resolve()), 'Missing/unsafe evidence: ' + name)
    require(0 < path.stat().st_size <= limit, 'Empty/oversized evidence: ' + name)
    return path.read_text(encoding='utf-8')


def one_object(folder, name):
    rows = json.loads(read(folder, name))
    require(isinstance(rows, list) and len(rows) == 1, 'Expected exactly one Docker object')
    return rows[0]


def validate(folder):
    folder = Path(folder)
    require(read(folder, 'exit-code.txt').strip() == '0', 'Container installation failed')
    require(read(folder, 'upstream-commit.txt').strip() == SOURCE, 'Wrong upstream source')
    image = one_object(folder, 'image-inspect.json')
    image_id = image['Id']
    require(re.fullmatch(r'sha256:[0-9a-f]{64}', image_id), 'Missing image identity')
    require(image['Config']['Labels']['org.opencontainers.image.revision'] == SOURCE, 'Wrong image source label')
    instance = one_object(folder, 'container-inspect.json')
    require(instance['Image'] == image_id, 'Tested container is not the built image')
    require(instance['State']['Status'] == 'exited' and instance['State']['ExitCode'] == 0, 'Container did not exit successfully')
    require(not instance['State'].get('OOMKilled', False), 'Container was OOM-killed')
    host = instance['HostConfig']
    require(host['NetworkMode'] == 'none', 'EOL installation must have no external network')
    require(host.get('ExtraHosts') == ['opengee-lab:127.0.0.1'], 'Only the fixed loopback hostname is allowed')
    require(not host['Privileged'], 'Privileged installation container refused')
    require(host.get('PidMode', '') == '', 'Host/shared PID namespace refused')
    # Docker Engine reports these same capabilities either with or without the
    # canonical CAP_ prefix. Normalize that spelling only, never a superset,
    # duplicate, missing capability or an arbitrary alias/case transformation.
    reported_capabilities = host.get('CapAdd')
    require(type(reported_capabilities) is list and len(reported_capabilities) == 2
            and all(type(cap) is str for cap in reported_capabilities), 'Unexpected added capabilities')
    capabilities = sorted(cap.removeprefix('CAP_') for cap in reported_capabilities)
    require(capabilities == ['DAC_READ_SEARCH', 'SYS_PTRACE'], 'Unexpected added capabilities')
    require(not host.get('Binds') and not instance.get('Mounts'), 'Host mounts refused')
    require(not host.get('PortBindings') and not instance['NetworkSettings'].get('Ports'), 'Published ports refused')
    require(instance['Config']['Hostname'] == 'opengee-lab', 'Unexpected container hostname')
    release = read(folder, 'os-release.txt')
    require(re.search(r'^ID=ubuntu$', release, re.M) and re.search(r'^VERSION_ID="16\.04"$', release, re.M), 'Wrong installed OS')
    versions = [read(folder, name).strip() for name in (
        'installed-version.txt', 'fusion-version.txt', 'server-version.txt',
    )]
    require(len(set(versions)) == 1 and re.match(r'^5\.', versions[0]), 'Installed Fusion/Server versions differ')
    rows = [row.split('\t') for row in read(folder, 'checks.tsv').splitlines()]
    require(rows == [[name, '0'] for name in CHECKS], 'Missing, duplicate, reordered, or failed installation checks')
    checks = []
    for name in CHECKS:
        text = read(folder, 'checks/' + name + '.log')
        checks.append({'name': name, 'exitCode': 0, 'logSha256': hashlib.sha256(text.encode()).hexdigest()})
    require(read(folder, 'unit-runner-exit.txt').strip() == '0', 'Upstream native runner failed')
    xml = read(folder, 'unit-results.xml')
    require('<!DOCTYPE' not in xml.upper() and '<!ENTITY' not in xml.upper(), 'XML entities refused')
    suites_root = ET.fromstring(xml)
    require(suites_root.tag == 'testsuites', 'Wrong native results root')
    suites = list(suites_root)
    require(suites and all(s.tag == 'testsuite' for s in suites), 'No native test suites')
    require(all(int(s.get('failures', '-1')) == 0 for s in suites), 'Native failures reported')
    cases = sum(int(s.get('tests', '0')) for s in suites)
    require(cases > 0, 'No native tests reported')
    native_log = read(folder, 'unit-runner.log')
    require('SUCCEEDED' in native_log and 'FAILED' not in native_log, 'Native runner log is incomplete/failed')
    binaries = json.loads(read(folder, 'installed-binaries.json'))
    require(len(binaries) == len(BINARIES) and {r['path'] for r in binaries} == BINARIES, 'Installed binary manifest incomplete')
    for row in binaries:
        require(type(row['bytes']) is int and row['bytes'] > 0, 'Empty installed binary')
        require(re.fullmatch('[0-9a-f]{64}', row['sha256']), 'Invalid installed binary digest')
    sizes = []
    for row in read(folder, 'installed-sizes.tsv').splitlines():
        path, logical, allocated = row.split('\t')
        require(int(logical) > 0 and int(allocated) > 0, 'Invalid installed directory size')
        sizes.append({'path': path, 'logicalBytes': int(logical), 'allocatedBytes': int(allocated)})
    require(len(sizes) == 4 and {r['path'] for r in sizes} == DIRECTORIES, 'Incomplete size measurements')
    runtime = []
    for phase in ('first-readiness', 'second-readiness'):
        observed = json.loads(read(folder, 'runtime-'+phase+'.json', limit=20000))
        require(observed.get('schema') == 'opengee-runtime-processes/1' and observed.get('phase') == phase, 'Wrong runtime process snapshot')
        processes = observed.get('processes', [])
        names = {'gesystemmanager', 'geresourceprovider'}
        require(len(processes) == 2 and {p.get('name') for p in processes} == names, 'Missing runtime daemon identities')
        for process in processes:
            expected = '/opt/google/bin/'+process['name']
            require(type(process.get('pid')) is int and process['pid'] > 1 and process.get('processExists') is True, 'Daemon process absent')
            require(process.get('rootExecutable') == expected and process.get('expectedExecutable') == expected, 'Daemon proc-exe/path mismatch')
        runtime.append(observed)
    # These are initialization trees, NOT imported USGS data or a built globe.
    return {
        'schema': 'opengee-disposable-install/1',
        'scope': 'Temporary isolated CI container installation and service restart; not a persistent deployment or VM boot.',
        'upstreamCommit': SOURCE, 'baseImage': BASE, 'builtImageId': image_id,
        'installedVersion': versions[0], 'checks': checks,
        'isolation': {
            'networkMode': host['NetworkMode'], 'addedCapabilities': capabilities,
            'dockerReportedAddedCapabilities': reported_capabilities,
            'privileged': host['Privileged'], 'hostMountsPresent': bool(host.get('Binds') or instance.get('Mounts')),
            'publishedPortsPresent': bool(host.get('PortBindings') or instance['NetworkSettings'].get('Ports')),
            'pidMode': host.get('PidMode', ''),
        },
        'nativeTests': {
            'runnerExitCode': 0, 'suites': len(suites), 'reportedCases': cases,
            'failuresReported': 0,
            # Upstream's XML labels Fusion Warning lines as "errors" even if
            # the executable passed; disclose, do not invent a clean count.
            'warningLinesLabelledErrorsByUpstream': sum(int(s.get('errors', '0')) for s in suites),
            'disabledExecutables': re.findall(r'^Running (\S+) \.\.\.\s+DISABLED$', native_log, re.M),
        },
        'installedBinaries': binaries, 'initializedDirectorySizes': sizes,
        'runtimeProcessSnapshots': runtime,
        'fusionInstalledInDisposableLab': True, 'serverInstalledInDisposableLab': True,
        'fusionLiveManagerRpcPassed': True, 'serviceStopRestartPassed': True,
        'httpReadbackPassed': True, 'persistentServerInstalled': False,
        'virtualMachineBootTested': False, 'encryptedGuestDelivered': False,
        'fusionGuiTested': False, 'usgsImportedBytes': 0,
        'builtDatabaseBytes': None, 'publishedDatabaseBytes': None,
        'workflowRunId': os.environ.get('GITHUB_RUN_ID'),
        'repositoryCommit': os.environ.get('GITHUB_SHA'),
    }


def main():
    require(len(sys.argv) == 2, 'Usage: verify-lab.py EVIDENCE_DIRECTORY')
    folder = Path(sys.argv[1])
    # Remove stale success before verification, including failed re-verification.
    receipt = folder / 'receipt.json'
    receipt.unlink(missing_ok=True)
    data = validate(folder)
    receipt.write_text(json.dumps(data, indent=2, sort_keys=True) + '\n')
    print(json.dumps(data, indent=2, sort_keys=True))


if __name__ == '__main__':
    main()
