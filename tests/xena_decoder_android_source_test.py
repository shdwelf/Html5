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
