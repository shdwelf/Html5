"""Synthetic evidence controls only; these do not claim a real GEE installation."""
import copy
import importlib.util
import contextlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('gee_lab', ROOT / 'tools/earthenterprise/verify-lab.py')
lab = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lab)


def fixture(folder):
    """Entirely invented validator inputs, confined to unittest temporary dirs."""
    image_id = 'sha256:' + '1' * 64
    files = {
        'exit-code.txt': '0\n', 'upstream-commit.txt': lab.SOURCE + '\n',
        'os-release.txt': 'ID=ubuntu\nVERSION_ID="16.04"\n',
        'installed-version.txt': '5.3.9.synthetic-test\n',
        'fusion-version.txt': '5.3.9.synthetic-test\n',
        'server-version.txt': '5.3.9.synthetic-test\n',
        'checks.tsv': ''.join(name + '\t0\n' for name in lab.CHECKS),
        'unit-runner-exit.txt': '0\n',
        'unit-results.xml': '<testsuites><testsuite name="synthetic" tests="1" failures="0" errors="2" /></testsuites>',
        'unit-runner.log': 'Running synthetic_test ... SUCCEEDED\nRunning original_disabled_test ... DISABLED\n',
        'installed-sizes.tsv': ''.join(path + '\t4096\t4096\n' for path in sorted(lab.DIRECTORIES)),
        'installed-binaries.json': json.dumps([
            {'path': path, 'bytes': 1234, 'sha256': '2' * 64} for path in sorted(lab.BINARIES)
        ]),
        'image-inspect.json': json.dumps([{
            'Id': image_id, 'Config': {'Labels': {'org.opencontainers.image.revision': lab.SOURCE}},
        }]),
        'container-inspect.json': json.dumps([{
            'Image': image_id, 'State': {'Status': 'exited', 'ExitCode': 0, 'OOMKilled': False},
            'Config': {'Hostname': 'opengee-lab'}, 'Mounts': [],
            'NetworkSettings': {'Ports': {}},
            'HostConfig': {'NetworkMode': 'none', 'Privileged': False,
                           'ExtraHosts': ['opengee-lab:127.0.0.1'],
                           'CapAdd': ['DAC_READ_SEARCH', 'SYS_PTRACE'], 'Binds': None, 'PortBindings': {}},
        }]),
    }
    for name in lab.CHECKS:
        files['checks/' + name + '.log'] = 'Synthetic unit-test evidence only\n'
    for phase in ('first-readiness', 'second-readiness'):
        files['runtime-'+phase+'.json'] = json.dumps({'schema': 'opengee-runtime-processes/1', 'phase': phase,
            'processes': [{'name': name, 'pid': 100+i, 'processExists': True,
                           'rootExecutable': '/opt/google/bin/'+name, 'expectedExecutable': '/opt/google/bin/'+name}
                          for i, name in enumerate(('gesystemmanager', 'geresourceprovider'))]})
    for name, text in files.items():
        path = folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)


class EarthEnterpriseLabTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        fixture(self.folder)

    def rejects(self):
        with self.assertRaises((ValueError, KeyError, TypeError)):
            lab.validate(self.folder)

    def update_container(self, modify):
        path = self.folder / 'container-inspect.json'
        rows = json.loads(path.read_text())
        modify(rows[0])
        path.write_text(json.dumps(rows))

    def test_complete_synthetic_fixture_passes_but_never_claims_vm_or_import(self):
        result = lab.validate(self.folder)
        self.assertEqual(len(result['checks']), 19)
        self.assertEqual(result['nativeTests']['warningLinesLabelledErrorsByUpstream'], 2)
        self.assertEqual(result['nativeTests']['disabledExecutables'], ['original_disabled_test'])
        for name in ['persistentServerInstalled', 'virtualMachineBootTested',
                     'encryptedGuestDelivered', 'fusionGuiTested']:
            self.assertIs(result[name], False)
        self.assertEqual(result['usgsImportedBytes'], 0)
        self.assertIsNone(result['builtDatabaseBytes'])
        self.assertIsNone(result['publishedDatabaseBytes'])

    def test_staging_or_build_success_cannot_substitute_for_installation(self):
        (self.folder / 'checks.tsv').write_text('stage-install\t0\n')
        self.rejects()

    def test_every_failed_or_missing_check_refuses_success(self):
        for name in lab.CHECKS:
            with self.subTest(name=name):
                fixture(self.folder)
                path = self.folder / 'checks.tsv'
                path.write_text(path.read_text().replace(name + '\t0\n', name + '\t1\n'))
                self.rejects()
                fixture(self.folder)
                (self.folder / 'checks' / (name + '.log')).unlink()
                self.rejects()

    def test_no_exposed_network_ports_privilege_or_host_mounts(self):
        changes = [
            lambda c: c['HostConfig'].update(NetworkMode='bridge'),
            lambda c: c['HostConfig'].update(Privileged=True),
            lambda c: c['HostConfig'].update(PidMode='host'),
            lambda c: c['HostConfig'].update(ExtraHosts=['external:192.0.2.1']),
            lambda c: c['HostConfig'].update(CapAdd=['SYS_ADMIN']),
            lambda c: c['HostConfig'].update(Binds=['/:/host']),
            lambda c: c.update(Mounts=[{'Type': 'bind'}]),
            lambda c: c['HostConfig'].update(PortBindings={'80/tcp': [{'HostPort': '8080'}]}),
            lambda c: c['NetworkSettings'].update(Ports={'80/tcp': [{'HostPort': '8080'}]}),
        ]
        for change in changes:
            fixture(self.folder)
            self.update_container(change)
            self.rejects()

    def test_docker_capability_spelling_is_normalized_but_exact_permissions_stay_required(self):
        equivalent = [
            ['DAC_READ_SEARCH', 'SYS_PTRACE'], ['CAP_DAC_READ_SEARCH', 'CAP_SYS_PTRACE'],
            ['CAP_SYS_PTRACE', 'DAC_READ_SEARCH'],
        ]
        for capabilities in equivalent:
            fixture(self.folder)
            self.update_container(lambda c: c['HostConfig'].update(CapAdd=capabilities))
            result = lab.validate(self.folder)
            self.assertEqual(result['isolation']['addedCapabilities'], ['DAC_READ_SEARCH', 'SYS_PTRACE'])
            self.assertEqual(result['isolation']['dockerReportedAddedCapabilities'], capabilities)
            self.assertEqual(result['isolation']['networkMode'], 'none')
            self.assertIs(result['isolation']['privileged'], False)
            self.assertIs(result['isolation']['hostMountsPresent'], False)
            self.assertIs(result['isolation']['publishedPortsPresent'], False)
        unsafe = [None, 'CAP_SYS_PTRACE', [], ['SYS_PTRACE'], [True, 'CAP_SYS_PTRACE'],
                  ['CAP_DAC_READ_SEARCH', 'CAP_SYS_PTRACE', 'CAP_SYS_ADMIN'],
                  ['CAP_SYS_PTRACE', 'CAP_SYS_PTRACE'], ['CAP_CAP_DAC_READ_SEARCH', 'CAP_SYS_PTRACE'],
                  ['cap_dac_read_search', 'cap_sys_ptrace']]
        for capabilities in unsafe:
            fixture(self.folder)
            self.update_container(lambda c: c['HostConfig'].update(CapAdd=capabilities))
            self.rejects()

    def test_failed_running_oom_wrong_image_and_wrong_source_refused(self):
        changes = [
            lambda c: c['State'].update(ExitCode=1),
            lambda c: c['State'].update(Status='running'),
            lambda c: c['State'].update(OOMKilled=True),
            lambda c: c.update(Image='sha256:' + '9' * 64),
            lambda c: c['Config'].update(Hostname='localhost'),
        ]
        for change in changes:
            fixture(self.folder)
            self.update_container(change)
            self.rejects()
        fixture(self.folder)
        (self.folder / 'upstream-commit.txt').write_text('not-the-reviewed-source\n')
        self.rejects()

    def test_native_failure_empty_results_unsafe_xml_and_no_runner_pass_refused(self):
        bad = [
            '<testsuites/>', '<other/>',
            '<testsuites><testsuite tests="1" failures="1"/></testsuites>',
            '<testsuites><testsuite tests="0" failures="0"/></testsuites>',
            '<!DOCTYPE testsuites><testsuites/>',
            '<!ENTITY x "y"><testsuites/>',
        ]
        for xml in bad:
            fixture(self.folder)
            (self.folder / 'unit-results.xml').write_text(xml)
            self.rejects()
        fixture(self.folder)
        (self.folder / 'unit-runner.log').write_text('FAILED\n')
        self.rejects()
        fixture(self.folder)
        (self.folder / 'unit-runner-exit.txt').write_text('1\n')
        self.rejects()

    def test_incomplete_zero_byte_or_invalid_binary_manifest_refused(self):
        original = json.loads((self.folder / 'installed-binaries.json').read_text())
        bad = [original[:-1], original + [original[0]]]
        for key, value in [('bytes', 0), ('bytes', True), ('sha256', 'invalid')]:
            changed = copy.deepcopy(original)
            changed[0][key] = value
            bad.append(changed)
        for rows in bad:
            (self.folder / 'installed-binaries.json').write_text(json.dumps(rows))
            self.rejects()

    def test_different_installed_versions_and_missing_size_measurements_refused(self):
        (self.folder / 'server-version.txt').write_text('5.1.0\n')
        self.rejects()
        fixture(self.folder)
        (self.folder / 'installed-sizes.tsv').write_text('/opt/google\t0\t0\n')
        self.rejects()

    def test_missing_empty_oversized_and_symlink_logs_refused(self):
        path = self.folder / 'checks' / 'first-manager-rpc.log'
        path.write_text('')
        self.rejects()
        path.unlink()
        path.symlink_to(self.folder / 'exit-code.txt')
        self.rejects()
        with self.assertRaises(ValueError):
            lab.read(self.folder, 'checks.tsv', limit=3)

    def test_failed_reverification_removes_stale_success_receipt(self):
        (self.folder / 'receipt.json').write_text('{"stale": true}\n')
        (self.folder / 'exit-code.txt').write_text('1\n')
        result = subprocess.run(['python3', str(ROOT / 'tools/earthenterprise/verify-lab.py'), str(self.folder)], capture_output=True, timeout=10)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.folder / 'receipt.json').exists())

    def test_pinned_source_unmodified_native_tests_and_installer_order(self):
        docker = (ROOT / 'tools/earthenterprise/lab.Dockerfile').read_text()
        inner = (ROOT / 'tools/earthenterprise/lab-install.sh').read_text()
        driver = (ROOT / 'tools/earthenterprise/run-lab.sh').read_text()
        ignore = (ROOT / 'tools/earthenterprise/.dockerignore').read_text()
        self.assertIn('FROM ' + lab.BASE, docker)
        self.assertIn('git fetch --tags origin ' + lab.SOURCE, docker)
        self.assertIn('git lfs fsck', docker)
        self.assertIn('lsb-release', docker)
        self.assertIn('USER gee-test\n', docker)
        self.assertIn('timeout 1800 ./RunAllTests.pl', docker)
        self.assertLess(docker.index('USER gee-test\n'), docker.index('timeout 1800 ./RunAllTests.pl'))
        for flag in ['--insecure', '--nogpgcheck', '--allow-unauthenticated', '--privileged']:
            self.assertNotIn(flag, docker + inner + driver)
        self.assertIn('[[ $(ls /sys/class/net) == lo ]]', inner)
        self.assertIn('--network none', driver)
        create = driver.split('docker create ', 1)[1].split('container_created=1', 1)[0]
        self.assertNotRegex(create, r'--publish(?:[= ]|$)|\s-p\s|--mount(?:[= ]|$)|\s-v\s')
        positions = [inner.index('check ' + name + ' ') for name in lab.CHECKS]
        self.assertEqual(positions, sorted(positions))
        self.assertIn('openssl rand -base64 48 |', inner)
        self.assertIn('-- gequery --reloadconfig', inner)
        self.assertIn('!lab.Dockerfile', ignore)
        self.assertIn('!lab-install.sh', ignore)
        self.assertNotIn('!**', ignore)

    def test_diagnostic_output_is_whitelisted_bounded_and_command_escaped(self):
        spec = importlib.util.spec_from_file_location('gee_diagnostics', ROOT / 'tools/earthenterprise/emit-lab-diagnostics.py')
        diagnostics = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(diagnostics)
        (self.folder / 'build-tail.log').write_text('X' * 20000 + '\n::error::not a command\n100%\r\n')
        (self.folder / '.htpasswd').write_text('NEVER_EMIT_THIS')
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            diagnostics.emit(self.folder)
        text = output.getvalue()
        self.assertNotIn('NEVER_EMIT_THIS', text)
        self.assertIn('%0A::error::not a command%0A100%25%0D%0A', text)
        self.assertLess(len(text), 14000)

    def test_prior_evidence_recheck_explains_first_rejection_without_writing_receipt(self):
        spec = importlib.util.spec_from_file_location('gee_readonly_diagnostics', ROOT/'tools/earthenterprise/emit-lab-diagnostics.py')
        diagnostics = importlib.util.module_from_spec(spec); spec.loader.exec_module(diagnostics)
        result = json.loads(diagnostics.recheck(self.folder))
        self.assertTrue(result['diagnosticOnly'])
        self.assertTrue(result['evidenceRevalidated'])
        self.assertFalse((self.folder/'receipt.json').exists())
        self.update_container(lambda c: c['HostConfig'].update(CapAdd=['SYS_ADMIN']))
        self.update_container(lambda c: c['Config'].update(Env=['SYNTHETIC_NEVER_EMIT_ENV']))
        result = diagnostics.recheck(self.folder)
        self.assertNotIn('SYNTHETIC_NEVER_EMIT_ENV', result)
        result = json.loads(result)
        self.assertFalse(result['evidenceRevalidated'])
        self.assertEqual(result['firstRejection'], 'Unexpected added capabilities')
        self.assertFalse((self.folder/'receipt.json').exists())
        self.update_container(lambda c: c['HostConfig'].update(CapAdd=['SYNTHETIC_OVERSIZED'*1000]*100))
        self.assertLess(len(diagnostics.recheck(self.folder)), 4000)
        driver = (ROOT/'tools/earthenterprise/run-lab.sh').read_text()
        self.assertIn('2>&1 | tee "$evidence/verification.log"', driver)
        workflow = (ROOT/'.github/workflows/document-workshop-review.yml').read_text()
        self.assertIn('emit-lab-diagnostics.py .cache/earthenterprise/prior-evidence --recheck', workflow)

    def test_runtime_diagnostics_precede_build_noise_within_github_notice_limit(self):
        spec = importlib.util.spec_from_file_location('gee_diagnostics_budget', ROOT / 'tools/earthenterprise/emit-lab-diagnostics.py')
        diagnostics = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(diagnostics)
        (self.folder / 'gesystemmanager.log.tail.txt').write_text('MANAGER_CONTROL_FAILURE\n' + 'M' * 5000)
        (self.folder / 'geresourceprovider.log.tail.txt').write_text('PROVIDER_CONTROL_FAILURE\n' + 'P' * 5000)
        for name in ['container.log', 'installation.log', 'build-tail.log']:
            (self.folder / name).write_text('B' * 20000)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            diagnostics.emit(self.folder)
        text = output.getvalue()
        self.assertLessEqual(text.count('::notice title='), 10)
        self.assertIn('MANAGER_CONTROL_FAILURE', text)
        self.assertIn('PROVIDER_CONTROL_FAILURE', text)
        self.assertLess(text.index('MANAGER_CONTROL_FAILURE'), text.index('installation.log'))

    def test_runtime_identity_cannot_be_replaced_by_pid_file_or_failed_proc_read(self):
        path = self.folder/'runtime-first-readiness.json'
        original = json.loads(path.read_text())
        for key, value in [('processExists', False), ('pid', True), ('pid', 1), ('rootExecutable', ''), ('rootExecutable', '/bin/sleep')]:
            with self.subTest(key=key):
                data = copy.deepcopy(original); data['processes'][0][key] = value
                path.write_text(json.dumps(data)); self.rejects()
        path.write_text(json.dumps({**original, 'processes': original['processes'][:1]})); self.rejects()
        fixture(self.folder)
        self.update_container(lambda c: c['HostConfig'].update(CapAdd=['DAC_READ_SEARCH']))
        self.rejects()  # No unreviewed change to the capability contract.

    def test_async_stop_waits_for_every_original_absence_check_or_fails(self):
        inner = (ROOT/'tools/earthenterprise/lab-install.sh').read_text()
        function = 'wait_stopped() {' + inner.split('wait_stopped() {', 1)[1].split('\n}\n', 1)[0] + '\n}\n'
        control = 'calls=0\nnot_running() { calls=$((calls+1)); [[ $calls -ge 3 ]]; }\nsleep() { :; }\n'
        result = subprocess.run(['bash', '-c', control+function+'wait_stopped && test "$calls" -eq 3'], capture_output=True, timeout=5)
        self.assertEqual(result.returncode, 0, result.stderr)
        result = subprocess.run(['bash', '-c', 'not_running() { return 1; }\nsleep() { :; }\n'+function+'wait_stopped'], capture_output=True, timeout=5)
        self.assertEqual(result.returncode, 1)
        self.assertIn(b'residual processes refused', result.stderr)
        for text in ['check first-stopped wait_stopped', 'check final-stopped wait_stopped',
                     'pgrep -x gehttpd || pgrep -x postgres', 'check first-readiness wait_ready first-readiness']:
            self.assertIn(text, inner)
        self.assertNotIn('kill -9', function)

    def test_missing_pid_file_diagnostics_are_python27_compatible(self):
        spec = importlib.util.spec_from_file_location('gee_runtime', ROOT/'tools/earthenterprise/runtime-diagnostics.py')
        runtime = importlib.util.module_from_spec(spec); spec.loader.exec_module(runtime)
        from unittest.mock import patch
        with patch.object(runtime, 'bounded_read', side_effect=IOError('SYNTHETIC absent pidfile')):
            result = runtime.snapshot('pre-cleanup')
        self.assertEqual(len(result['processes']), 2)
        self.assertTrue(all(row['processExists'] is False and 'diagnosticError' in row for row in result['processes']))
        self.assertIn('except (IOError, OSError, ValueError)', (ROOT/'tools/earthenterprise/runtime-diagnostics.py').read_text())

    def test_runtime_probe_is_harmless_isolated_and_not_installation(self):
        probe = (ROOT / 'tools/earthenterprise/probe-runtime.sh').read_text()
        workflow = (ROOT / '.github/workflows/document-workshop-review.yml').read_text()
        self.assertIn('readonly base=' + lab.BASE, probe)
        for text in ['--network none --read-only', '--memory 128m --pids-limit 32',
                     '--chuid nobody', '--startas /bin/sleep -- 60',
                     'rootReadlinkExit=', 'sameUidExecutable=', 'comparison=%s']:
            self.assertIn(text, probe)
        for text in ['--privileged', '--cap-add SYS_ADMIN', 'install_fusion.sh', 'docker build', 'docker push']:
            self.assertNotIn(text, probe)
        job = workflow.split('  opengee-runtime-probe:\n', 1)[1]
        self.assertIn('inputs.opengee_runtime_probe && !inputs.opengee_install_lab', job)
        self.assertIn("github.ref == 'refs/heads/arena/74f27a74-html5'", job)
        self.assertNotIn('verify-lab.py', job)

    def test_legacy_lab_is_explicit_manual_scoped_and_evidence_only(self):
        workflow = (ROOT / '.github/workflows/document-workshop-review.yml').read_text()
        job = workflow.split('  opengee-install-lab:\n', 1)[1].split('  opengee-prior-diagnostics:', 1)[0]
        self.assertIn("github.event_name == 'workflow_dispatch' && inputs.opengee_install_lab", job)
        self.assertIn("github.ref == 'refs/heads/arena/74f27a74-html5'", job)
        self.assertIn('needs: opengee-lab-controls', job)
        self.assertIn('persist-credentials: false', job)
        self.assertIn('bash tools/earthenterprise/run-lab.sh', job)
        self.assertIn('if: always()', job)
        self.assertIn('retention-days: 7', job)
        for unsafe in ['continue-on-error', '${{ secrets.', 'packages: write', 'docker push']:
            self.assertNotIn(unsafe, job)


if __name__ == '__main__':
    unittest.main()
