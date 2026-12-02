#!/usr/bin/env python3
"""Read only this branch's known SDR CI artifacts/logs; never run a new lab."""
import argparse
import json
from pathlib import Path
import re
import subprocess

REPOSITORY = 'shdwelf/Html5'
BRANCH = 'arena/74f27a74-html5'
WORKFLOW = '.github/workflows/document-workshop-review.yml'
APP_JOB = 'sdr-app-review / app-and-relay'
MAX_NOTICES = 10

def validate_run(run):
    if run.get('repository', {}).get('full_name') != REPOSITORY or run.get('head_branch') != BRANCH or run.get('path') != WORKFLOW or run.get('status') != 'completed' or not re.fullmatch(r'[a-f0-9]{40}', run.get('head_sha', '')):
        raise ValueError('Readback is restricted to a completed known workflow on this repository/branch')
    return run['head_sha']

def read_json(root, name, limit=1000000):
    p = root / name
    if not p.is_file() or p.is_symlink() or not p.resolve().is_relative_to(root.resolve()) or not 0 < p.stat().st_size <= limit:
        raise ValueError('Missing or unsafe known report: ' + name)
    return json.loads(p.read_text())

def native_summary(root):
    receipt = read_json(root, 'receipt.json', 20000)
    if receipt.get('schema') != 'hackrf-static-analysis/1' or receipt.get('firmwareExecution') is not False or receipt.get('qemuHackRFVM') is not False or receipt.get('instructions', 0) < 100:
        raise ValueError('Not a completed bounded HackRF static receipt')
    inventory = read_json(root, 'firmware-inventory.json')
    report = read_json(root, 'hackrf-one.ghidra.json')
    if receipt.get('firmwareSHA256') != inventory.get('sha256') or inventory.get('sha256') != report.get('sha256', '').lower() or report.get('scriptCompleted') is not True:
        raise ValueError('Native report/receipt digest or completion mismatch')
    reset = next((f for f in report.get('decompilations', []) if f.get('address') == report.get('resetAddress') and f.get('completed') is True), None)
    if not reset or len(reset.get('code', '')) < 30:
        raise ValueError('Actual reset-handler decompilation absent')
    return {'receipt': receipt, 'resetAddress': report['resetAddress'], 'resetDecompilerExcerpt': reset['code'][:1400], 'cryptoStringIndicatorCount': len(inventory.get('cryptoStringIndicators', [])), 'cryptoStringIndicators': [{'offset': r['offset'], 'text': str(r['text'])[:100]} for r in inventory.get('cryptoStringIndicators', [])[:5]], 'cryptoConstantIndicators': inventory.get('cryptoConstantIndicators', [])[:5], 'byteEntropyBits': inventory.get('byteEntropyBits'), 'scope': 'Readback of a prior actual static run, not another analysis or proof of encryption/keys/VM execution.'}

def browser_summary(root):
    report = read_json(root, 'receipt.json')
    schema = report.get('schema')
    if schema not in ('signal-lab-browser-evidence/1', 'signal-lab-browser-evidence/2'):
        raise ValueError('Unknown browser evidence schema')
    scenarios = report.get('scenarios', [])
    explicit_pass = (schema == 'signal-lab-browser-evidence/2'
                     and report.get('status') == 'passed'
                     and type(report.get('expectedScenarios')) is int
                     and report['expectedScenarios'] == 6
                     and len(scenarios) == 6
                     and all(row.get('status') == 'passed' for row in scenarios)
                     and report.get('harnessErrors') == [])
    return {'schema': schema, 'status': report.get('status', 'legacy report without outcome'),
            'allSixScenariosPassed': explicit_pass,
            'scenarios': [{k: row[k] for k in ('name', 'status', 'durationMs', 'error') if k in row} for row in scenarios[:6]],
            'harnessErrors': report.get('harnessErrors', [])[:3],
            'completedDownloadKinds': [row.get('kind') for row in report.get('files', [])[:6]],
            'scope': 'Original synthetic browser evidence only. Legacy receipt/download presence alone is not a passing CI result.'}

def tail(path, limit=10000):
    if not path.is_file() or path.is_symlink():
        return 'Known report/log not present.'
    with path.open('rb') as f:
        f.seek(max(0, path.stat().st_size-limit))
        return f.read(limit).decode('utf-8', errors='replace')

def notices(sections):
    emitted = 0
    for title, text in sections:
        data = text.encode('utf-8')
        chunks = [data[i:i+2400].decode('utf-8', errors='replace') for i in range(0, len(data), 2400)] or ['']
        for index, chunk in enumerate(chunks, 1):
            if emitted >= MAX_NOTICES:
                return
            emitted += 1
            escaped = chunk.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
            print(f'::notice title=Signal Lab {title} {index}/{len(chunks)}::{escaped}', flush=True)

def gh_json(path):
    r = subprocess.run(['gh', 'api', path], capture_output=True, timeout=60, check=True)
    if len(r.stdout) > 8000000:
        raise ValueError('GitHub response exceeded bounded metadata size')
    return json.loads(r.stdout)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('previous_run')
    p.add_argument('--output', type=Path, required=True)
    args = p.parse_args()
    if not re.fullmatch(r'[0-9]{1,20}', args.previous_run):
        raise ValueError('Expected numeric prior run ID')
    run = gh_json(f'repos/{REPOSITORY}/actions/runs/{args.previous_run}')
    head = validate_run(run)
    args.output.mkdir(parents=True, exist_ok=False)
    sections = []
    native = args.output / 'native'
    r = subprocess.run(['gh', 'run', 'download', args.previous_run, '--repo', REPOSITORY, '--name', 'hackrf-static-reports-'+head, '--dir', str(native)], capture_output=True, timeout=90)
    summary = {'schema': 'signal-lab-ci-readback/1', 'previousRun': int(args.previous_run), 'head': head, 'originalConclusion': run['conclusion']}
    if r.returncode == 0:
        summary['native'] = native_summary(native)
        sections.extend([('native receipt', json.dumps(summary['native']['receipt'], indent=2)), ('native indicators', json.dumps({k:v for k,v in summary['native'].items() if k != 'receipt'}, indent=2)), ('Java and QEMU', tail(native/'java-version.txt', 1200)+'\n'+tail(native/'qemu-version.txt', 600))])
    else:
        sections.append(('native artifact', 'Known prior native artifact absent; no native completion inferred.'))
    browser = args.output / 'browser'
    r = subprocess.run(['gh', 'run', 'download', args.previous_run, '--repo', REPOSITORY, '--name', 'signal-lab-synthetic-browser-evidence-'+head, '--dir', str(browser)], capture_output=True, timeout=90)
    if r.returncode == 0:
        summary['browser'] = browser_summary(browser)
        sections.insert(0, ('browser receipt', json.dumps(summary['browser'], indent=2)))
        if (browser/'chromium.tap').is_file():
            sections.insert(1, ('browser recorded TAP', tail(browser/'chromium.tap', 8000)))
    else:
        sections.insert(0, ('browser artifact', 'Known prior browser artifact absent; no passing result inferred.'))
    jobs = gh_json(f'repos/{REPOSITORY}/actions/runs/{args.previous_run}/jobs?per_page=100')['jobs']
    app = next((j for j in jobs if j['name'] == APP_JOB), None)
    if app:
        summary['appJob'] = {'id':app['id'], 'conclusion':app['conclusion']}
        log = args.output/'known-sdr-browser-job.log'
        with log.open('wb') as handle:
            r = subprocess.run(['gh', 'api', f"repos/{REPOSITORY}/actions/jobs/{app['id']}/logs"], stdout=handle, stderr=subprocess.PIPE, timeout=90)
        sections.append(('browser job tail', tail(log, 10000) if r.returncode == 0 else 'Could not retrieve the known app-job log; no reason guessed.'))
    summary['scope'] = 'Diagnostic readback only; original job conclusions are unchanged. No GEE install, firmware execution or new RF connection.'
    (args.output/'readback-summary.json').write_text(json.dumps(summary, indent=2)+'\n')
    notices(sections)

if __name__ == '__main__':
    main()
