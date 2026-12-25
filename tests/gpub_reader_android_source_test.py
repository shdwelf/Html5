#!/usr/bin/env python3
"""Static safety controls for the gpub-reader Android shell.

The APK is an offline WebView wrapper around the self-contained, CSP-pinned
gpub-reader.html asset. These tests pin that posture: zero manifest
permissions, blocked navigation, no JavaScript bridges, no content-provider
or cross-file access, a pinned reader-asset generation step in CI, and the
repo-wide 100 MB APK ceiling. They read source only; they never build or run
Android code and never touch the network.
"""
import re
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
APP = REPO / "apps" / "gpub-reader-android"
WORKFLOW = REPO / ".github" / "workflows" / "gpub-reader-apk.yml"


def read(path):
    return Path(path).read_text(encoding="utf-8")


class ManifestControls(unittest.TestCase):
    def setUp(self):
        self.manifest = read(APP / "app/src/main/AndroidManifest.xml")

    def test_no_permissions_at_all(self):
        self.assertNotIn("uses-permission", self.manifest)
        self.assertNotIn("android.permission", self.manifest)

    def test_no_network_or_cleartext(self):
        self.assertIn('android:usesCleartextTraffic="false"', self.manifest)
        self.assertNotIn("INTERNET", self.manifest)

    def test_only_reader_and_private_converter_activities(self):
        self.assertEqual(self.manifest.count("<activity"), 2)
        self.assertIn('android:name=".EpubConvertActivity"', self.manifest)
        self.assertIn('android:exported="false"', self.manifest)
        self.assertIn("android.intent.action.MAIN", self.manifest)
        self.assertIn("android.intent.category.LAUNCHER", self.manifest)
        # No content providers, services, or broadcast receivers.
        for tag in ("<provider", "<service", "<receiver"):
            self.assertNotIn(tag, self.manifest)

    def test_backup_disabled(self):
        self.assertIn('android:allowBackup="false"', self.manifest)


class WebViewControls(unittest.TestCase):
    def setUp(self):
        self.java = read(APP / "app/src/main/java/org/arena/gpubreader/MainActivity.java")

    def test_loads_only_the_packaged_asset(self):
        self.assertIn("file:///android_asset/gpub-reader.html", self.java)
        self.assertNotIn("http://", self.java.replace("http://schemas.android.com", ""))
        self.assertNotIn("https://", self.java)

    def test_blocks_all_navigation(self):
        overrides = re.findall(r"shouldOverrideUrlLoading\s*\(", self.java)
        self.assertGreaterEqual(len(overrides), 2, "both pre/post-24 variants blocked")
        self.assertRegex(self.java, r"shouldOverrideUrlLoading\(WebView view, String url\) \{\s*return true;")

    def test_no_javascript_bridge(self):
        self.assertNotRegex(self.java, r"\.addJavascriptInterface\s*\(")
        self.assertNotRegex(self.java, r"\.evaluateJavascript\s*\(")

    def test_storage_and_content_access_locked(self):
        self.assertIn("setDomStorageEnabled(false)", self.java)
        self.assertIn("setAllowContentAccess(false)", self.java)
        self.assertIn("setAllowFileAccessFromFileURLs(false)", self.java)
        self.assertIn("setAllowUniversalAccessFromFileURLs(false)", self.java)

    def test_file_chooser_uses_saf_without_extra_permissions(self):
        self.assertIn("onShowFileChooser", self.java)
        self.assertIn("ACTION_GET_CONTENT", self.java)
        self.assertIn("CATEGORY_OPENABLE", self.java)
        self.assertIn("EXTRA_LOCAL_ONLY", self.java)
        self.assertIn('"application/zip"', self.java, "picker allows ZIP bundles as well as .gpub books")
        self.assertNotIn("READ_EXTERNAL_STORAGE", self.java)
        self.assertNotIn("MANAGE_EXTERNAL_STORAGE", self.java)


class BuildControls(unittest.TestCase):
    def setUp(self):
        self.gradle = read(APP / "app/build.gradle")

    def test_sdk_pins(self):
        self.assertIn("compileSdk 34", self.gradle)
        self.assertIn("minSdk 24", self.gradle)
        self.assertIn("targetSdk 34", self.gradle)

    def test_application_id_and_version(self):
        self.assertIn("applicationId 'org.arena.gpubreader'", self.gradle)
        self.assertIn("versionCode 4", self.gradle)
        self.assertIn("versionName '1.3.0'", self.gradle)

    def test_metadata_editor_and_store_deflate_lzma_modes(self):
        converter = read(APP / "app/src/main/java/org/arena/gpubreader/EpubConvertActivity.java")
        engine = read(APP / "app/src/main/java/org/arena/gpubreader/Epub2GpubConverter.java")
        self.assertIn("metadataEditor", converter)
        self.assertIn("title, author, language, license, version", converter)
        self.assertIn("COMPRESSION_STORED", converter)
        self.assertIn("COMPRESSION_DEFLATED", converter)
        self.assertIn("COMPRESSION_LZMA", converter)
        self.assertIn("ZipEntry.STORED", engine)
        self.assertIn("ZipEntry.DEFLATED", engine)
        self.assertIn("LzmaZipWriter.write", engine)
        self.assertIn("LZMA — high compression", converter)
        self.assertIn("CRC32", engine)

    def test_generated_asset_is_wired(self):
        self.assertIn("generated/gpub-assets", self.gradle)

    def test_wrapper_distribution_is_sha256_pinned(self):
        props = read(APP / "gradle/wrapper/gradle-wrapper.properties")
        self.assertIn("gradle-8.7-bin.zip", props)
        self.assertIn("distributionSha256Sum=", props)

    def test_no_secrets_or_signing_material(self):
        for path in APP.rglob("*"):
            if path.is_file():
                self.assertNotRegex(
                    path.name.lower(),
                    r"keystore|\.jks$|\.keystore$",
                    f"no signing material committed: {path}")


class WorkflowControls(unittest.TestCase):
    def setUp(self):
        self.yml = read(WORKFLOW)

    def test_generates_the_reader_asset_before_gradle(self):
        self.assertIn("node tools/gpub-reader/build-gpub-reader.mjs", self.yml)
        self.assertIn("gpub-assets", self.yml)

    def test_runs_all_control_suites(self):
        self.assertIn("npm ci --ignore-scripts", self.yml)
        self.assertIn("tests/gpub-reader.test.mjs", self.yml)
        self.assertIn("tests/gpub-reader-ui.test.mjs", self.yml)
        self.assertIn("epub2gpub_test.py", self.yml)
        self.assertIn("gpub_reader_android_source_test.py", self.yml)
        self.assertIn("testDebugUnitTest", self.yml)

    def test_enforces_lint_and_apk_cap(self):
        self.assertIn("lintDebug", self.yml)
        self.assertIn("104857600", self.yml, "100 MB APK ceiling enforced")

    def test_records_sha256_provenance(self):
        self.assertIn("sha256sum", self.yml)

    def test_read_only_contents_permission(self):
        self.assertRegex(self.yml, r"permissions:\s*\n\s*contents: read")


class ReaderAssetContract(unittest.TestCase):
    """The packaged page must stay the CSP-pinned offline build."""

    def test_builder_emits_csp_and_no_network(self):
        import json
        import subprocess
        out = subprocess.run(
            ["node", "tools/gpub-reader/build-gpub-reader.mjs"],
            cwd=REPO, capture_output=True, text=True, check=True)
        self.assertIn("Built", out.stdout)
        html = read(REPO / "build/gpub-reader/gpub-reader.html")
        self.assertIn("Content-Security-Policy", html)
        self.assertIn("connect-src 'none'", html)
        self.assertIn("worker-src 'none'", html)
        self.assertNotIn("localStorage", html)
        self.assertNotIn("indexedDB", html)


if __name__ == "__main__":
    unittest.main()
