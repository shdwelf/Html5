"""Offline tests against copies of the actual retained raster, not synthetic elevation."""
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import shutil
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/sgv/dalton-dem"
SPEC = importlib.util.spec_from_file_location("verify_dalton", ROOT / "tools/verify-dalton-dem.py")
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


class SavedEvidence(unittest.TestCase):
    def setUp(self):
        (ROOT / ".cache").mkdir(exist_ok=True)
        self.tmp = tempfile.TemporaryDirectory(prefix="dalton-evidence-test-", dir=ROOT / ".cache")
        self.directory = Path(self.tmp.name)
        shutil.copytree(SOURCE, self.directory, dirs_exist_ok=True)

    def tearDown(self):
        self.tmp.cleanup()

    def read(self, name):
        return json.loads((self.directory / name).read_text())

    def rehash(self, name):
        raw = (self.directory / name).read_bytes()
        manifest = self.read("acquisition-manifest.json")
        manifest[name] = {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
        (self.directory / "acquisition-manifest.json").write_text(json.dumps(manifest))

    def change_provenance(self, change):
        value = self.read("dem-provenance.json")
        change(value)
        (self.directory / "dem-provenance.json").write_text(json.dumps(value))
        self.rehash("dem-provenance.json")

    def verify(self):
        with contextlib.redirect_stdout(io.StringIO()):
            return MOD.verify(self.directory)

    def test_real_retained_raster_and_exact_samples_verify(self):
        result = self.verify()
        self.assertTrue(result["verified"])
        self.assertEqual(result["raster"], [819, 635])
        self.assertEqual(result["meshSamples"], 32960)
        self.assertEqual(result["trailFeatures"], 13)

    def test_corruption_fails_the_saved_manifest(self):
        p = self.directory / "dem-grid.f32"
        raw = bytearray(p.read_bytes())
        raw[30] ^= 1
        p.write_bytes(raw)
        with self.assertRaisesRegex(ValueError, "manifest mismatch"):
            self.verify()

    def test_rehashed_modified_mesh_still_fails_independent_source_pixel_equality(self):
        p = self.directory / "dem-grid.f32"
        raw = bytearray(p.read_bytes())
        raw[30] ^= 1
        p.write_bytes(raw)
        self.rehash(p.name)
        self.change_provenance(lambda x: x["mesh"].update(sha256=hashlib.sha256(raw).hexdigest()))
        with self.assertRaisesRegex(ValueError, "exact original raster"):
            self.verify()

    def test_stride_change_is_not_accepted_as_the_original_decimation(self):
        self.change_provenance(lambda x: x["mesh"]["rasterRows"].__setitem__(1, 3))
        with self.assertRaisesRegex(ValueError, "stride-four"):
            self.verify()

    def test_wrong_transform_and_extrema_do_not_pass_by_rehashing_metadata(self):
        self.change_provenance(lambda x: x["returned"]["affine"].__setitem__(0, 1))
        with self.assertRaisesRegex(ValueError, "header provenance mismatch"):
            self.verify()
        shutil.copyfile(SOURCE / "dem-provenance.json", self.directory / "dem-provenance.json")
        self.change_provenance(lambda x: x["returned"].update(minimumMeters=1))
        with self.assertRaisesRegex(ValueError, "extrema mismatch"):
            self.verify()

    def test_nodata_in_a_copy_of_the_real_tiff_fails_before_mesh_use(self):
        import rasterio
        from rasterio.windows import Window
        import numpy as np
        p = self.directory / "usgs-3dep.tif"
        with rasterio.open(p, "r+") as ds:
            ds.write(np.array([[-9999]], dtype="float32"), 1, window=Window(0, 0, 1, 1))
        self.rehash(p.name)
        with self.assertRaisesRegex(ValueError, "NoData"):
            self.verify()

    def test_unofficial_url_and_missing_receipt_fail_closed(self):
        self.change_provenance(lambda x: x["receipts"]["usgs-3dep.tif"].update(url="https://example.com/invented.tif"))
        with self.assertRaisesRegex(ValueError, "allowlisted official HTTPS"):
            self.verify()
        self.change_provenance(lambda x: x["receipts"].pop("usgs-3dep.tif"))
        with self.assertRaisesRegex(ValueError, "Incomplete official source receipts"):
            self.verify()

    def test_manifest_traversal_and_missing_evidence_fail_before_use(self):
        manifest = self.read("acquisition-manifest.json")
        manifest["../escape.tif"] = {"bytes": 1, "sha256": "0" * 64}
        (self.directory / "acquisition-manifest.json").write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, "Unsafe"):
            self.verify()
        manifest.pop("../escape.tif")
        manifest.pop("usgs-3dep.tif")
        (self.directory / "acquisition-manifest.json").write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, "Missing required"):
            self.verify()


if __name__ == "__main__":
    unittest.main()
