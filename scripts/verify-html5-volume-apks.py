#!/usr/bin/env python3
"""Verify compiled offline-volume inventories and every packaged app source byte.

Independent ZIP/content check, not Android signature, device or rights acceptance.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
APK_LIMIT_BYTES = 100_000_000


def digest(stream):
    return hashlib.file_digest(stream, "sha256").hexdigest()


def verify_volume(apk_path, profile, root=ROOT):
    root, apk_path = Path(root), Path(apk_path)
    if not apk_path.is_file() or not 0 < apk_path.stat().st_size <= APK_LIMIT_BYTES:
        raise ValueError("Offline volume APK must be nonempty and <= 100000000 bytes")
    inventory = json.loads((root / "config/public-app-inventory.json").read_text())["slugs"]
    manifest = json.loads((root / "config/html5-offline-volumes.json").read_text())
    volumes = manifest.get("volumes", [])
    if manifest.get("schema") != 1 or len(volumes) != 2:
        raise ValueError("Expected two reviewed offline volumes")
    all_slugs = [slug for volume in volumes for slug in volume["slugs"]]
    if len(set(inventory)) != len(inventory) or len(all_slugs) != len(set(all_slugs)) or set(all_slugs) != set(inventory):
        raise ValueError("Offline volumes must cover the exact reviewed public inventory once")
    for index, volume in enumerate(volumes, 1):
        if volume.get("number") != index or volume.get("profile") != f"volume{index}" or not volume["slugs"]:
            raise ValueError("Offline volume identity/order is invalid")
        if any(not isinstance(slug, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", slug) for slug in volume["slugs"]):
            raise ValueError("Invalid offline app path")
    volume = next((item for item in volumes if item["profile"] == profile), None)
    if volume is None:
        raise ValueError("Choose volume1 or volume2, not the complete browser catalog")
    number = volume["number"]
    application_id = "org.arena.html5launcher" + ("" if number == 1 else ".volume2")
    if volume["applicationId"] != application_id:
        raise ValueError("Unexpected independent application ID")
    # Origin assignment is based on the full reviewed catalog, not the subset.
    tokens = {slug: re.sub(r"[^a-z0-9-]+", "-", slug.lower()).strip("-") for slug in inventory}
    hosts = {slug: "app-" + token + ("-" + hashlib.sha256(slug.encode()).hexdigest()[:8] if list(tokens.values()).count(token) > 1 else "") + ".invalid" for slug, token in tokens.items()}
    expected_files = {}
    for slug in volume["slugs"]:
        source = root / "public/apps" / slug
        if not (source / "index.html").is_file():
            raise ValueError("Reviewed source entrypoint missing")
        for file in source.rglob("*"):
            if file.is_file():
                expected_files[f"assets/apps/{slug}/{file.relative_to(source).as_posix()}"] = file
    with zipfile.ZipFile(apk_path) as apk:
        names = apk.namelist()
        if len(names) != len(set(names)):
            raise ValueError("Duplicate APK ZIP entries are refused")
        catalog = json.loads(apk.read("assets/launcher/catalog.json"))
        if catalog.get("version") != 1 or catalog.get("profile") != profile or catalog.get("networkEnabled") is not False:
            raise ValueError("Wrong offline volume catalog or network marker")
        expected_meta = {"number": number, "total": 2, "summary": volume["summary"], "applicationId": application_id}
        if catalog.get("volume") != expected_meta or catalog.get("title") != volume["title"]:
            raise ValueError("Wrong offline volume title/metadata")
        apps = catalog.get("apps", [])
        actual_slugs = [app["slug"] for app in apps]
        if len(actual_slugs) != len(set(actual_slugs)) or set(actual_slugs) != set(volume["slugs"]):
            raise ValueError("Offline volume app identities differ from reviewed partition")
        if any(app.get("host") != hosts[app["slug"]] for app in apps):
            raise ValueError("Offline volume changed a reviewed synthetic app origin")
        actual_files = {info.filename for info in apk.infolist() if not info.is_dir() and info.filename.startswith("assets/apps/")}
        if actual_files != set(expected_files):
            raise ValueError("Offline volume app file set differs from canonical sources")
        for name, source in expected_files.items():
            info = apk.getinfo(name)
            if info.file_size != source.stat().st_size:
                raise ValueError(f"Offline volume app bytes differ: {name}")
            with apk.open(name) as stored, source.open("rb") as original:
                if digest(stored) != digest(original):
                    raise ValueError(f"Offline volume app bytes differ: {name}")
    with apk_path.open("rb") as stream:
        sha256 = digest(stream)
    return {"profile": profile, "applicationId": application_id, "apps": len(apps), "appFiles": len(expected_files), "bytes": apk_path.stat().st_size, "sha256": sha256, "sourceAppBytesVerified": True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", choices=("volume1", "volume2"), required=True)
    parser.add_argument("--apk", type=Path, required=True)
    args = parser.parse_args()
    try:
        print(json.dumps(verify_volume(args.apk, args.profile), sort_keys=True))
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as error:
        raise SystemExit(f"Offline volume verification refused: {error}") from None


if __name__ == "__main__":
    main()
