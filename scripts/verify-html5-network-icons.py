#!/usr/bin/env python3
"""Independently bind every direct/aliased network icon to canonical source bytes.

This adds to, not replaces, APK size/inventory/permission/device gates. Aliases
are only a physical ZIP optimization: every original app URL must serve the
same PNG, with no redirects or changes to app origins or saved data.
"""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate icon table JSON key")
        result[key] = value
    return result


def verify_icons(apk_path, source_icons):
    # Deliberately independent of the JS stager and native alias resolver.
    expected_aliases, first = {}, {}
    for logical, content in sorted(source_icons.items()):
        if len(content) < 65536:
            continue
        key = hashlib.sha256(content).digest()
        if key in first:
            target = first[key]
            if source_icons[target] != content:
                raise ValueError("Source icon hash collision")
            expected_aliases[logical] = target
        else:
            first[key] = logical
    with zipfile.ZipFile(apk_path) as apk:
        names = apk.namelist()
        if len(names) != len(set(names)):
            raise ValueError("Duplicate APK ZIP entry")
        manifest = json.loads(apk.read("assets/launcher/icon-aliases.json"), object_pairs_hook=unique_object)
        if manifest != {"schema": 1, "aliases": expected_aliases}:
            raise ValueError("Network icon aliases differ from exact canonical duplicate set")
        direct_icons = {n.removeprefix("assets/") for n in names
                        if n.startswith("assets/apps/") and len(n.split("/")) == 4 and n.endswith("/icon.png")}
        if direct_icons != set(source_icons) - set(expected_aliases):
            raise ValueError("Missing, redundant or unreviewed physical network icon")
        for logical, content in source_icons.items():
            stored = expected_aliases.get(logical, logical)
            if apk.read("assets/" + stored) != content:
                raise ValueError("Network icon does not recover exact canonical bytes: " + logical)
    return {"iconsVerified": len(source_icons), "bytePreservingAliases": len(expected_aliases)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apk", type=Path, required=True)
    args = parser.parse_args()
    reviewed = json.loads((ROOT / "public/apps/network-catalog.json").read_text())
    source_icons = {}
    for app in reviewed["apps"]:
        slug = app["slug"]
        directory = ROOT / ("public/network-apps/godseye" if slug == "godseye" else "public/apps/" + slug)
        icon = directory / "icon.png"
        if icon.is_file():
            source_icons[f"apps/{slug}/icon.png"] = icon.read_bytes()
    try:
        print(json.dumps(verify_icons(args.apk, source_icons), sort_keys=True))
    except (OSError, KeyError, ValueError, zipfile.BadZipFile) as error:
        raise SystemExit(f"Network icon verification refused: {error}") from None


if __name__ == "__main__":
    main()
