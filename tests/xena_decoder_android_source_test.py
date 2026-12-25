#!/usr/bin/env python3
"""Static acceptance controls for the Xena-only Android decoder."""
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
APP = REPO / "apps" / "xena-decoder-android"
WORKFLOW = REPO / ".github" / "workflows" / "xena-decoder-apk.yml"


def read(path):
    return Path(path).read_text(encoding="utf-8")


class XenaOnlyControls(unittest.TestCase):
    def test_app_enforces_xena_extension_and_xena_parser(self):
        source = read(APP / "app/src/main/java/org/arena/xenadecoder/MainActivity.java")
        self.assertIn('endsWith(".xena")', source)
        self.assertIn("XenaDecoder.decode", source)
        self.assertNotIn("GraspGlDecoder", source)
        self.assertNotIn("ACTION_RUN", source)

    def test_real_drive_wrapper_fixture_is_pinned_for_native_tests(self):
        import hashlib
        fixture = APP / "app/src/test/resources/org/arena/xenadecoder/drive-about.txt_Binary.xena"
        self.assertTrue(fixture.is_file())
        self.assertEqual(
            hashlib.sha256(fixture.read_bytes()).hexdigest(),
            "1dfd921ac5025d55677179bb33fa289717ece53e6b983e271160402d43150835",
        )
        tests = read(APP / "app/src/test/java/org/arena/xenadecoder/XenaDecoderTest.java")
        self.assertIn("decodesRealXenaWrapperFromDriveArchive", tests)

    def test_new_version_accepts_wrappers_and_zip_bundles_but_not_raw_inputs(self):
        gradle = read(APP / "app/build.gradle")
        self.assertIn("versionCode 4", gradle)
        self.assertIn("versionName '1.3.0'", gradle)
        source = read(APP / "app/src/main/java/org/arena/xenadecoder/MainActivity.java")
        self.assertIn('endsWith(".xena")', source)
        self.assertIn('endsWith(".zip")', source)
        self.assertIn("application/zip", source)
        self.assertNotIn("EXTRA_LOCAL_ONLY", source)
        self.assertIn("XenaZipBundle.listXenaEntries", source)
        self.assertIn("XenaZipBundle.copyXenaEntry", source)
        self.assertIn("Raw .GL and .EXE inputs are not accepted", source)
        self.assertNotIn("ACTION_RUN", source)

    def test_bundle_reader_is_bounded_and_supports_only_store_deflate(self):
        bundle = read(APP / "app/src/main/java/org/arena/xenadecoder/XenaZipBundle.java")
        self.assertIn("MAX_ARCHIVE_BYTES", bundle)
        self.assertIn("MAX_MEMBER_BYTES", bundle)
        self.assertIn("MAX_TOTAL_EXPANDED_BYTES", bundle)
        self.assertIn("MAX_ENTRY_COUNT", bundle)
        self.assertIn("ZipEntry.STORED", bundle)
        self.assertIn("ZipEntry.DEFLATED", bundle)
        self.assertIn("validateName", bundle)
        tests = read(APP / "app/src/test/java/org/arena/xenadecoder/XenaZipBundleTest.java")
        self.assertIn("listsOnlyXenaMembersAcrossStoreAndDeflate", tests)
        self.assertIn("rejectsRawFileSelectionAndUnsafePaths", tests)

    def test_no_permissions_or_network(self):
        manifest = read(APP / "app/src/main/AndroidManifest.xml")
        self.assertNotIn("uses-permission", manifest)
        self.assertNotIn("android.permission", manifest)

    def test_ci_builds_and_tests_only_the_xena_app(self):
        workflow = read(WORKFLOW)
        self.assertIn("apps/xena-decoder-android", workflow)
        self.assertIn("testDebugUnitTest", workflow)
        self.assertIn("assembleDebug lintDebug", workflow)
        self.assertNotIn("GraspGlDecoder", workflow)


if __name__ == "__main__":
    unittest.main()
