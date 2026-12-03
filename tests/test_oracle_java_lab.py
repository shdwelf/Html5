"""Synthetic/adversarial lab controls only, never an actual Oracle/Ghidra pass."""
import copy
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('oracle_lab', ROOT/'tools/java-dependencies/oracle.py')
oracle = importlib.util.module_from_spec(spec); spec.loader.exec_module(oracle)


class OracleLabControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name); self.expected = oracle.pin()
        self.sources = {'/src': str(ROOT.resolve()), '/opt/oracle-jdk': str(self.root/'oracle-jdk'),
                        '/opt/ghidra': str(self.root/'ghidra_12.1.4_PUBLIC'),
                        '/input': str(self.root/'inputs'), '/reports': str(self.root/'reports')}

    def staged(self):
        return {'schema': 'oracle-openjdk-staging/1', 'archiveURL': self.expected['archiveURL'],
                'archiveSHA256': self.expected['sha256'], 'archiveBytes': 200000000,
                'toolSHA256': {name: 'a'*64 for name in oracle.TOOLS}, 'javaExecutedDuringStaging': False}

    def jdk(self):
        return {'schema': 'signal-lab-jdk/1', 'distribution': 'oracle-openjdk', 'package': 'jdk',
                'version': '21.0.2+13', 'platform': 'linux-x64', 'archiveSHA256': self.expected['sha256'],
                'archiveBytes': self.staged()['archiveBytes'], 'toolSHA256': self.staged()['toolSHA256'],
                'securityStatus': self.expected['securityStatus'], 'license': self.expected['license'],
                'defaultTemurinReplaced': False, 'archiveChecksumVerified': True, 'fullJdk': True,
                'compilerJarRuntimeRoundtrip': True,
                'tools': {'javac': 'javac 21.0.2', 'jar': 'jar 21.0.2', 'jlink': '21.0.2'},
                'runtime': {'java.vendor': 'Oracle Corporation', 'java.version': '21.0.2',
                            'java.runtime.version': '21.0.2+13-58', 'sun.arch.data.model': '64',
                            'os.arch': 'amd64', 'AES-GCM': 'available'}}

    def inspect(self):
        return [{'Image': 'sha256:'+'b'*64, 'State': {'Status': 'exited', 'ExitCode': 0, 'OOMKilled': False},
                 'Config': {'User': '1001:1001'},
                 'HostConfig': {'NetworkMode': 'none', 'Privileged': False, 'ReadonlyRootfs': True,
                                'CapAdd': None, 'CapDrop': ['ALL'], 'PidMode': '', 'IpcMode': 'private',
                                'SecurityOpt': ['no-new-privileges:true'], 'Memory': 4*1024**3,
                                'NanoCpus': 2000000000, 'PidsLimit': 256},
                 'Mounts': [{'Type': 'bind', 'Source': source, 'Destination': name, 'RW': name == '/reports'}
                            for name, source in self.sources.items()]}]

    def fixture(self):
        for name in ['inputs', 'reports/ghidra']: (self.root/name).mkdir(parents=True)
        stage = self.root/'inputs/oracle-stage.json'; oracle.write_new(stage, self.staged())
        oracle.write_new(self.root/'reports/jdk-dependency.json', self.jdk())
        native = {'schemaVersion': 1, 'ghidraVersion': '12.1.4', 'sha256': oracle.CONTROL_SHA256,
                  'program': 'control.exe', 'language': 'x86:LE:16:Real Mode', 'executableFormat': 'DOS MZ',
                  'instructions': 9, 'functions': 2,
                  'decompilations': [{'name': 'synthetic_control', 'address': '1000:0000', 'completed': True, 'message': ''}]}
        oracle.write_new(self.root/'reports/ghidra/control.exe.ghidra.json', native)
        (self.root/'reports/ghidra/control.exe.c').write_text('/* Ghidra 12.1.4\n * SHA-256: '+oracle.CONTROL_SHA256+'\n */\n/* synthetic_control @ 1000:0000 completed=true */\nvoid synthetic_control(void) { /* Original inert fixture, not native evidence. */ return; }\n')
        inspect = self.root/'inspect.json'; oracle.write_new(inspect, self.inspect())
        return stage, inspect, native

    def test_official_archive_license_and_old_security_boundary_do_not_replace_temurin(self):
        self.assertIn('/GPL/openjdk-21.0.2_linux-x64_bin.tar.gz', self.expected['archiveURL'])
        self.assertEqual(self.expected['license'], 'GPL-2.0-only WITH Classpath-exception-2.0')
        self.assertEqual(self.expected['securityStatus'], 'archived-unmaintained-compatibility-only')
        original = json.loads((ROOT/'tools/sdr/research-pins.json').read_text())['java']
        self.assertEqual(original['distribution'], 'temurin'); self.assertEqual(original['version'], '21.0.13+9')

    def test_redirect_is_refused_not_used_as_an_egress_proxy(self):
        for url in ['https://evil.example/jdk.tar.gz', self.expected['archiveURL']]:
            with self.assertRaises(ValueError): oracle.NoRedirect().redirect_request(None, None, 302, '', {}, url)

    def test_stream_download_is_bounded_and_fixed_sha_gated(self):
        class Response(io.BytesIO):
            headers = {}
        good = b'original synthetic archive bytes'
        expected = {**self.expected, 'sha256': hashlib.sha256(good).hexdigest(), 'maximumArchiveBytes': len(good)}
        for data, succeeds in [(good, True), (good+b'x', False), (good[:-1], False), (b'', False)]:
            path = self.root/'archive.tar.gz'; path.unlink(missing_ok=True)
            with self.subTest(size=len(data)), patch.object(oracle.urllib.request, 'build_opener') as opener:
                opener.return_value.open.return_value = Response(data)
                if succeeds: oracle.fetch_archive(path, expected)
                else:
                    with self.assertRaises(ValueError): oracle.fetch_archive(path, expected)

    def test_staging_uses_bounded_layout_without_executing_java(self):
        buffer = io.BytesIO()
        with tarfile.open(fileobj=buffer, mode='w:gz') as archive:
            item = tarfile.TarInfo(self.expected['archiveRoot']); item.type = tarfile.DIRTYPE; item.mode = 0o755; archive.addfile(item)
            for tool in oracle.TOOLS:
                item = tarfile.TarInfo(self.expected['archiveRoot']+'/bin/'+tool); item.mode = 0o755; item.size = 3
                archive.addfile(item, io.BytesIO(b'not'))
        data = buffer.getvalue()
        synthetic_pin = {**self.expected, 'sha256': hashlib.sha256(data).hexdigest()}
        def download(path, expected): path.write_bytes(data)
        with patch.object(oracle, 'pin', return_value=synthetic_pin), patch.object(oracle, 'fetch_archive', download), patch.object(oracle.jdk, 'probe', side_effect=AssertionError('must never execute while staging')):
            result = oracle.stage(self.root/'jdk', self.root/'stage.json')
        self.assertFalse(result['javaExecutedDuringStaging']); self.assertFalse((self.root/'oracle-compatibility.json').exists())
        self.assertEqual(set(result['toolSHA256']), set(oracle.TOOLS))
        with self.assertRaises(ValueError): oracle.stage(self.root/'jdk', self.root/'other-stage.json')

    def test_jre_wrong_vendor_build_architecture_and_missing_compile_refused(self):
        oracle.validate_jdk(self.jdk(), self.staged(), self.expected)
        for key, value in [('package', 'jre'), ('distribution', 'temurin'), ('version', '21.0.13+9'),
                           ('compilerJarRuntimeRoundtrip', False), ('fullJdk', 1), ('archiveBytes', True),
                           ('defaultTemurinReplaced', True), ('archiveSHA256', '0'*64)]:
            bad = self.jdk(); bad[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError): oracle.validate_jdk(bad, self.staged(), self.expected)
        for key, value in [('java.vendor', 'Eclipse Adoptium'), ('java.version', '21.0.13'),
                           ('java.runtime.version', '21.0.2+12'), ('sun.arch.data.model', '32'),
                           ('os.arch', 'aarch64'), ('AES-GCM', 'unavailable')]:
            bad = self.jdk(); bad['runtime'][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError): oracle.validate_jdk(bad, self.staged(), self.expected)

    def test_incomplete_or_executed_staging_cannot_substitute(self):
        for key, value in [('archiveBytes', 0), ('archiveBytes', self.expected['maximumArchiveBytes']+1),
                           ('archiveBytes', True), ('javaExecutedDuringStaging', True),
                           ('archiveURL', 'https://evil.example/jdk'), ('toolSHA256', {})]:
            bad = self.staged(); bad[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError): oracle.validate_stage(bad, self.expected)

    def test_changed_tools_remove_stale_probe_receipt_before_any_execution(self):
        path = self.root/'stage.json'; oracle.write_new(path, self.staged())
        receipt = self.root/'receipt.json'; receipt.write_text('{"stale":true}')
        with patch.object(oracle.jdk, 'probe', side_effect=AssertionError('must not execute')):
            with self.assertRaises(ValueError): oracle.probe(self.root/'missing-jdk', path, receipt)
        self.assertFalse(receipt.exists())

    def test_exact_network_none_nonroot_caps_and_mounts_are_mandatory(self):
        oracle.isolation(self.inspect(), 0, self.sources)
        canonical = self.inspect(); canonical[0]['HostConfig']['CapDrop'] = ['CAP_ALL']
        oracle.isolation(canonical, 0, self.sources)
        for key, value in [('NetworkMode', 'bridge'), ('Privileged', True), ('CapAdd', ['SYS_PTRACE']),
                           ('CapDrop', []), ('PidMode', 'host'), ('IpcMode', 'host'),
                           ('SecurityOpt', []), ('Memory', 0), ('NanoCpus', 0), ('PidsLimit', 0),
                           ('Devices', ['/dev/kvm']), ('PortBindings', {'80/tcp': []}), ('ReadonlyRootfs', False)]:
            bad = self.inspect(); bad[0]['HostConfig'][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError): oracle.isolation(bad, 0, self.sources)
        for user in ['root', '0:0', '0:1001', '1001:0', '']:
            bad = self.inspect(); bad[0]['Config']['User'] = user
            with self.subTest(user=user), self.assertRaises(ValueError): oracle.isolation(bad, 0, self.sources)
        for change in ['missing', 'writable', 'other-source', 'extra']:
            bad = self.inspect(); mounts = bad[0]['Mounts']
            if change == 'missing': mounts.pop()
            elif change == 'writable': mounts[0]['RW'] = True
            elif change == 'other-source': mounts[0]['Source'] = '/'
            else: mounts.append({'Type': 'bind', 'Source': '/', 'Destination': '/host', 'RW': True})
            with self.subTest(change=change), self.assertRaises(ValueError): oracle.isolation(bad, 0, self.sources)
        for code in (1, 137, True):
            with self.assertRaises(ValueError): oracle.isolation(self.inspect(), code, self.sources)

    def test_final_synthetic_verifier_control_has_truthful_scope(self):
        stage, inspect, _ = self.fixture()
        result = oracle.verify(self.root/'reports', stage, inspect, 'a'*40, '12345678901', 0)
        self.assertEqual(result['ghidra']['completedDecompilations'], 1)
        for key in ['productionRecommended', 'defaultTemurinReplaced', 'firmwareExecuted', 'newFusionInstallation', 'vmBootTested']:
            self.assertIs(result[key], False)

    def test_final_verifier_rejects_incomplete_native_result_and_erases_stale_success(self):
        stage, inspect, native = self.fixture(); path = self.root/'reports/ghidra/control.exe.ghidra.json'
        for key, value in [('sha256', '0'*64), ('ghidraVersion', '12.0'), ('instructions', 0), ('instructions', True),
                           ('functions', True), ('language', 'x86:LE:64:default'), ('decompilations', []),
                           ('program', 'unrelated.exe'), ('executableFormat', 'Raw Binary')]:
            bad = copy.deepcopy(native); bad[key] = value; path.write_text(json.dumps(bad))
            success = self.root/'reports/oracle-compatibility.json'; success.write_text('{"stale":true}')
            with self.subTest(key=key), self.assertRaises(ValueError): oracle.verify(self.root/'reports', stage, inspect, 'a'*40, '12345678901', 0)
            self.assertFalse(success.exists())

    def test_actual_generic_report_c_contract_not_embedded_hackrf_code_is_required(self):
        stage, inspect, native = self.fixture()
        path = self.root/'reports/ghidra/control.exe.c'
        good = path.read_text()
        for value in [good.replace(oracle.CONTROL_SHA256, '0'*64), good.replace('Ghidra 12.1.4', 'Ghidra 12.0'),
                      good.replace('completed=true', 'completed=false'), good.split('void synthetic_control')[0]]:
            path.write_text(value)
            with self.subTest(value=value[-50:]), self.assertRaises(ValueError):
                oracle.verify(self.root/'reports', stage, inspect, 'a'*40, '12345678901', 0)
            self.assertFalse((self.root/'reports/oracle-compatibility.json').exists())
        path.unlink()
        native['decompilations'][0]['code'] = 'An embedded code field belongs to another script, not evidence.'
        (self.root/'reports/ghidra/control.exe.ghidra.json').write_text(json.dumps(native))
        with self.assertRaises(ValueError): oracle.verify(self.root/'reports', stage, inspect, 'a'*40, '12345678901', 0)

    def test_missing_symlink_oversize_and_existing_evidence_refused(self):
        target = self.root/'target.json'; target.write_text('{}')
        symlink = self.root/'link.json'; symlink.symlink_to(target)
        for path in [self.root/'missing.json', symlink]:
            with self.assertRaises(ValueError): oracle.read_json(path)
        with self.assertRaises(ValueError): oracle.read_json(target, 1)
        with self.assertRaises(ValueError): oracle.write_new(target, {})

    def test_ordered_workflow_requires_real_oracle_before_dsl_and_preserves_failures(self):
        workflow = (ROOT/'.github/workflows/oracle-java-vm-backlog.yml').read_text()
        self.assertIn('needs: adversarial-controls', workflow)
        self.assertIn('needs: oracle-compatibility', workflow)
        self.assertIn("github.event_name == 'push'", workflow)
        self.assertIn('set -euo pipefail', workflow)
        self.assertIn('oracle-sdk-host.log', workflow)
        driver = (ROOT/'tools/java-dependencies/run-lab.sh').read_text()
        for required in ['--network none', '--cap-drop ALL', '--read-only', '--user', '--pids-limit 256', '--exit-code "$status"']:
            self.assertIn(required, driver)
        self.assertNotIn('curl |', workflow+driver)

    def test_transport_is_bounded_escaped_and_never_dumps_environment(self):
        import subprocess
        reports = self.root/'reports'; reports.mkdir()
        (reports/'host-driver.log').write_text('x'*20000+'\n::error::synthetic % data\r\n')
        result = subprocess.run(['python3', str(ROOT/'tools/java-dependencies/emit-evidence.py'), 'oracle', str(reports)], text=True, capture_output=True, check=True)
        self.assertLess(len(result.stdout), 5000)
        self.assertIn('No current verified receipt; no acceptance inferred.', result.stdout)
        self.assertIn('%0A::error::synthetic %25 data%0D%0A', result.stdout)
        self.assertTrue(all(line.startswith('::notice title=Ordered backlog ') for line in result.stdout.splitlines()))
        self.assertEqual(len(result.stdout.splitlines()), 2)


if __name__ == '__main__': unittest.main()
