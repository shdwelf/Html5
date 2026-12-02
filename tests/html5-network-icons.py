#!/usr/bin/env python3
"""Synthetic ZIP controls, not compiled APK acceptance."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

SPEC = importlib.util.spec_from_file_location("network_icons", Path(__file__).resolve().parents[1] / "scripts/verify-html5-network-icons.py")
checker = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(checker)


class NetworkIconTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.apk = Path(self.temp.name) / "synthetic.zip"
        self.content = b"synthetic PNG-only byte control" * 3000
        self.icons = {"apps/alpha/icon.png": self.content, "apps/beta/icon.png": self.content,
                      "apps/gamma/icon.png": b"small synthetic icon"}
        self.aliases = {"apps/beta/icon.png": "apps/alpha/icon.png"}
        self.entries = {"assets/apps/alpha/icon.png": self.content, "assets/apps/gamma/icon.png": self.icons["apps/gamma/icon.png"]}

    def write(self, aliases=None, entries=None, manifest=None):
        with zipfile.ZipFile(self.apk, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("assets/launcher/icon-aliases.json", manifest if manifest is not None else json.dumps({"schema": 1, "aliases": self.aliases if aliases is None else aliases}))
            for name, content in (self.entries if entries is None else entries).items():
                archive.writestr(name, content)

    def test_exact_bytes_pass_for_every_direct_and_aliased_icon(self):
        self.write()
        self.assertEqual(checker.verify_icons(self.apk, self.icons), {"iconsVerified": 3, "bytePreservingAliases": 1})

    def test_altered_missing_unreviewed_and_redundant_bytes_refused(self):
        for change in ("alter", "missing", "extra", "redundant"):
            with self.subTest(change=change):
                entries = dict(self.entries)
                if change == "alter": entries["assets/apps/alpha/icon.png"] = b"wrong bytes"
                if change == "missing": del entries["assets/apps/alpha/icon.png"]
                if change == "extra": entries["assets/apps/unreviewed/icon.png"] = b"not approved"
                if change == "redundant": entries["assets/apps/beta/icon.png"] = self.content
                self.write(entries=entries)
                with self.assertRaises((ValueError, KeyError)): checker.verify_icons(self.apk, self.icons)

    def test_wrong_schema_and_every_changed_alias_set_refused(self):
        for aliases in ({}, {"apps/alpha/icon.png": "apps/beta/icon.png"},
                        {"apps/beta/icon.png": "apps/gamma/icon.png"},
                        {"apps/beta/icon.png": "apps/alpha/icon.png", "apps/alpha/icon.png": "apps/gamma/icon.png"},
                        {"apps/beta/../icon.png": "apps/alpha/icon.png"},
                        {"apps/beta/index.html": "apps/alpha/icon.png"}):
            with self.subTest(aliases=aliases):
                self.write(aliases=aliases)
                with self.assertRaises(ValueError): checker.verify_icons(self.apk, self.icons)
        self.write(manifest='{"schema":2,"aliases":{}}')
        with self.assertRaises(ValueError): checker.verify_icons(self.apk, self.icons)

    def test_duplicate_json_keys_refused(self):
        self.write(manifest='{"schema":1,"schema":1,"aliases":{}}')
        with self.assertRaisesRegex(ValueError, "Duplicate"): checker.verify_icons(self.apk, self.icons)


if __name__ == "__main__":
    unittest.main()
