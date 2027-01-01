#!/usr/bin/env python3
"""Static acceptance controls for the Capsule Town Android client APK project."""
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
APP = REPO / "apps" / "capsule-town-android"
WORKFLOW = REPO / ".github" / "workflows" / "capsule-town-android-apk.yml"


def read(path):
    return Path(path).read_text(encoding="utf-8")


class CapsuleTownAndroidControls(unittest.TestCase):
    def test_manifest_and_permissions(self):
        manifest = read(APP / "app/src/main/AndroidManifest.xml")
        self.assertIn("android.permission.INTERNET", manifest)
        self.assertIn('android:name=".CapsuleTownApp"', manifest)
        self.assertIn('android:name=".MainActivity"', manifest)
        # Assert no dangerous or unnecessary permissions
        self.assertNotIn("READ_CONTACTS", manifest)
        self.assertNotIn("RECORD_AUDIO", manifest)
        self.assertNotIn("ACCESS_FINE_LOCATION", manifest)
        self.assertNotIn("CAMERA", manifest)

    def test_build_gradle_configuration(self):
        gradle = read(APP / "app/build.gradle.kts")
        self.assertIn('namespace = "town.capsule.app"', gradle)
        self.assertIn("compileSdk = 36", gradle)
        self.assertIn("minSdk = 26", gradle)
        self.assertIn("compose = true", gradle)

    def test_version_catalog(self):
        toml = read(APP / "gradle/libs.versions.toml")
        self.assertIn("agp =", toml)
        self.assertIn("kotlin =", toml)
        self.assertIn("compose =", toml)
        self.assertIn("robolectric =", toml)

    def test_archive_architecture(self):
        archiver = read(APP / "app/src/main/java/town/capsule/app/archive/CapsuleArchiver.kt")
        self.assertIn("class CapsuleArchiver", archiver)
        self.assertIn("ArchivePlanner.plan", archiver)
        self.assertIn("TarWriter.write", archiver)

        planner = read(APP / "app/src/main/java/town/capsule/app/archive/ArchivePlanner.kt")
        self.assertIn("object ArchivePlanner", planner)
        self.assertIn("hiddenAllowed", planner)
        self.assertIn("MAX_UNCOMPRESSED", planner)

        matcher = read(APP / "app/src/main/java/town/capsule/app/archive/IgnoreMatcher.kt")
        self.assertIn("class IgnoreMatcher", matcher)
        self.assertIn("isIgnored", matcher)

    def test_gemini_tofu_and_client(self):
        client = read(APP / "app/src/main/java/town/capsule/app/gemini/GeminiClient.kt")
        self.assertIn("class GeminiClient", client)
        self.assertIn("TrustOnFirstUse", client)

        pinstore = read(APP / "app/src/main/java/town/capsule/app/gemini/PinStore.kt")
        self.assertIn("class PinStore", pinstore)
        self.assertIn("fun pin(", pinstore)
        self.assertIn("fun pinned(", pinstore)

        compare = read(APP / "app/src/main/java/town/capsule/app/gemini/FingerprintCompare.kt")
        self.assertIn("object FingerprintCompare", compare)
        self.assertIn("enum class ComparisonVerdict", compare)

    def test_ci_workflow_targets_capsule_town_apk(self):
        workflow = read(WORKFLOW)
        self.assertIn("apps/capsule-town-android/**", workflow)
        self.assertIn("testDebugUnitTest", workflow)
        self.assertIn("assembleDebug", workflow)
        self.assertIn("APK_CAP_BYTES", workflow)


if __name__ == "__main__":
    unittest.main()
