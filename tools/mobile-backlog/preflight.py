#!/usr/bin/env python3
"""A03s research preflight, NOT a ROM build/unlock/flash tool.

No USB access by default. --read-only-adb opts into fixed getprop queries on an
already booted, authorized Android device; no device listing, identifiers, root,
reboot, BROM, DA, partition access, logcat or complete property dump is requested.
User-requested approval labels are reported separately; they do not approve
technical readiness or execute a source build, unlock or flash.
"""
import argparse
from datetime import date
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys

PINS = Path(__file__).with_name('a03s-sources.json')
APPROVALS = Path(__file__).with_name('user-approvals.json')
PATTERNS = {
    'ro.product.model': r'SM-[A-Z0-9]{5,10}(?:/DS)?',
    'ro.product.device': r'[a-z][a-z0-9_-]{1,47}',
    'ro.product.vendor.device': r'[a-z][a-z0-9_-]{1,47}',
    'ro.board.platform': r'[a-z][a-z0-9_-]{1,31}',
    'ro.build.version.release': r'[0-9]{1,2}(?:\.[0-9]{1,2}){0,2}',
    'ro.build.version.security_patch': r'[0-9]{4}-[0-9]{2}-[0-9]{2}',
    'ro.build.PDA': r'A037U1[A-Z0-9]{4,30}',
    'ro.bootloader': r'A037U1[A-Z0-9]{4,30}',
    'ro.boot.flash.locked': r'[01]',
    'ro.boot.vbmeta.device_state': r'(?:locked|unlocked)',
    'ro.boot.verifiedbootstate': r'(?:green|orange|yellow|red)',
    'ro.csc.sales_code': r'[A-Z]{3}',
}


def selected_properties(value):
    if not isinstance(value, dict) or not set(value).issubset(PATTERNS):
        raise ValueError('Only the documented non-unique property allowlist is accepted; no identifiers or full dumps')
    output = {}
    for key, text in value.items():
        if not isinstance(text, str) or len(text) > 128:
            raise ValueError('Invalid selected property; no rejected value is echoed')
        if not text: continue  # Absent boot/CSC properties are unknown, not proof.
        if (not re.fullmatch(PATTERNS[key], text) or re.search(r'\d{14,}', text)
                or re.search('serial|imei|imsi|iccid', text, re.I)):
            raise ValueError('Selected property failed its format/privacy guard; no rejected value is echoed')
        if key == 'ro.build.version.security_patch': date.fromisoformat(text)
        output[key] = text
    return output


def no_duplicates(pairs):
    output = {}
    for key, value in pairs:
        if key in output: raise ValueError('Duplicate input keys are not accepted')
        output[key] = value
    return output


def recorded_user_approvals(model):
    record = json.loads(APPROVALS.read_text(), object_pairs_hook=no_duplicates)
    values = record.get('approvals') if isinstance(record, dict) else None
    if (not isinstance(record, dict) or record.get('schema') != 'a03s-user-approvals/1'
            or record.get('requestedModel') != model or record.get('scope') != 'approval-status-only'
            or record.get('executionRequested') is not False
            or not isinstance(values, dict) or set(values) != {'build', 'unlock', 'flash'}
            or any(type(value) is not bool for value in values.values())):
        raise ValueError('Invalid user-approval status record; no technical approval inferred')
    return values.copy()


def read_facts(path):
    if not path.is_file() or path.is_symlink() or not 0 < path.stat().st_size <= 8192:
        raise ValueError('Use one bounded regular selected-property JSON file')
    try:
        value = json.loads(path.read_text(), object_pairs_hook=no_duplicates)
    except RecursionError:
        raise ValueError('Over-nested selected-property input is not accepted') from None
    return selected_properties(value)


def collect_adb():
    # Do not echo stderr: adb diagnostics can contain device serials or keys.
    output = {}
    try:
        for key in PATTERNS:
            result = subprocess.run(['adb', 'shell', 'getprop', key], capture_output=True, timeout=8, check=True)
            if len(result.stdout) > 256: raise ValueError('Unexpected selected-property size')
            output[key] = result.stdout.decode('ascii').rstrip('\r\n')
    except (OSError, UnicodeError, subprocess.SubprocessError):
        raise ValueError('ADB read-only collection failed; authorize one booted device locally. No diagnostics retained.') from None
    return selected_properties(output)


def validate_resources(value):
    if (not isinstance(value, dict) or set(value) != {'os', 'architecture', 'memoryBytes', 'freeDiskBytes'}
            or value['os'] not in ('Linux', 'Darwin', 'Windows')
            or value['architecture'] not in ('x86_64', 'amd64', 'aarch64', 'arm64')
            or any(type(value[k]) is not int or not 0 <= value[k] <= 10**15 for k in ('memoryBytes', 'freeDiskBytes'))):
        raise ValueError('Invalid non-identifying host resource measurements')
    return value


def measure_host(path):
    return validate_resources({'os': platform.system(), 'architecture': platform.machine(),
                               'memoryBytes': os.sysconf('SC_PAGE_SIZE')*os.sysconf('SC_PHYS_PAGES'),
                               'freeDiskBytes': shutil.disk_usage(path).free})


def assess(properties, resources=None, origin='not-collected'):
    if origin not in ('not-collected', 'manual-selected-properties', 'read-only-adb'):
        raise ValueError('Unknown property provenance')
    props = selected_properties(properties)
    if origin == 'not-collected' and props: raise ValueError('Selected property provenance required')
    pin = json.loads(PINS.read_text())
    if pin['schema'] != 'a03s-source-review/1' or pin['requestedModel'] != 'SM-A037U1':
        raise ValueError('Unsupported reviewed device scope')
    audit = json.loads(PINS.with_name('octoplus-971.json').read_text())
    if audit['schema'] != 'octoplus-a03s-source-audit/1' or audit['requestedModel'] != pin['requestedModel']:
        raise ValueError('Unsupported reviewed commercial-tool evidence')
    readiness = json.loads(PINS.with_name('readiness-sources.json').read_text(), object_pairs_hook=no_duplicates)
    if (not isinstance(readiness, dict) or readiness.get('schema') != 'a03s-readiness-source-leads/1'
            or readiness.get('requestedModel') != pin['requestedModel']):
        raise ValueError('Unsupported supplemental source-selection review')
    approvals = recorded_user_approvals(pin['requestedModel'])
    baseline = pin['aospResourceBaseline']; model = props.get('ro.product.model'); codename = props.get('ro.product.device')
    blockers = []
    if model is None: blockers.append('Exact on-device model not collected')
    elif model != pin['requestedModel']: blockers.append('Observed model string differs from the exact source-audited identifier; reconcile suffix/variant before selecting any image')
    if codename is None: blockers.append('On-device codename not collected; never infer it from a ROM filename')
    elif codename != pin['candidateCodename']: blockers.append('Observed codename differs from the community a03su candidate; variant review needed')
    if props.get('ro.boot.flash.locked') == '1' or props.get('ro.boot.vbmeta.device_state') == 'locked':
        blockers.append('Device properties report a locked boot chain; no supported unlock route established')
    else:
        blockers.append('A property value or missing OEM toggle cannot establish a safe supported unlock route')
    budget = None
    if resources is None:
        blockers.append('Builder resource budget not measured')
    else:
        resources = validate_resources(resources)
        budget = {'measured': resources, 'baseline': baseline,
                  'diskMeetsPublishedAOSPBaseline': resources['freeDiskBytes'] >= baseline['minimumFreeDiskBytes'],
                  'memoryMeetsPublishedAOSPBaseline': resources['memoryBytes'] >= baseline['minimumMemoryBytes'],
                  'linuxX64Host': resources['os'] == 'Linux' and resources['architecture'] in ('x86_64', 'amd64')}
        if not all(budget[k] for k in ('diskMeetsPublishedAOSPBaseline', 'memoryMeetsPublishedAOSPBaseline', 'linuxX64Host')):
            blockers.append('Builder does not meet the conservative published full-AOSP baseline; do not start repo sync')
    blockers.extend(['Historical network-unlock/FRP announcements are not bootloader-unlock or ROM compatibility evidence',
                     'Immutable A037U1-specific manifest, device/vendor/kernel chain and recovery not verified',
                     'Carrier IMS/VoLTE, incoming/outgoing calls, SMS and both cameras not verified on this exact variant',
                     'Backup restore, matching stock recovery and rollback constraints not verified'])
    return {'schema': 'a03s-research-preflight/1', 'status': 'blocked-research-only', 'factsOrigin': origin,
            'requestedModel': pin['requestedModel'], 'candidateCodename': pin['candidateCodename'],
            'userApprovals': approvals, 'userApprovalScope': 'approval-status-only',
            'executionRequested': False,
            'technicalApprovalMeaning': 'sourceBuildApproved, unlockApproved and flashApproved are technical gates, not user consent; user approvals do not satisfy them.',
            'candidateCodenameMeaning': 'Community source lead only; not a compatible image selector.',
            'observedSelectedProperties': props, 'exactModelMatches': model == pin['requestedModel'],
            'commercialToolSourceAudit': {'url': audit['linkedAnnouncement']['url'],
                                         'modelExplicitlyListedInLinkedRelease': pin['requestedModel'] in audit['linkedAnnouncement']['explicitModels'],
                                         'separateHistoricalU1NetworkClaim': audit['separateHistoricalU1Announcement']['explicitModel'] == pin['requestedModel'],
                                         'bootloaderUnlockVerified': audit['bootloaderUnlockVerified'],
                                         'officialImplementationSourceVerified': audit['githubAudit']['officialOctoplusImplementationSourceVerified']},
            'sourceReadiness': {
                'officialKernelListingFound': readiness['officialKernelSource']['listingObserved'] is True,
                'officialKernelListingMeaning': 'First-party listing only; archive bytes, license/build instructions and the complete variant chain are not verified.',
                'referenceBuild': readiness['officialKernelSource']['matchingReferenceBuild'],
                'kernelArchiveVerified': False, 'completeVariantSourceChainVerified': False,
                'stockFirmwareArchiveMetadataFound': readiness['stockFirmwareArchiveLead']['metadataOnly'] is True,
                'stockFirmwareMeaning': 'Contributed archive metadata only; not a downloaded/signed/inspected or tested restore package.',
                'stockRestorationVerified': False,
            },
            'resourceBudget': budget, 'blockers': blockers, 'sourceBuildApproved': False,
            'unlockApproved': False, 'flashApproved': False, 'deviceModified': False, 'romBuilt': False,
            'carrierVoLTEVerified': False, 'dailyDriverAcceptanceVerified': False,
            'stockSecuritySupportAssumed': False, 'deviceIdentifiersRequested': False,
            'recommendation': pin['decision'],
            'scope': 'User approval labels, selected read-only facts and host resources only. Passing CI means the preflight controls ran, not technical build/unlock/flash approval, a ROM build, recovered phone or daily-driver acceptance.'}


def write_report(path, result):
    if path.exists() or path.is_symlink(): raise ValueError('Use a new report path; no stale preflight is replaced')
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    # O_EXCL also refuses a destination symlink created between the checks.
    # Do not rely on the caller's umask to keep an actual-device report private.
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w') as stream: stream.write(json.dumps(result, indent=2)+'\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--facts', type=Path, help='Local JSON containing only the documented property allowlist')
    mode.add_argument('--read-only-adb', action='store_true', help='Explicit consent to fixed getprop queries only')
    parser.add_argument('--measure-host', type=Path, help='Measure this machine, not the phone or the chat user\'s remote PC')
    parser.add_argument('--report', type=Path, help='Write one new local report; keep actual-device reports private')
    args = parser.parse_args()
    try:
        if args.report and (args.report.exists() or args.report.is_symlink()): raise ValueError('Use a new report path')
        props = read_facts(args.facts) if args.facts else collect_adb() if args.read_only_adb else {}
        origin = 'manual-selected-properties' if args.facts else 'read-only-adb' if args.read_only_adb else 'not-collected'
        result = assess(props, measure_host(args.measure_host) if args.measure_host else None, origin)
        if args.report: write_report(args.report, result)
    except (ValueError, OSError):
        print('Preflight refused invalid/unsafe input or failed local read-only collection. No rejected values or ADB diagnostics retained.', file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2))
    return 0


if __name__ == '__main__': raise SystemExit(main())
