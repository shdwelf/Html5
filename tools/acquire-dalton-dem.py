#!/usr/bin/env python3
"""Bounded, explicit public-data acquisition; never generates substitute elevations.

Run only when an actual network acquisition is wanted. The regular build/test path
is offline. Requires tools/requirements-dalton.txt. Raw replies and the Float32
GeoTIFF are retained alongside their SHA-256 hashes in the output directory.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

REFERENCE_DATE = "2026-11-17"
BBOX_WGS84 = (-117.86, 34.145, -117.595, 34.315)  # west, south, east, north
USGS = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer"
CITY = "https://gis.cityofglendora.org/arcgis/rest/services/Data"
ALLOWED_HOSTS = frozenset(("elevation.nationalmap.gov", "gis.cityofglendora.org"))
MAX_RASTER_BYTES = 16 * 1024 * 1024
MAX_JSON_BYTES = 8 * 1024 * 1024
PIXEL_METERS = 30
MESH_STRIDE = 4
USER_AGENT = "Html5-Dalton-public-terrain/1.0 (bounded USGS/City research; no tracking)"


def checked_url(url: str) -> str:
    p = urlsplit(url)
    if (p.scheme != "https" or p.hostname not in ALLOWED_HOSTS or p.username
            or p.password or p.port not in (None, 443) or p.fragment):
        raise ValueError("Only allowlisted official HTTPS endpoints are accepted")
    return url


class OfficialRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, checked_url(newurl))


def query_url(base: str, params: dict) -> str:
    return checked_url(base + "?" + urlencode(params))


def download(url: str, limit: int) -> tuple[bytes, dict]:
    """Size bounded, TLS verified, three attempts for transient server/network errors."""
    checked_url(url)
    for attempt in range(3):
        try:
            request = Request(url, headers={"User-Agent": USER_AGENT, "Accept-Encoding": "identity"})
            with build_opener(OfficialRedirects()).open(request, timeout=90) as response:
                checked_url(response.url)
                length = response.headers.get("Content-Length")
                if length and int(length) > limit:
                    raise ValueError("Official response exceeds acquisition byte limit")
                data = response.read(limit + 1)
                if not data or len(data) > limit:
                    raise ValueError("Empty or oversized official response")
                return data, {"url": url, "finalUrl": response.url,
                              "httpStatus": response.status, "bytes": len(data),
                              "sha256": hashlib.sha256(data).hexdigest(),
                              "contentType": response.headers.get("Content-Type"),
                              "serverDate": response.headers.get("Date"),
                              "receivedAtRuntimeUtc": datetime.now(timezone.utc).isoformat()}
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)
    raise RuntimeError("No official response")


def save_json_response(output: Path, name: str, url: str, receipts: dict) -> dict:
    data, receipt = download(url, MAX_JSON_BYTES)
    value = json.loads(data)
    if not isinstance(value, dict) or "error" in value:
        raise ValueError(f"{name}: official endpoint returned an error, not usable data")
    (output / name).write_bytes(data)
    receipts[name] = receipt
    return value


def grid_indices(length: int, stride: int = MESH_STRIDE) -> list[int]:
    if length < 2 or stride < 1:
        raise ValueError("Invalid raster grid dimensions/stride")
    values = list(range(0, length, stride))
    if values[-1] != length - 1:
        values.append(length - 1)
    return values


def validate_features(value: dict, kind: str) -> list:
    if value.get("exceededTransferLimit"):
        raise ValueError("Official feature response was truncated; acquisition is incomplete")
    sr = value.get("spatialReference", {})
    if sr.get("latestWkid", sr.get("wkid")) != 4326:
        raise ValueError("Official feature reply is not WGS84")
    features = value.get("features")
    if not isinstance(features, list) or len(features) > 2000:
        raise ValueError("Invalid/beyond-bounds feature count")
    for feature in features:
        geometry = feature.get("geometry", {})
        if kind == "trails":
            if not isinstance(geometry.get("paths"), list):
                raise ValueError("Expected official trail polylines")
            for path in geometry["paths"]:
                if len(path) < 2:
                    raise ValueError("Degenerate official trail path")
                for point in path:
                    if (len(point) < 2 or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in point[:2])
                            or not (-118.1 < point[0] < -117.4 and 34.0 < point[1] < 34.5)):
                        raise ValueError("Out-of-region/nonfinite trail coordinates")
    return features


def acquire(output: Path) -> None:
    # Delayed imports keep URL/boundary validation tests dependency-free.
    import numpy as np
    import rasterio
    from rasterio.warp import transform_bounds

    output.mkdir(parents=True, exist_ok=True)
    if any(output.iterdir()):
        raise ValueError("Use an empty output directory; existing evidence is never overwritten")
    receipts = {}
    service = save_json_response(output, "usgs-service.json", query_url(USGS, {"f": "pjson"}), receipts)
    if service.get("pixelType") != "F32" or service.get("bandCount") != 1:
        raise ValueError("USGS service no longer exposes one-band Float32 elevation")

    bounds = transform_bounds("EPSG:4326", "EPSG:32611", *BBOX_WGS84, densify_pts=21)
    xmin, ymin = (math.floor(v / PIXEL_METERS) * PIXEL_METERS for v in bounds[:2])
    xmax, ymax = (math.ceil(v / PIXEL_METERS) * PIXEL_METERS for v in bounds[2:])
    width, height = int((xmax - xmin) / PIXEL_METERS), int((ymax - ymin) / PIXEL_METERS)
    if not (2 <= width <= 1200 and 2 <= height <= 1200):
        raise ValueError("DEM request exceeds fixed research-area limits")
    envelope = {"xmin": BBOX_WGS84[0], "ymin": BBOX_WGS84[1],
                "xmax": BBOX_WGS84[2], "ymax": BBOX_WGS84[3], "spatialReference": {"wkid": 4326}}
    catalog_params = {"f": "pjson", "where": "Category=1", "geometry": json.dumps(envelope),
                      "geometryType": "esriGeometryEnvelope", "inSR": 4326,
                      "spatialRel": "esriSpatialRelIntersects", "outFields": "*",
                      "returnGeometry": "false", "resultRecordCount": 2000}
    catalog = save_json_response(output, "usgs-source-catalog.json", query_url(USGS + "/query", catalog_params), receipts)
    if catalog.get("exceededTransferLimit") or not catalog.get("features"):
        raise ValueError("USGS source-footprint inventory is incomplete/empty")
    export_params = {"f": "pjson", "bbox": f"{xmin},{ymin},{xmax},{ymax}",
                     "bboxSR": 32611, "imageSR": 32611, "size": f"{width},{height}",
                     "format": "tiff", "pixelType": "F32", "noData": -9999,
                     "interpolation": "RSP_BilinearInterpolation",
                     "renderingRule": json.dumps({"rasterFunction": "None"}),
                     "adjustAspectRatio": "false"}
    exported = save_json_response(output, "usgs-export-response.json", query_url(USGS + "/exportImage", export_params), receipts)
    if not isinstance(exported.get("href"), str):
        raise ValueError("USGS did not return an export download URL")
    raw, receipts["usgs-3dep.tif"] = download(exported["href"], MAX_RASTER_BYTES)
    tiff_path = output / "usgs-3dep.tif"
    tiff_path.write_bytes(raw)
    with rasterio.open(tiff_path) as dataset:
        if (dataset.crs is None or dataset.crs.to_epsg() != 32611 or dataset.count != 1
                or dataset.dtypes != ("float32",) or dataset.width != width or dataset.height != height):
            raise ValueError("Returned GeoTIFF CRS/type/dimensions differ from the explicit request")
        expected = (PIXEL_METERS, 0, xmin, 0, -PIXEL_METERS, ymax)
        if any(abs(a-b) > 0.001 for a, b in zip(tuple(dataset.transform)[:6], expected)):
            raise ValueError("Returned GeoTIFF pixel transform differs from requested 30m UTM grid")
        extent = exported.get("extent", {})
        sr = extent.get("spatialReference", {})
        if sr.get("latestWkid", sr.get("wkid")) != 32611 or any(
                abs(float(extent.get(k, float("inf"))) - v) > 0.001
                for k, v in zip(("xmin", "ymin", "xmax", "ymax"), (xmin, ymin, xmax, ymax))):
            raise ValueError("USGS JSON export extent/CRS does not match the actual raster")
        band = dataset.read(1, masked=True)
        if np.ma.getmaskarray(band).any() or not np.isfinite(band).all():
            raise ValueError("DEM contains NoData/nonfinite elevations; no hole filling is permitted")
        lo, hi = float(band.min()), float(band.max())
        if not (0 < lo < 1800 and 2500 < hi < 3500):
            raise ValueError("Unexpected regional elevation range (possible hillshade/unit error)")
        rows, cols = grid_indices(height), grid_indices(width)
        sampled = np.asarray(band[np.ix_(rows, cols)], dtype="<f4")
        mesh_bytes = sampled.tobytes(order="C")
        (output / "dem-grid.f32").write_bytes(mesh_bytes)
        provenance = {"schemaVersion": 1, "referenceDate": REFERENCE_DATE,
                      "clockNote": "Session reference date is fixed separately from provider text and runner-observed acquisition timestamps; future-dated provider metadata is not backdated.",
                      "kind": "USGS 3DEP bare-earth elevation GeoTIFF, service-resampled, not a survey",
                      "provider": "USGS National Map 3D Elevation Program (3DEP)",
                      "serviceUrl": USGS, "attribution": service.get("copyrightText"),
                      "serviceDescription": service.get("serviceDescription"),
                      "requestedWgs84Bounds": list(BBOX_WGS84), "request": export_params,
                      "returned": {"crs": "EPSG:32611", "bounds": [xmin, ymin, xmax, ymax],
                                   "width": width, "height": height, "pixelSizeMeters": list(dataset.res),
                                   "affine": list(dataset.transform)[:6], "dtype": "float32", "bands": 1,
                                   "noData": dataset.nodata, "minimumMeters": lo, "maximumMeters": hi,
                                   "tags": dataset.tags(), "bandTags": dataset.tags(1),
                                   "units": list(dataset.units)},
                      "verticalReference": "Service elevation values in meters; source catalog carries dataset-specific vertical datums. No independent datum reconciliation or local accuracy assessment was performed.",
                      "sourceResolution": "Multi-resolution service; 30m is this export grid spacing, not a claim of native resolution, accuracy, lidar coverage or 1m source data.",
                      "sourceCatalogNote": "Intersecting source footprints are candidates, not a per-pixel provenance/selection map. The service default mosaic chooses contributing data.",
                      "mesh": {"file": "dem-grid.f32", "encoding": "IEEE754 Float32 little-endian, row-major north-to-south",
                               "sha256": hashlib.sha256(mesh_bytes).hexdigest(), "bytes": len(mesh_bytes),
                               "rasterRows": rows, "rasterColumns": cols, "stride": MESH_STRIDE,
                               "typicalSampleSpacingMeters": PIXEL_METERS * MESH_STRIDE,
                               "method": "Exact decimation of exported pixel-center values; includes last row/column; no synthetic or filled elevations",
                               "verticalExaggeration": 1, "elevationQuantization": "No additional height rounding in binary grid"},
                      "receipts": receipts}
    # Only city trail names/lengths/usage and public-facility layers; no parcel/owner/address queries.
    trail_layer = CITY + "/HikingTrails_Glendora/FeatureServer/0"
    schema = save_json_response(output, "city-trails-schema.json", query_url(trail_layer, {"f": "pjson"}), receipts)
    fields = [field["name"] for field in schema.get("fields", [])]
    if not fields:
        raise ValueError("City trail schema is empty")
    params = {"f": "pjson", "where": "1=1", "geometry": json.dumps(envelope),
              "geometryType": "esriGeometryEnvelope", "inSR": 4326,
              "spatialRel": "esriSpatialRelIntersects", "outFields": "*", "outSR": 4326,
              "returnGeometry": "true", "returnZ": "false", "returnM": "false", "resultRecordCount": 2000}
    trails = save_json_response(output, "city-trails-response.json", query_url(trail_layer + "/query", params), receipts)
    validate_features(trails, "trails")
    provenance["receipts"] = receipts
    (output / "dem-provenance.json").write_text(json.dumps(provenance, indent=2, allow_nan=False) + "\n")
    manifest = {p.name: {"bytes": p.stat().st_size, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
                for p in sorted(output.iterdir()) if p.is_file()}
    (output / "acquisition-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps({"result": "acquired and validated", "raster": [width, height],
                      "mesh": [len(cols), len(rows)], "elevationMeters": [lo, hi],
                      "trailFeatures": len(trails["features"]), "sha256": manifest["usgs-3dep.tif"]["sha256"]}))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    try:
        acquire(args.output)
    except Exception as error:
        print("::error title=Official DEM acquisition::" + type(error).__name__ + ": " + str(error).replace("\n", " ").replace("\r", " "))
        raise


if __name__ == "__main__":
    main()
