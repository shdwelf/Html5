#!/usr/bin/env python3
"""Independently verify the saved Dalton GeoTIFF, exact decimated heights and receipts offline."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path


def verify(directory: Path) -> dict:
    import numpy as np
    import rasterio
    manifest = json.loads((directory / "acquisition-manifest.json").read_text())
    required = {"usgs-3dep.tif", "dem-grid.f32", "dem-provenance.json", "usgs-service.json",
                "usgs-export-response.json", "usgs-source-catalog.json", "city-trails-schema.json", "city-trails-response.json"}
    if not required.issubset(manifest):
        raise ValueError("Missing required acquisition evidence")
    for name, entry in manifest.items():
        if Path(name).name != name or not 0 < entry["bytes"] <= 16 * 1024 * 1024:
            raise ValueError("Unsafe or oversized acquisition manifest entry")
        raw = (directory / name).read_bytes()
        if len(raw) != entry["bytes"] or hashlib.sha256(raw).hexdigest() != entry["sha256"]:
            raise ValueError(f"Acquisition manifest mismatch: {name}")
    p = json.loads((directory / "dem-provenance.json").read_text())
    if (p["referenceDate"] != "2026-11-17" or p["requestedWgs84Bounds"] != [-117.86, 34.145, -117.595, 34.315]
            or p["returned"]["crs"] != "EPSG:32611" or p["mesh"]["verticalExaggeration"] != 1):
        raise ValueError("Unexpected source bounds/CRS/reference date/vertical scale")
    with rasterio.open(directory / "usgs-3dep.tif") as ds:
        if (ds.crs.to_epsg() != 32611 or list(ds.res) != [30, 30] or ds.dtypes != ("float32",)
                or ds.count != 1 or ds.width != p["returned"]["width"] or ds.height != p["returned"]["height"]
                or list(ds.transform)[:6] != p["returned"]["affine"] or list(ds.bounds) != p["returned"]["bounds"]):
            raise ValueError("GeoTIFF/header provenance mismatch")
        band = ds.read(1, masked=True)
        if np.ma.getmaskarray(band).any() or not np.isfinite(band).all():
            raise ValueError("NoData/nonfinite elevation")
        expected = np.asarray(band[np.ix_(p["mesh"]["rasterRows"], p["mesh"]["rasterColumns"])], dtype="<f4").tobytes()
        actual = (directory / "dem-grid.f32").read_bytes()
        if actual != expected or hashlib.sha256(actual).hexdigest() != p["mesh"]["sha256"]:
            raise ValueError("Mesh heights differ from the exact original raster pixel-center values")
        if float(band.min()) != p["returned"]["minimumMeters"] or float(band.max()) != p["returned"]["maximumMeters"]:
            raise ValueError("DEM extrema mismatch")
    spec = importlib.util.spec_from_file_location("acquire_dalton", Path(__file__).with_name("acquire-dalton-dem.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    for name, receipt in p["receipts"].items():
        mod.checked_url(receipt["url"])
        mod.checked_url(receipt["finalUrl"])
        if manifest[name]["sha256"] != receipt["sha256"] or receipt["httpStatus"] != 200:
            raise ValueError("Saved source response/receipt mismatch")
    trails = json.loads((directory / "city-trails-response.json").read_text())
    mod.validate_features(trails, "trails")
    result = {"verified": True, "raster": [ds.width, ds.height], "meshSamples": len(actual)//4,
              "trailFeatures": len(trails["features"]), "rasterSha256": manifest["usgs-3dep.tif"]["sha256"]}
    print(json.dumps(result))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    try:
        verify(parser.parse_args().directory)
    except Exception as error:
        print("::error title=DEM evidence verification::" + str(error).replace("\n", " ").replace("\r", " "))
        raise
