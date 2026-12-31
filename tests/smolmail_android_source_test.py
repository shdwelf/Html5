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

    def test_ci_workflow_targets_smolmail_apk(self):
        workflow = read(WORKFLOW)
        self.assertIn("apps/smolmail-android/**", workflow)
        self.assertIn("testDebugUnitTest", workflow)
        self.assertIn("assembleDebug", workflow)
        self.assertIn("APK_CAP_BYTES", workflow)


if __name__ == "__main__":
    unittest.main()
