"""Offline validation tests. No requests are made and no DEM is fabricated."""
import importlib.util
from pathlib import Path
import unittest

SPEC = importlib.util.spec_from_file_location("acquire_dalton", Path(__file__).resolve().parents[1] / "tools/acquire-dalton-dem.py")
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


class AcquisitionBounds(unittest.TestCase):
    def test_only_official_https_and_no_credentials(self):
        for url in [MOD.USGS, MOD.CITY + "/HikingTrails_Glendora/FeatureServer/0"]:
            self.assertEqual(MOD.checked_url(url), url)
        for url in ["http://elevation.nationalmap.gov/", "https://example.com/a.tif",
                    "https://elevation.nationalmap.gov.evil.example/a",
                    "https://user:secret@elevation.nationalmap.gov/a", "file:///tmp/a",
                    "https://elevation.nationalmap.gov:8080/a", MOD.USGS + "#fragment"]:
            with self.assertRaises(ValueError, msg=url):
                MOD.checked_url(url)

    def test_pixel_center_decimation_retains_last_row(self):
        self.assertEqual(MOD.grid_indices(10), [0, 4, 8, 9])
        self.assertEqual(MOD.grid_indices(9), [0, 4, 8])
        for size, stride in [(1, 4), (8, 0)]:
            with self.assertRaises(ValueError):
                MOD.grid_indices(size, stride)

    def test_incomplete_wrong_crs_and_nonfinite_features_fail_closed(self):
        valid = {"spatialReference": {"wkid": 4326}, "features": [{"geometry": {
            "paths": [[[-117.83, 34.17], [-117.82, 34.18]]]}}]}
        self.assertEqual(len(MOD.validate_features(valid, "trails")), 1)
        for bad in [dict(valid, exceededTransferLimit=True),
                    dict(valid, spatialReference={"wkid": 2229}),
                    dict(valid, features=[{"geometry": {"paths": [[[float("nan"), 34.1], [-117.8, 34.2]]]}}]),
                    dict(valid, features=[{"geometry": {"paths": [[[0, 34.1], [-117.8, 34.2]]]}}])]:
            with self.assertRaises(ValueError):
                MOD.validate_features(bad, "trails")

    def test_fixed_region_is_bounded_and_includes_baldy(self):
        w, s, e, n = MOD.BBOX_WGS84
        self.assertLess(e-w, .3)
        self.assertLess(n-s, .2)
        self.assertTrue(w < -117.80834 < e and s < 34.17265 < n)
        self.assertTrue(w < -117.646 < e and s < 34.288 < n)
        self.assertEqual(MOD.REFERENCE_DATE, "2026-11-17")


if __name__ == "__main__":
    unittest.main()
