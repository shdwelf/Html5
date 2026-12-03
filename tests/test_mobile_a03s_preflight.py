"""Original synthetic facts only; no USB access, actual phone, ROM build or flash."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('a03s_preflight', ROOT/'tools/mobile-backlog/preflight.py')
phone = importlib.util.module_from_spec(spec); spec.loader.exec_module(phone)


class MobilePreflightControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.props = {'ro.product.model': 'SM-A037U1', 'ro.product.device': 'a03su', 'ro.board.platform': 'mt6765',
                      'ro.boot.flash.locked': '1', 'ro.boot.vbmeta.device_state': 'locked',
                      'ro.build.version.security_patch': '2025-07-01'}
        self.resources = {'os': 'Linux', 'architecture': 'x86_64', 'memoryBytes': 20*1024**3, 'freeDiskBytes': 19*1024**3}

    def test_source_pins_reject_the_a035_builder_as_a037u1_support(self):
        source = json.loads(phone.PINS.read_text())
        self.assertEqual(source['candidateCodename'], 'a03su'); self.assertFalse(source['codenameConfirmedOnUserDevice'])
        self.assertIn('A035F', source['rejectedBuilder']['reason'])
        self.assertFalse(source['mtkclient']['exactVariantUnlockVerified'])
        self.assertFalse(source['lineageWiki']['exactVariantOfficialSupportVerified'])
        for key in ['modelMap', 'rejectedBuilder', 'mtkclient', 'lineageWiki']:
            self.assertRegex(source[key]['commit'], '^[a-f0-9]{40}$')

    def test_first_party_listing_and_contributed_archive_are_leads_not_approved_bytes(self):
        record = json.loads(phone.PINS.with_name('readiness-sources.json').read_text())
        kernel = record['officialKernelSource']; stock = record['stockFirmwareArchiveLead']
        self.assertIn('A037U1UESBDYI1', kernel['listedArchive'])
        self.assertTrue(kernel['listingObserved']); self.assertFalse(kernel['archiveDownloaded'])
        self.assertFalse(kernel['completeVariantDeviceVendorKernelChainVerified'])
        self.assertEqual(stock['archiveReportedBytes'], 4337675874)
        self.assertTrue(stock['metadataOnly']); self.assertFalse(stock['payloadDownloaded'])
        self.assertFalse(stock['samsungSignatureVerified']); self.assertFalse(stock['restorationTested'])
        self.assertTrue(all(value is False for value in record['technicalResult'].values()))
        by_repo = {row['repository']: row for row in record['candidateDecisions']}
        for name in ['sounddrill31/android_device_samsung_a03s', 'twrpdtgen/android_device_samsung_a03s']:
            self.assertEqual(by_repo[name]['declaredProductModel'], 'SM-A037F')
            self.assertFalse(by_repo[name]['requestedVariantApproved'])
        for candidate in record['reviewedCandidates']:
            if 'commit' not in candidate: continue
            self.assertRegex(candidate['commit'], '^[a-f0-9]{40}$')
            for file in candidate['files']:
                self.assertRegex(file['sha256'], '^[a-f0-9]{64}$')
                self.assertIn(candidate['commit'], file['url'])
                self.assertTrue(file['readingScope'])

    def test_discovery_metadata_and_even_claimed_source_flags_cannot_promote_readiness(self):
        pins = self.root/'a03s-sources.json'
        for name in ['a03s-sources.json', 'octoplus-971.json', 'readiness-sources.json']:
            (self.root/name).write_text(phone.PINS.with_name(name).read_text())
        path = self.root/'readiness-sources.json'; record = json.loads(path.read_text())
        record['officialKernelSource']['archiveSHA256Verified'] = True
        record['stockFirmwareArchiveLead']['samsungSignatureVerified'] = True
        record['stockFirmwareArchiveLead']['restorationTested'] = True
        record['technicalResult'] = {key: True for key in record['technicalResult']}
        path.write_text(json.dumps(record))
        with patch.object(phone, 'PINS', pins): result = phone.assess({})
        sources = result['sourceReadiness']
        self.assertTrue(sources['officialKernelListingFound'])
        self.assertTrue(sources['stockFirmwareArchiveMetadataFound'])
        for key in ['kernelArchiveVerified', 'completeVariantSourceChainVerified', 'stockRestorationVerified']:
            self.assertIs(sources[key], False)
        self.assertEqual(result['status'], 'blocked-research-only')
        for key in ['sourceBuildApproved', 'unlockApproved', 'flashApproved', 'deviceModified', 'romBuilt']:
            self.assertIs(result[key], False)
        for value in [[], {**record, 'schema': 'unknown'}, {**record, 'requestedModel': 'SM-A037F'}]:
            path.write_text(json.dumps(value))
            with patch.object(phone, 'PINS', pins), self.assertRaises(ValueError): phone.assess({})

    def test_requested_user_approvals_are_true_without_claiming_technical_readiness(self):
        result = phone.assess({})
        self.assertEqual(result['userApprovals'], {'build': True, 'unlock': True, 'flash': True})
        self.assertEqual(result['userApprovalScope'], 'approval-status-only')
        self.assertFalse(result['executionRequested'])
        self.assertEqual(result['status'], 'blocked-research-only')
        self.assertEqual(result['observedSelectedProperties'], {})
        for key in ['sourceBuildApproved', 'unlockApproved', 'flashApproved', 'deviceModified', 'romBuilt']:
            self.assertIs(result[key], False)

    def test_revoking_a_user_approval_is_preserved_not_coerced_to_true(self):
        record = json.loads(phone.APPROVALS.read_text()); record['approvals']['flash'] = False
        path = self.root/'approvals.json'; path.write_text(json.dumps(record))
        with patch.object(phone, 'APPROVALS', path):
            result = phone.assess({})
        self.assertFalse(result['userApprovals']['flash'])
        self.assertTrue(result['userApprovals']['build'])
        self.assertFalse(result['flashApproved']); self.assertFalse(result['executionRequested'])

    def test_approval_labels_cannot_claim_execution_readiness_or_another_model(self):
        record = json.loads(phone.APPROVALS.read_text()); path = self.root/'approvals.json'
        variants = [
            {**record, 'requestedModel': 'SM-A037F'},
            {**record, 'scope': 'verified-safe'},
            {**record, 'executionRequested': True},
            {**record, 'approvals': {'build': 'true', 'unlock': True, 'flash': True}},
            {**record, 'approvals': {'build': 1, 'unlock': True, 'flash': True}},
            {**record, 'approvals': {'build': True, 'unlock': True}},
            {**record, 'approvals': {**record['approvals'], 'deviceCompatible': True}},
        ]
        for value in variants:
            path.write_text(json.dumps(value))
            with self.subTest(value=value), patch.object(phone, 'APPROVALS', path), self.assertRaises(ValueError):
                phone.assess({})

    def test_user_sized_resources_are_blocked_not_claimed_fine(self):
        for disk_gib in [10, 19, 100]:
            resources = {**self.resources, 'freeDiskBytes': disk_gib*1024**3}
            result = phone.assess(self.props, resources, 'manual-selected-properties')
            self.assertFalse(result['resourceBudget']['diskMeetsPublishedAOSPBaseline'])
            self.assertFalse(result['resourceBudget']['memoryMeetsPublishedAOSPBaseline'])
            self.assertIn('do not start repo sync', ' '.join(result['blockers']))

    def test_even_unlocked_properties_and_large_runner_cannot_approve_a_rom(self):
        props = {**self.props, 'ro.boot.flash.locked': '0', 'ro.boot.vbmeta.device_state': 'unlocked'}
        resources = {**self.resources, 'memoryBytes': 128*1024**3, 'freeDiskBytes': 1024**4}
        result = phone.assess(props, resources, 'manual-selected-properties')
        self.assertTrue(result['resourceBudget']['diskMeetsPublishedAOSPBaseline'])
        for key in ['sourceBuildApproved', 'unlockApproved', 'flashApproved', 'deviceModified', 'romBuilt', 'carrierVoLTEVerified', 'dailyDriverAcceptanceVerified', 'stockSecuritySupportAssumed']:
            self.assertIs(result[key], False)
        self.assertEqual(result['status'], 'blocked-research-only')

    def test_codename_family_name_ds_suffix_and_u_variant_do_not_alias(self):
        for model, codename in [('SM-A035F', 'a03'), ('SM-A037F', 'a03s'), ('SM-A037U', 'a03su'), ('SM-A037U1/DS', 'a03su')]:
            props = {**self.props, 'ro.product.model': model, 'ro.product.device': codename}
            result = phone.assess(props, origin='manual-selected-properties')
            self.assertFalse(result['exactModelMatches']); self.assertFalse(result['flashApproved'])
        result = phone.assess({**self.props, 'ro.product.device': 'a03s'}, origin='manual-selected-properties')
        self.assertIn('differs from', ' '.join(result['blockers']))

    def test_full_dumps_and_identifier_keys_are_refused_without_echoing_values(self):
        for key in ['ro.serialno', 'ro.boot.serialno', 'imei', 'imsi', 'phoneNumber', 'ro.build.fingerprint', 'carrierAccount']:
            with self.subTest(key=key), self.assertRaises(ValueError) as error:
                phone.selected_properties({**self.props, key: 'PRIVATE_VALUE_NOT_FOR_OUTPUT'})
            self.assertNotIn('PRIVATE_VALUE_NOT_FOR_OUTPUT', str(error.exception))

    def test_property_injection_control_characters_urls_and_long_identifiers_refused(self):
        for value in ['$(reboot)', 'a03su\nsecret', 'https://evil.example', '123456789012345', 'private_imei', 'x'*129]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                phone.selected_properties({**self.props, 'ro.product.device': value})
        with self.assertRaises(ValueError): phone.selected_properties({'ro.build.version.security_patch': '2025-02-31'})
        with self.assertRaises(ValueError): phone.selected_properties({'ro.product.device': True})

    def test_missing_properties_and_no_device_remain_unknown(self):
        result = phone.assess({})
        self.assertEqual(result['factsOrigin'], 'not-collected'); self.assertEqual(result['observedSelectedProperties'], {})
        self.assertIn('not collected', ' '.join(result['blockers']))
        with self.assertRaises(ValueError): phone.assess(self.props)
        with self.assertRaises(ValueError): phone.assess({}, origin='independent-device-proof')

    def test_only_fixed_adb_getprop_calls_are_possible_with_explicit_collection(self):
        def adb(argv, **kwargs):
            self.assertEqual(argv[:3], ['adb', 'shell', 'getprop']); self.assertEqual(len(argv), 4)
            self.assertIn(argv[3], phone.PATTERNS); self.assertTrue(kwargs['capture_output'])
            return subprocess.CompletedProcess(argv, 0, self.props.get(argv[3], '').encode()+b'\r\n', b'')
        with patch.object(phone.subprocess, 'run', side_effect=adb) as command:
            props = phone.collect_adb()
        self.assertEqual(command.call_count, len(phone.PATTERNS)); self.assertEqual(props, self.props)

    def test_adb_failure_does_not_expose_stderr_or_automatically_try_an_unlock(self):
        with patch.object(phone.subprocess, 'run', side_effect=subprocess.CalledProcessError(1, ['adb'], stderr=b'PRIVATE_DIAGNOSTIC')) as command:
            with self.assertRaises(ValueError) as error: phone.collect_adb()
        self.assertNotIn('PRIVATE_DIAGNOSTIC', str(error.exception)); self.assertEqual(command.call_count, 1)

    def test_local_json_is_bounded_regular_duplicate_free_and_allowlisted(self):
        path = self.root/'facts.json'; path.write_text(json.dumps(self.props)); self.assertEqual(phone.read_facts(path), self.props)
        link = self.root/'link.json'; link.symlink_to(path)
        with self.assertRaises(ValueError): phone.read_facts(link)
        for content in ['{"ro.product.model":"SM-A037U1","ro.product.model":"SM-A035F"}', '{}'*5000, '{"imei":"PRIVATE"}', '[]']:
            path.write_text(content)
            with self.assertRaises(ValueError): phone.read_facts(path)

    def test_resource_booleans_architecture_and_unmeasured_claims_cannot_pass(self):
        for key, value in [('memoryBytes', True), ('freeDiskBytes', -1), ('os', 'Android'), ('architecture', 'unknown')]:
            with self.subTest(key=key), self.assertRaises(ValueError): phone.validate_resources({**self.resources, key: value})
        arm = phone.assess({}, {**self.resources, 'architecture': 'aarch64'})
        self.assertFalse(arm['resourceBudget']['linuxX64Host'])

    def test_default_cli_is_offline_no_device_and_never_replaces_stale_output(self):
        with patch.object(phone, 'collect_adb', side_effect=AssertionError('no USB default')):
            with patch('sys.argv', ['preflight.py']), contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertEqual(phone.main(), 0)
        self.assertEqual(json.loads(output.getvalue())['observedSelectedProperties'], {})
        path = self.root/'report.json'; phone.write_report(path, {'original': True})
        with self.assertRaises(ValueError): phone.write_report(path, {})
        self.assertEqual(json.loads(path.read_text()), {'original': True})

    def test_saved_reports_are_owner_only_even_with_a_permissive_umask(self):
        path = self.root/'private-report.json'
        old = os.umask(0)
        try: phone.write_report(path, phone.assess({}))
        finally: os.umask(old)
        self.assertEqual(path.stat().st_mode & 0o777, 0o600)
        link = self.root/'report-link.json'; link.symlink_to(self.root/'absent.json')
        with self.assertRaises(ValueError): phone.write_report(link, {})
        self.assertFalse((self.root/'absent.json').exists())

    def test_over_nested_json_is_refused_with_no_raw_input_or_traceback(self):
        path = self.root/'nested.json'; path.write_text('['*2000+'0'+']'*2000)
        with patch('sys.argv', ['preflight.py','--facts',str(path)]), contextlib.redirect_stderr(io.StringIO()) as error, contextlib.redirect_stdout(io.StringIO()) as output:
            self.assertEqual(phone.main(), 2)
        self.assertEqual(output.getvalue(), ''); self.assertNotIn('Traceback', error.getvalue())

    def test_octoplus_release_lists_and_lock_operations_are_exact_not_prefix_matches(self):
        audit = json.loads(phone.PINS.with_name('octoplus-971.json').read_text())
        linked = audit['linkedAnnouncement']; older = audit['separateHistoricalU1Announcement']
        self.assertEqual(linked['version'], '4.0.8'); self.assertTrue(linked['publishedAtAsDisplayed'].startswith('2022-10-20'))
        self.assertEqual(linked['carrierScope'], 'Sprint'); self.assertIn('SM-A037U', linked['explicitModels'])
        self.assertNotIn('SM-A037U1', linked['explicitModels'])
        self.assertEqual(older['explicitModel'], 'SM-A037U1'); self.assertEqual(older['version'], '4.0.6')
        self.assertEqual(set(older['claimedPermanentCarrierCodes']), {'CCT','ATT','CHA','BAA'})
        self.assertFalse(linked['bootloaderUnlockClaimForRequestedModel']); self.assertFalse(audit['separateFRPAnnouncement']['bootloaderUnlockEquivalent'])

    def test_commercial_tool_marketing_cannot_satisfy_the_preflight(self):
        result = phone.assess(self.props, self.resources, 'manual-selected-properties')
        evidence = result['commercialToolSourceAudit']
        self.assertFalse(evidence['modelExplicitlyListedInLinkedRelease'])
        self.assertTrue(evidence['separateHistoricalU1NetworkClaim'])
        self.assertFalse(evidence['bootloaderUnlockVerified']); self.assertFalse(evidence['officialImplementationSourceVerified'])
        self.assertFalse(result['unlockApproved']); self.assertFalse(result['flashApproved'])

    def test_readme_only_advertisement_is_not_audited_software_or_a_malware_verdict(self):
        audit = json.loads(phone.PINS.with_name('octoplus-971.json').read_text())
        github = audit['githubAudit']; candidate = github['accessibleIndexedCandidate']
        self.assertEqual({v['path'] for v in candidate['files']}, {'README.md', 'profile/README.md'})
        self.assertFalse(candidate['implementationSourcePresent']); self.assertFalse(candidate['downloadLinksFollowed'])
        self.assertFalse(candidate['publisherRelationshipVerified']); self.assertIn('Not classified as proven malware', candidate['finding'])
        for field in ['deviceModified','octoplusInstalledOrExecuted','phoneIdentifiersSent','bootloaderUnlockVerified','networkUnlockVerified','customRomCompatibilityVerified']:
            self.assertIs(audit[field], False)

    def test_workflow_is_only_research_tests_not_a_placeholder_build_or_secret_device_log(self):
        text = (ROOT/'.github/workflows/mobile-rom-preflight.yml').read_text()
        for expected in ['persist-credentials: false', 'contents: read', 'test_mobile_a03s_preflight.py', '--measure-host']:
            self.assertIn(expected, text)
        for forbidden in ['repo sync', 'mka bacon', '--read-only-adb', 'free-disk-space@', 'contents: write', 'pull_request_target']:
            self.assertNotIn(forbidden, text)


if __name__ == '__main__': unittest.main()
