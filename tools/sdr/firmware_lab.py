#!/usr/bin/env python3
"""Checksum-gated official HackRF static lab. No firmware execution or VM claims."""
import argparse
import base64
import hashlib
import io
import json
import math
from pathlib import Path, PurePosixPath
import re
import struct
import tarfile
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
PINS = ROOT / 'tools/sdr/research-pins.json'

def sha256(data):
    return hashlib.sha256(data).hexdigest()

def download(url, limit):
    # URLs are constructed only from the reviewed manifest, never workflow inputs.
    request = urllib.request.Request(url, headers={'User-Agent': 'Html5-SignalLab-static-research/1', 'Accept': 'application/vnd.github+json' if '/api.github.com/' in url else 'application/octet-stream'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                if int(response.headers.get('Content-Length', 0)) > limit:
                    raise ValueError('Download exceeds manifest bound')
                data = response.read(limit + 1)
                if len(data) > limit:
                    raise ValueError('Download exceeds manifest bound')
                return data
        except (OSError, TimeoutError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)

def check_bytes(data, expected):
    if len(data) != expected['bytes'] or sha256(data) != expected['sha256']:
        raise ValueError('Pinned byte count or SHA-256 mismatch')

def extract_firmware(archive, member_suffix):
    """Read one regular file, never extract archive paths or links to disk."""
    selected = None
    declared = 0
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r|xz') as tar:
        for index, member in enumerate(tar):
            declared += member.size
            if index > 10000 or declared > 512 * 1024 * 1024:
                raise ValueError('Archive inventory exceeded bounds')
            path = PurePosixPath(member.name)
            if path.is_absolute() or '..' in path.parts:
                raise ValueError('Unsafe archive member path')
            if member.name == member_suffix or member.name.endswith('/' + member_suffix):
                if selected is not None or not member.isfile() or member.size < 1028 or member.size > 1048576:
                    raise ValueError('Ambiguous or invalid firmware member')
                handle = tar.extractfile(member)
                data = handle.read(1048577)
                if len(data) != member.size:
                    raise ValueError('Firmware member truncated')
                selected = (member.name, data)
    if selected is None:
        raise ValueError('Official HackRF One firmware member not found')
    return selected

def firmware_inventory(data):
    if len(data) < 1028 or len(data) > 1048576:
        raise ValueError('Unexpected firmware size')
    stack, reset = struct.unpack_from('<II', data)
    # LPC4320_M4_memory.ld + linked stack top, shadowed .text VMA starts at zero.
    if not 0x10080000 <= stack <= 0x10088000 or stack % 8 or not reset & 1 or not 0x400 <= (reset & ~1) < len(data):
        raise ValueError('Not the expected LPC4320 little-endian Cortex-M4 shadow/vector layout')
    vectors = []
    for offset in range(4, min(0x400, len(data)), 4):
        value, = struct.unpack_from('<I', data, offset)
        if value & 1 and 0x400 <= (value & ~1) < len(data):
            vectors.append({'index': offset // 4, 'address': value & ~1})
    strings = []
    for match in re.finditer(rb'[\x20-\x7e]{5,200}', data):
        text = match.group().decode('ascii')
        if re.search(r'(?i)(?:\baes\b|chacha|poly1305|sha-?256|sha-?1|\bmd5\b|mbedtls|wolfssl|openssl|encrypt|decrypt|cipher)', text):
            strings.append({'offset': match.start(), 'text': text})
            if len(strings) >= 100:
                break
    signatures = {
        'AES-S-box-prefix': bytes.fromhex('637c777bf26b6fc53001672bfed7ab76'),
        'SHA-256-first-four-K-little-endian': bytes.fromhex('982f8a4291443771cffbc0b5a5dbb5e9'),
    }
    constants = [{'indicator': name, 'offset': data.find(pattern)} for name, pattern in signatures.items() if pattern in data]
    counts = [data.count(i) for i in range(256)]
    entropy = -sum((c / len(data)) * math.log2(c / len(data)) for c in counts if c)
    return {'schema': 'hackrf-firmware-inventory/1', 'sha256': sha256(data), 'bytes': len(data), 'initialStack': stack, 'resetThumb': reset, 'resetAddress': reset & ~1, 'loadBase': 0, 'vectorCandidates': vectors[:100], 'cryptoStringIndicators': strings, 'cryptoConstantIndicators': constants, 'byteEntropyBits': round(entropy, 4), 'scope': 'Static indicators only. Entropy/strings/constants do not prove encryption, recover keys, identify all cryptography, or model M0/USB/RF execution.'}

def prepare(root, pins):
    root.mkdir(parents=True, exist_ok=True)
    reports = root / 'reports'
    reports.mkdir(exist_ok=False)
    inputs = root / 'inputs'
    inputs.mkdir(exist_ok=True)
    source_rows = []
    for item in pins['sourceFiles']:
        url = f"https://api.github.com/repos/{item['repo']}/contents/{item['path']}?ref={item['commit']}"
        response = json.loads(download(url, 2000000))
        if response.get('encoding') != 'base64':
            raise ValueError('Source API did not return explicit base64 bytes')
        data = base64.b64decode(response['content'])
        check_bytes(data, item)
        target = inputs / 'source' / item['repo'] / item['path']
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        source_rows.append({**item, 'verified': True})
    fw = pins['firmware']
    archive = download(f"https://github.com/{fw['repo']}/releases/download/{fw['tag']}/{fw['asset']}", fw['bytes'])
    check_bytes(archive, fw)
    (inputs / 'hackrf-release.tar.xz').write_bytes(archive)
    member_name, data = extract_firmware(archive, fw['memberSuffix'])
    (inputs / 'hackrf_one_usb.bin').write_bytes(data)
    inventory = firmware_inventory(data)
    inventory['release'] = {**fw, 'member': member_name, 'archiveChecksumVerified': True}
    (reports / 'firmware-inventory.json').write_text(json.dumps(inventory, indent=2) + '\n')
    qemu = pins['qemu']
    tree = json.loads(download(f"https://api.github.com/repos/qemu/qemu/git/trees/{qemu['commit']}?recursive=1", 8000000))
    if tree.get('truncated') is not False or len(tree.get('tree', [])) != qemu['treeEntries']:
        raise ValueError('QEMU source inventory incomplete or changed')
    paths = [x['path'] for x in tree['tree']]
    matches = [p for p in paths if re.search(r'(?i)hackrf|lpc43', p)]
    audit = {'schema': 'hackrf-source-review/1', 'files': source_rows, 'qemu': {**qemu, 'observedNamedBoardPathMatches': matches, 'completeTree': True}, 'kiwiCompatibility': 'Uncompressed non-camping IQ only. SND header 7 bytes, then GPS header 10 bytes, then signed 16-bit big-endian I/Q. Never a generic WebSDR audio API.', 'qemuConclusion': 'No named HackRF/LPC43xx board path in this pinned complete tree; Cortex-M4 MPS2 is a different board. No firmware-to-QCOW2 conversion or VM boot performed.'}
    (reports / 'source-review.json').write_text(json.dumps(audit, indent=2) + '\n')
    print(json.dumps({'firmwareBytes': len(data), 'firmwareSHA256': inventory['sha256'], 'resetAddress': hex(inventory['resetAddress']), 'sourceFilesVerified': len(source_rows), 'qemuNamedBoardPathMatches': matches, 'scope': 'Prepared for static Ghidra import, not executed.'}, indent=2))

def verify_report(root, pins):
    reports = root / 'reports'
    (reports / 'receipt.json').unlink(missing_ok=True)  # Failed re-verification cannot retain old success.
    def read(name):
        p = reports / name
        if not p.is_file() or p.stat().st_size > 2000000:
            raise ValueError('Missing/oversize static report: ' + name)
        return json.loads(p.read_text())
    inventory = read('firmware-inventory.json')
    observed = read('hackrf-one.ghidra.json')
    source = read('source-review.json')
    jdk = read('jdk-dependency.json')
    java = pins['java']
    if (jdk.get('schema') != 'signal-lab-jdk/1'
            or any(jdk.get(k) is not True for k in ('archiveChecksumVerified', 'fullJdk', 'compilerJarRuntimeRoundtrip'))
            or any(jdk.get(k) != java[p] for k, p in (('distribution', 'distribution'), ('version', 'version'), ('package', 'package'), ('platform', 'platform'), ('archiveSHA256', 'sha256'), ('archiveBytes', 'bytes')))
            or jdk.get('tools', {}).get('javac') != 'javac '+java['javaVersion']
            or jdk.get('runtime', {}).get('java.vendor') != java['vendor']
            or jdk.get('runtime', {}).get('java.version') != java['javaVersion']
            or jdk.get('runtime', {}).get('java.runtime.version', '').split('-')[0] != java['version']
            or jdk.get('runtime', {}).get('sun.arch.data.model') != '64'):
        raise ValueError('Exact full-JDK checksum/compiler/runtime evidence missing')
    fw = pins['firmware']
    archive_path = root / 'inputs/hackrf-release.tar.xz'
    if not archive_path.is_file() or archive_path.stat().st_size != fw['bytes']:
        raise ValueError('Pinned release archive missing or changed')
    archive = archive_path.read_bytes()
    check_bytes(archive, fw)
    _, official = extract_firmware(archive, fw['memberSuffix'])
    input_path = root / 'inputs/hackrf_one_usb.bin'
    if not input_path.is_file() or input_path.stat().st_size != len(official) or input_path.read_bytes() != official:
        raise ValueError('Ghidra input does not match checksum-gated official archive member')
    fresh = firmware_inventory(official)
    if any(inventory.get(k) != v for k, v in fresh.items()):
        raise ValueError('Firmware inventory does not match actual official bytes')
    if source.get('files') != [{**item, 'verified': True} for item in pins['sourceFiles']]:
        raise ValueError('Source report is not the exact pinned inventory')
    for item in pins['sourceFiles']:
        p = root / 'inputs/source' / item['repo'] / item['path']
        if not p.is_file() or p.stat().st_size != item['bytes']:
            raise ValueError('Pinned source file missing or changed')
        check_bytes(p.read_bytes(), item)
    if inventory.get('release', {}).get('sha256') != pins['firmware']['sha256'] or inventory.get('release', {}).get('archiveChecksumVerified') is not True:
        raise ValueError('Official archive checksum evidence missing')
    if observed.get('schema') != 'hackrf-ghidra-static/1' or observed.get('scriptCompleted') is not True or observed.get('sha256', '').lower() != inventory['sha256'] or observed.get('instructions', 0) < 100 or observed.get('resetAddress') != inventory['resetAddress'] or observed.get('loadBase') != 0 or observed.get('language') != pins['firmware']['processor'] or observed.get('ghidraVersion') != pins['ghidra']['version']:
        raise ValueError('Ghidra digest, disassembly, architecture, version or vector evidence invalid')
    decompiled = [f for f in observed.get('decompilations', []) if f.get('completed') is True and len(f.get('code', '')) > 30]
    if not decompiled or not any(f.get('address') == inventory['resetAddress'] for f in decompiled):
        raise ValueError('Reset-handler decompilation evidence missing')
    if source.get('qemu', {}).get('completeTree') is not True or source['qemu'].get('commit') != pins['qemu']['commit'] or len(source.get('files', [])) != len(pins['sourceFiles']) or any(f.get('verified') is not True for f in source['files']):
        raise ValueError('Pinned source-review evidence incomplete')
    machines = reports / 'qemu-machines.txt'
    version = reports / 'qemu-version.txt'
    if not machines.is_file() or not version.is_file() or machines.stat().st_size > 100000 or 'mps2-an386' not in machines.read_text() or 'QEMU' not in version.read_text():
        raise ValueError('Real QEMU machine/version readback missing')
    receipt = {'schema': 'hackrf-static-analysis/1', 'firmwareSHA256': inventory['sha256'], 'officialArchiveSHA256': pins['firmware']['sha256'], 'ghidraVersion': observed['ghidraVersion'], 'jdk': {k: jdk[k] for k in ('distribution', 'version', 'archiveSHA256', 'compilerJarRuntimeRoundtrip')}, 'instructions': observed['instructions'], 'functions': observed['functions'], 'completedDecompilations': len(decompiled), 'qemuMachineNameMatches': [line for line in machines.read_text().splitlines() if re.search(r'(?i)hackrf|lpc43', line)], 'firmwareExecution': False, 'qemuHackRFVM': False, 'usbEmulation': False, 'radioDecryption': False, 'scope': 'Real static Ghidra import/disassembly/decompiler and QEMU inventory only. No inference of safe/encrypted firmware or recovered keys from indicator absence.'}
    (reports / 'receipt.json').write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps(receipt, indent=2))
    return receipt

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('action', choices=['prepare', 'verify'])
    p.add_argument('--root', type=Path, required=True)
    args = p.parse_args()
    pins = json.loads(PINS.read_text())
    if pins['schema'] != 'signal-lab-research/1':
        raise ValueError('Unsupported source manifest')
    (prepare if args.action == 'prepare' else verify_report)(args.root.resolve(), pins)

if __name__ == '__main__':
    main()
