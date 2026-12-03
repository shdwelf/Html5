#!/usr/bin/env python3
"""Install only the manifest-pinned full Temurin JDK; prove compile/JAR/runtime."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import platform
import posixpath
import shutil
import subprocess
import tarfile
import tempfile
import urllib.parse
import urllib.request

PINS = Path(__file__).resolve().with_name('research-pins.json')
CONTROL = '''import javax.crypto.Cipher;
public final class SignalLabJdkControl {
    public static void main(String[] args) throws Exception {
        for (String key : new String[] {"java.version", "java.runtime.version", "java.vendor", "os.arch", "sun.arch.data.model"})
            System.out.println(key + "=" + System.getProperty(key));
        Cipher.getInstance("AES/GCM/NoPadding");
        System.out.println("AES-GCM=available");
    }
}
'''


def verify_archive(path, pin):
    if not path.is_file() or path.is_symlink() or path.stat().st_size != pin['bytes']:
        raise ValueError('JDK archive byte count mismatch')
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for chunk in iter(lambda: source.read(1024*1024), b''):
            digest.update(chunk)
    if digest.hexdigest() != pin['sha256']:
        raise ValueError('JDK archive SHA-256 mismatch')


def archive_layout(path, root, *, allow_implicit_root=False):
    """Bound layout; Temurin still requires an explicit root by default."""
    names, links = set(), set()
    total = 0
    with tarfile.open(path, 'r:gz') as archive:
        for index, member in enumerate(archive):
            name = PurePosixPath(member.name)
            if (index >= 20000 or name.is_absolute() or '..' in name.parts
                    or not name.parts or name.parts[0] != root or '\\' in member.name):
                raise ValueError('Unsafe/out-of-root JDK archive member')
            canonical = str(name)
            if canonical in names:
                raise ValueError('Duplicate JDK archive member')
            names.add(canonical)
            total += member.size
            if member.size < 0 or member.size > 256*1024**2 or total > 1024**3:
                raise ValueError('Expanded JDK archive exceeds bounds')
            if member.issym() or member.islnk():
                if '\\' in member.linkname or PurePosixPath(member.linkname).is_absolute():
                    raise ValueError('Absolute/unsafe JDK link')
                target = posixpath.normpath(posixpath.join(str(name.parent), member.linkname) if member.issym() else member.linkname)
                if PurePosixPath(target).parts[:1] != (root,):
                    raise ValueError('JDK link escapes archive root')
                links.add(canonical)
            elif not member.isfile() and not member.isdir():
                raise ValueError('Special JDK archive member refused')
    tools = {tool: root+'/bin/'+tool in names for tool in ('java', 'javac', 'jar', 'jlink')}
    if (root not in names and not allow_implicit_root) or not all(tools.values()):
        raise ValueError('Archive is not the expected full JDK: '+json.dumps({'explicitRootPresent': root in names, 'toolsPresent': tools}))
    if any(str(parent) in links for name in names for parent in PurePosixPath(name).parents):
        raise ValueError('JDK archive writes through a link')
    return {'expectedRoot': root, 'explicitRootPresent': root in names, 'members': len(names),
            'expandedBytes': total, 'toolsPresent': tools}


def fetch(path, pin):
    url = f"https://github.com/{pin['repo']}/releases/download/{urllib.parse.quote(pin['tag'], safe='')}/{pin['asset']}"
    request = urllib.request.Request(url, headers={'User-Agent': 'Html5-SignalLab-JDK/1'})
    with urllib.request.urlopen(request, timeout=120) as response, path.open('xb') as output:
        if int(response.headers.get('Content-Length', 0)) > pin['bytes']:
            raise ValueError('JDK download exceeds manifest size')
        count = 0
        while chunk := response.read(1024*1024):
            count += len(chunk)
            if count > pin['bytes']:
                raise ValueError('JDK download exceeds manifest size')
            output.write(chunk)
    verify_archive(path, pin)


def command(argv, cwd=None):
    result = subprocess.run([str(x) for x in argv], cwd=cwd, capture_output=True, text=True, timeout=60, check=True)
    if len(result.stdout) + len(result.stderr) > 16000:
        raise ValueError('Unexpectedly large JDK control output')
    return (result.stdout + result.stderr).strip()


def probe(home, pin, work):
    for name in ('java', 'javac', 'jar', 'jlink'):
        tool = home/'bin'/name
        if not tool.is_file() or not tool.resolve().is_relative_to(home.resolve()) or not os.access(tool, os.X_OK):
            raise ValueError('Full executable JDK tool missing: '+name)
    versions = {name: command([home/'bin'/name, '--version']) for name in ('javac', 'jar', 'jlink')}
    if versions['javac'] != 'javac '+pin['javaVersion']:
        raise ValueError('Wrong javac version; JRE-only is not supported')
    control = work/'control'
    control.mkdir()
    (control/'SignalLabJdkControl.java').write_text(CONTROL)
    command([home/'bin/javac', '--release', '21', control/'SignalLabJdkControl.java'])
    command([home/'bin/jar', '--create', '--file', control/'control.jar', '-C', control, 'SignalLabJdkControl.class'])
    output = command([home/'bin/java', '-Djava.awt.headless=true', '-cp', control/'control.jar', 'SignalLabJdkControl'])
    observed = dict(line.split('=', 1) for line in output.splitlines() if '=' in line)
    if (observed.get('java.version') != pin['javaVersion']
            or observed.get('java.runtime.version', '').split('-')[0] != pin['version']
            or observed.get('java.vendor') != pin['vendor']
            or observed.get('sun.arch.data.model') != '64'
            or observed.get('os.arch') not in ('amd64', 'x86_64')
            or observed.get('AES-GCM') != 'available'):
        raise ValueError('JDK runtime/vendor/architecture/control mismatch')
    return {'schema': 'signal-lab-jdk/1', 'distribution': pin['distribution'], 'package': 'jdk',
            'version': pin['version'], 'platform': pin['platform'], 'archiveSHA256': pin['sha256'],
            'archiveBytes': pin['bytes'], 'archiveChecksumVerified': True, 'fullJdk': True,
            'compilerJarRuntimeRoundtrip': True, 'tools': versions, 'runtime': observed,
            'scope': 'Verified release-channel archive plus actual original Java compile/JAR/runtime control. Not Ghidra, firmware execution or Fusion installation evidence.'}


def install(destination, receipt, pin):
    if receipt.is_symlink():
        raise ValueError('Use a non-symlink JDK receipt')
    receipt.unlink(missing_ok=True) # No stale success after a failed download/control.
    if platform.system() != 'Linux' or platform.machine() not in ('x86_64', 'amd64'):
        raise ValueError('Pinned JDK supports Linux x64 only')
    if destination.exists() or destination.is_symlink():
        raise ValueError('Use a fresh JDK destination; existing installations are not replaced')
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='signal-lab-jdk-', dir=destination.parent) as temp:
        work = Path(temp)
        archive = work/'jdk.tar.gz'
        fetch(archive, pin)
        archive_layout(archive, pin['archiveRoot'])
        extracted = work/'extracted'
        extracted.mkdir()
        # Only after exact size/hash and bounded path/type/link validation.
        subprocess.run(['tar', '--extract', '--gzip', '--file', str(archive), '--directory', str(extracted),
                        '--no-same-owner', '--no-same-permissions', '--keep-old-files'], check=True, timeout=120)
        home = extracted/pin['archiveRoot']
        result = probe(home, pin, work)
        shutil.move(str(home), str(destination))
    receipt.parent.mkdir(parents=True, exist_ok=True)
    receipt.write_text(json.dumps(result, indent=2)+'\n')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destination', type=Path, required=True)
    parser.add_argument('--receipt', type=Path, required=True)
    args = parser.parse_args()
    pins = json.loads(PINS.read_text())
    if pins['schema'] != 'signal-lab-research/1' or pins['java']['distribution'] != 'temurin' or pins['java']['package'] != 'jdk':
        raise ValueError('Unsupported reviewed JDK manifest')
    print(json.dumps(install(args.destination.absolute(), args.receipt.absolute(), pins['java']), indent=2))


if __name__ == '__main__':
    main()
