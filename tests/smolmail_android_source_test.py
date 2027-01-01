#!/usr/bin/env python3
"""Static acceptance controls for the Smolmail Android client APK project."""
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
APP = REPO / "apps" / "smolmail-android"
WORKFLOW = REPO / ".github" / "workflows" / "smolmail-android-apk.yml"


def read(path):
    return Path(path).read_text(encoding="utf-8")


class SmolmailAndroidControls(unittest.TestCase):
    def test_manifest_and_permissions(self):
        manifest = read(APP / "app/src/main/AndroidManifest.xml")
        self.assertIn('android.permission.INTERNET', manifest)
        self.assertIn('android:name=".MainActivity"', manifest)
        self.assertIn('android:allowBackup="false"', manifest)
        # Assert no dangerous permissions
        self.assertNotIn('READ_CONTACTS', manifest)
        self.assertNotIn('RECORD_AUDIO', manifest)
        self.assertNotIn('ACCESS_FINE_LOCATION', manifest)
        self.assertNotIn('CAMERA', manifest)

    def test_build_gradle_configuration(self):
        gradle = read(APP / "app/build.gradle")
        self.assertIn("namespace 'org.arena.smolmail'", gradle)
        self.assertIn("compileSdk 34", gradle)
        self.assertIn("minSdk 26", gradle)
        self.assertIn("JavaVersion.VERSION_17", gradle)

    def test_smolmail_cryptographic_invariants_in_java(self):
        crypto = read(APP / "app/src/main/java/org/arena/smolmail/SmolCrypto.java")
        self.assertIn('public static final byte[] MAGIC = "SMOL"', crypto)
        self.assertIn('public static final int ENVELOPE_VERSION = 1', crypto)
        self.assertIn('public static final int PAYLOAD_VERSION = 1', crypto)
        self.assertIn('public static final int PAD_TO = 1024', crypto)
        self.assertIn('public static final int MAX_ENVELOPE = 768 * 1024', crypto)
        self.assertIn('ed25519PkToX25519', crypto)
        self.assertIn('ed25519SeedToX25519', crypto)
        self.assertIn('scalarmultX25519', crypto)
        self.assertIn('hkdfSha256', crypto)
        self.assertIn('chacha20Poly1305Encrypt', crypto)
        self.assertIn('chacha20Poly1305Decrypt', crypto)
        self.assertIn('parseFrontmatter', crypto)
        self.assertIn('ed25519Sign', crypto)
        self.assertIn('ed25519Verify', crypto)
        self.assertIn('deriveEd25519PublicKey', crypto)

    def test_identity_generator_and_seed_import_export(self):
        mailbox = read(APP / "app/src/main/java/org/arena/smolmail/SmolMailbox.java")
        self.assertIn('generateNewIdentity', mailbox)
        self.assertIn('importIdentity', mailbox)
        self.assertIn('exportMasterSeedHex', mailbox)

        activity = read(APP / "app/src/main/java/org/arena/smolmail/MainActivity.java")
        self.assertIn('Generate New Identity', activity)
        self.assertIn('Import Master Seed', activity)
        self.assertIn('Copy Master Seed', activity)

    def test_address_resolver_and_contacts_architecture(self):
        mailbox = read(APP / "app/src/main/java/org/arena/smolmail/SmolMailbox.java")
        self.assertIn('resolveAddress', mailbox)
        self.assertIn('ResolvedAddress', mailbox)
        self.assertIn('Contact', mailbox)
        self.assertIn('saveContact', mailbox)
        self.assertIn('listContacts', mailbox)
        self.assertIn('deleteContact', mailbox)

        activity = read(APP / "app/src/main/java/org/arena/smolmail/MainActivity.java")
        self.assertIn('resolveAddress', activity)
        self.assertIn('Save Contact', activity)

    def test_contacts_tab_and_persisted_server_settings(self):
        activity = read(APP / "app/src/main/java/org/arena/smolmail/MainActivity.java")
        self.assertIn('CONTACTS', activity)
        self.assertIn('createTabButton("Contacts"', activity)
        self.assertIn('private void renderContacts()', activity)
        self.assertIn('getSharedPreferences(SETTINGS_FILE, MODE_PRIVATE)', activity)
        self.assertIn('.putString("spool_host", spoolHost)', activity)
        self.assertIn('.putInt("spool_port", spoolPort)', activity)
        self.assertIn("Contact's spool host", activity)
        self.assertIn("Contact's spool port", activity)
        self.assertIn('mailbox.saveContact(name, key, host, port)', activity)

    def test_protocol_implements_all_five_operations(self):
        proto = read(APP / "app/src/main/java/org/arena/smolmail/SmolProtocol.java")
        self.assertIn('100 CHALLENGE', proto)
        self.assertIn('"AUTH "', proto)
        self.assertIn('"SEND "', proto)
        self.assertIn('"LIST\\r\\n"', proto)
        self.assertIn('"RECV "', proto)
        self.assertIn('"DELE "', proto)
        self.assertIn('"QUIT\\r\\n"', proto)

    def test_main_activity_architecture(self):
        activity = read(APP / "app/src/main/java/org/arena/smolmail/MainActivity.java")
        self.assertIn('renderInbox', activity)
        self.assertIn('renderCompose', activity)
        self.assertIn('renderIdentity', activity)
        self.assertIn('syncSpool', activity)
        self.assertIn('sendMessage', activity)

    def test_server_pinning_and_requests_tier(self):
        mailbox = read(APP / "app/src/main/java/org/arena/smolmail/SmolMailbox.java")
        self.assertIn('po3cxpzjrt73dypt2rplskbkywizr44afhqthaa5x47mfpe4kesq', mailbox)
        self.assertIn('po3c xpzj rt73 dypt 2rpl', mailbox)
        self.assertIn('pinServer', mailbox)
        self.assertIn('getPinnedServerKey', mailbox)
        self.assertIn('isServerPinned', mailbox)
        self.assertIn('isCorrespondentAccepted', mailbox)
        self.assertIn('acceptCorrespondent', mailbox)

        activity = read(APP / "app/src/main/java/org/arena/smolmail/MainActivity.java")
        self.assertIn('createPinningBanner', activity)
        self.assertIn('Requests (7-day)', activity)
        self.assertIn('Accept Sender', activity)

    def test_base32_and_spec_envelope_guards(self):
        crypto = read(APP / "app/src/main/java/org/arena/smolmail/SmolCrypto.java")
        self.assertIn('bytesToBase32', crypto)
        self.assertIn('base32ToBytes', crypto)
        self.assertIn('formatFingerprint', crypto)
        self.assertIn('formatShortFingerprint', crypto)
        self.assertIn('Low-order ephemeral X25519 point rejected', crypto)
        self.assertIn('All-zero X25519 shared secret rejected', crypto)
        self.assertIn('Envelope timestamp skewed into future', crypto)

    def test_ci_workflow_targets_smolmail_apk(self):
        workflow = read(WORKFLOW)
        self.assertIn("apps/smolmail-android/**", workflow)
        self.assertIn("testDebugUnitTest", workflow)
        self.assertIn("assembleDebug", workflow)
        self.assertIn("APK_CAP_BYTES", workflow)


if __name__ == "__main__":
    unittest.main()
