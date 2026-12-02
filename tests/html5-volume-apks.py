#!/usr/bin/env python3
"""Synthetic ZIP controls for the independent checker, not compiled Android APKs."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import warnings
import zipfile

SPEC = importlib.util.spec_from_file_location("volume_check", Path(__file__).resolve().parents[1] / "scripts/verify-html5-volume-apks.py")
volume_check = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(volume_check)


class VolumeApkTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "config").mkdir()
        self.inventory = ["alpha", "beta", "gamma"]
        self.manifest = {"schema": 1, "volumes": [self.volume(1, ["alpha", "beta"]), self.volume(2, ["gamma"])]}
        self.save_config()
        for slug in self.inventory:
            source = self.root / "public/apps" / slug
            (source / "vendor").mkdir(parents=True)
            (source / "index.html").write_text(f"<!doctype html><title>{slug}</title>")
            (source / "vendor/core.js").write_text("// synthetic public fixture\n")
        self.apk = self.root / "synthetic-volume.zip"

    @staticmethod
    def volume(number, slugs):
        return {"number": number, "profile": f"volume{number}", "androidFlavor": "public" if number == 1 else "volume2", "applicationId": "org.arena.html5launcher" + ("" if number == 1 else ".volume2"), "title": f"HTML5 Offline Library · Volume {number}", "summary": "Synthetic checker fixture", "slugs": slugs}

    def save_config(self):
        (self.root / "config/public-app-inventory.json").write_text(json.dumps({"slugs": self.inventory}))
        (self.root / "config/html5-offline-volumes.json").write_text(json.dumps(self.manifest))

    def entries(self, number=1):
        volume = self.manifest["volumes"][number - 1]
        catalog = {"version": 1, "profile": volume["profile"], "networkEnabled": False, "title": volume["title"], "volume": {"number": number, "total": 2, "summary": volume["summary"], "applicationId": volume["applicationId"]}, "apps": [{"slug": slug, "host": f"app-{slug}.invalid"} for slug in volume["slugs"]]}
        entries = {"assets/launcher/catalog.json": json.dumps(catalog).encode()}
        for slug in volume["slugs"]:
            for file in (self.root / "public/apps" / slug).rglob("*"):
                if file.is_file():
                    entries[f"assets/apps/{slug}/{file.relative_to(self.root / 'public/apps' / slug).as_posix()}"] = file.read_bytes()
        return entries

    def write(self, entries):
        with zipfile.ZipFile(self.apk, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for name, content in entries.items():
                archive.writestr(name, content)

    def check(self, number=1):
        return volume_check.verify_volume(self.apk, f"volume{number}", self.root)

    def test_both_exact_source_sets_and_independent_ids_pass(self):
        for number, count in ((1, 2), (2, 1)):
            self.write(self.entries(number))
            result = self.check(number)
            self.assertEqual(result["apps"], count)
            self.assertEqual(result["appFiles"], count * 2)
            self.assertEqual(result["applicationId"], self.manifest["volumes"][number - 1]["applicationId"])
            self.assertTrue(result["sourceAppBytesVerified"])
            self.assertEqual(len(result["sha256"]), 64)

    def test_changed_missing_extra_and_cross_volume_app_bytes_refused(self):
        for operation in ("changed", "missing", "extra", "cross-volume"):
            with self.subTest(operation=operation):
                entries = self.entries()
                if operation == "changed":
                    entries["assets/apps/alpha/index.html"] = b"not the reviewed source"
                elif operation == "missing":
                    del entries["assets/apps/alpha/vendor/core.js"]
                elif operation == "extra":
                    entries["assets/apps/alpha/unreviewed.js"] = b"unreviewed"
                else:
                    entries["assets/apps/gamma/index.html"] = b"belongs in the other volume"
                self.write(entries)
                with self.assertRaisesRegex(ValueError, "file set|bytes differ"):
                    self.check()

    def test_catalog_profile_network_identity_origin_and_metadata_changes_refused(self):
        changes = (
            lambda c: c.update(profile="public"), lambda c: c.update(networkEnabled=True),
            lambda c: c.update(title="Unreviewed title"),
            lambda c: c["volume"].update(applicationId="same.id.for.both"),
            lambda c: c["apps"].pop(), lambda c: c["apps"].append(copy.deepcopy(c["apps"][0])),
            lambda c: c["apps"][0].update(host="catalog.invalid"),
        )
        for change in changes:
            entries = self.entries()
            catalog = json.loads(entries["assets/launcher/catalog.json"])
            change(catalog)
            entries["assets/launcher/catalog.json"] = json.dumps(catalog).encode()
            self.write(entries)
            with self.assertRaises(ValueError):
                self.check()

    def test_invalid_manifest_members_and_application_identity_refused(self):
        original = copy.deepcopy(self.manifest)
        for change in (
            lambda m: m["volumes"][0]["slugs"].pop(),
            lambda m: m["volumes"][1]["slugs"].append("alpha"),
            lambda m: m["volumes"][0].update(applicationId="changed.id"),
            lambda m: m["volumes"][0].update(slugs=["../escape", "beta"]),
        ):
            self.manifest = copy.deepcopy(original)
            self.write(self.entries())
            change(self.manifest)
            self.save_config()
            with self.assertRaises(ValueError):
                self.check()

    def test_duplicate_zip_entries_empty_oversize_and_wrong_profile_refused(self):
        self.write(self.entries())
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            with zipfile.ZipFile(self.apk, "a") as archive:
                archive.writestr("assets/apps/alpha/index.html", b"duplicate")
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            self.check()
        self.apk.write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "100000000"):
            self.check()
        with self.apk.open("wb") as stream:
            stream.seek(100_000_000)
            stream.write(b"\0")
        with self.assertRaisesRegex(ValueError, "100000000"):
            self.check()
        self.write(self.entries())
        with self.assertRaisesRegex(ValueError, "volume1 or volume2"):
            volume_check.verify_volume(self.apk, "public", self.root)


if __name__ == "__main__":
    unittest.main(verbosity=2)
