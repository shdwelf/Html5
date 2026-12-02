"""Synthetic controls for bounded diagnostic readback, not a native/CI pass."""
import contextlib
import copy
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('sdr_readback', ROOT/'tools/sdr/readback.py')
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)


class ReadbackControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def write(self, name, data):
        (self.root/name).write_text(json.dumps(data))

    def test_only_completed_known_branch_workflow_is_accepted(self):
        run = {'repository': {'full_name': reader.REPOSITORY}, 'head_branch': reader.BRANCH,
               'path': reader.WORKFLOW, 'status': 'completed', 'head_sha': 'a'*40}
        self.assertEqual(reader.validate_run(run), 'a'*40)
        for key, value in [('repository', {'full_name': 'other/project'}), ('head_branch', 'main'),
                           ('path', '.github/workflows/unrelated.yml'), ('status', 'in_progress'), ('head_sha', 'bad')]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                reader.validate_run({**run, key: value})

    def test_legacy_receipt_or_download_is_not_a_browser_pass(self):
        self.write('receipt.json', {'schema': 'signal-lab-browser-evidence/1', 'files': [{'kind': 'synthetic-control'}]})
        result = reader.browser_summary(self.root)
        self.assertFalse(result['allSixScenariosPassed'])
        self.assertEqual(result['completedDownloadKinds'], ['synthetic-control'])

    def test_all_six_explicit_results_and_no_harness_error_are_required(self):
        data = {'schema': 'signal-lab-browser-evidence/2', 'status': 'passed', 'expectedScenarios': 6,
                'scenarios': [{'name': 'SYNTHETIC '+str(i), 'status': 'passed'} for i in range(6)], 'harnessErrors': [], 'files': []}
        self.write('receipt.json', data)
        self.assertTrue(reader.browser_summary(self.root)['allSixScenariosPassed'])
        for key, value in [('status', 'running'), ('status', 'failed'), ('expectedScenarios', True),
                           ('scenarios', data['scenarios'][:-1]), ('harnessErrors', [{'message': 'CONTROL'}])]:
            self.write('receipt.json', {**data, key: value})
            self.assertFalse(reader.browser_summary(self.root)['allSixScenariosPassed'])
        changed = copy.deepcopy(data)
        changed['scenarios'][0]['status'] = 'failed'
        changed['scenarios'][0]['error'] = {'message': 'CONTROL_FAILURE'}
        self.write('receipt.json', changed)
        result = reader.browser_summary(self.root)
        self.assertFalse(result['allSixScenariosPassed'])
        self.assertEqual(result['scenarios'][0]['error']['message'], 'CONTROL_FAILURE')

    def test_readback_requires_native_digest_completion_and_reset_decompilation(self):
        receipt = {'schema': 'hackrf-static-analysis/1', 'firmwareSHA256': 'SYNTHETIC',
                   'instructions': 123, 'firmwareExecution': False, 'qemuHackRFVM': False}
        report = {'sha256': 'SYNTHETIC'.lower(), 'scriptCompleted': True, 'resetAddress': 1024,
                  'decompilations': [{'address': 1024, 'completed': True, 'code': '/* Original synthetic schema control, not native evidence. */'}]}
        receipt['firmwareSHA256'] = 'synthetic'
        self.write('receipt.json', receipt)
        self.write('firmware-inventory.json', {'sha256': 'synthetic', 'cryptoStringIndicators': [], 'cryptoConstantIndicators': []})
        self.write('hackrf-one.ghidra.json', report)
        self.assertEqual(reader.native_summary(self.root)['resetAddress'], 1024)
        for key, value in [('scriptCompleted', False), ('sha256', 'wrong'), ('decompilations', [])]:
            self.write('hackrf-one.ghidra.json', {**report, key: value})
            with self.assertRaises(ValueError):
                reader.native_summary(self.root)

    def test_symlinks_traversal_empty_or_oversized_reports_are_refused(self):
        self.write('known.json', {})
        (self.root/'link.json').symlink_to(self.root/'known.json')
        for name in ('link.json', 'absent.json'):
            with self.assertRaises(ValueError):
                reader.read_json(self.root, name)
        with self.assertRaises(ValueError):
            reader.read_json(self.root, 'known.json', limit=1)
        (self.root/'empty.json').touch()
        with self.assertRaises(ValueError):
            reader.read_json(self.root, 'empty.json')
        with tempfile.TemporaryDirectory() as other:
            p = Path(other)/'outside.json'
            p.write_text('{}')
            with self.assertRaises(ValueError):
                reader.read_json(self.root, str(p))

    def test_notice_budget_and_command_escaping(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            reader.notices([('control', 'X'*40000+'\n::error::control\n')])
        self.assertEqual(out.getvalue().count('::notice title='), 10)
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            reader.notices([('control', '100%\r\n::error::not a command')])
        self.assertIn('100%25%0D%0A::error::not a command', out.getvalue())

    def test_prebrowser_controls_are_prepared_logged_and_never_claim_browser_acceptance(self):
        workflow = (ROOT/'.github/workflows/sdr-workbench-review.yml').read_text()
        self.assertLess(workflow.index('node scripts/build-backlog-apps.mjs --prepare-companions'),
                        workflow.index('node --test tests/armstrong-madison.test.mjs'))
        self.assertIn('tee .cache/sdr-workbench/browser/controls.log', workflow)
        self.assertIn('            .cache/sdr-workbench/browser/controls.log', workflow)
        (self.root/'controls.log').write_text('X'*20000+'\nnot ok SYNTHETIC pre-browser failure\n::error::not a command\n')
        result = subprocess.run([sys.executable, str(ROOT/'tools/sdr/emit-browser-diagnostics.py'), str(self.root)],
                                capture_output=True, text=True, check=True, timeout=5)
        self.assertIn('No current browser receipt; tests did not establish acceptance.', result.stdout)
        self.assertIn('SYNTHETIC pre-browser failure%0A::error::not a command', result.stdout)
        self.assertNotIn('allSixScenariosPassed', result.stdout)
        self.assertLess(len(result.stdout), 12000)
        self.assertEqual(len(result.stdout.splitlines()), 5)

    def test_fresh_downloads_and_failed_reports_are_retained_by_ci(self):
        browser = (ROOT/'tests/sdr-workbench-browser.mjs').read_text()
        workflow = (ROOT/'.github/workflows/sdr-workbench-review.yml').read_text()
        self.assertIn("mkdtemp(join(evidenceRoot, 'run-'))", browser)
        self.assertIn('!before.has(n)', browser)
        self.assertIn("row.status = 'failed'", browser)
        self.assertIn("status: 'running'", browser)
        self.assertIn('set -euo pipefail', workflow)
        self.assertIn('tee .cache/sdr-workbench/browser/chromium.tap', workflow)
        self.assertIn('if: always()\n        run: python3 tools/sdr/emit-browser-diagnostics.py', workflow)
        self.assertNotIn('continue-on-error', workflow)


if __name__ == '__main__':
    unittest.main()
