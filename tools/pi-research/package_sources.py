#!/usr/bin/env python3
"""Retain hash-verified public native CAD/BOMs; never run imported code or CAD.

--fetch-missing makes read-only GitHub API calls through the authenticated gh
CLI. It never clones/runs upstream programs, changes Git, contacts sellers,
opens a checkout, or uses connected-app write tools.
"""
import argparse
import base64
import csv
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import zipfile

from audit_eagle import audit_pair, bounded_bytes, structural_findings

REPO_ROOT = Path(__file__).resolve().parents[2]
MAX_SOURCE_BYTES = 8 * 1024 * 1024
PACKAGE_NAME = "blueberry-native-eagle-and-boms.zip"


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def checked_path(root, name):
    p = PurePosixPath(name)
    if not name or p.is_absolute() or ".." in p.parts or "\\" in name:
        raise ValueError("unsafe upstream source path")
    target = Path(root) / name
    if not target.resolve().is_relative_to(Path(root).resolve()):
        raise ValueError("source path escaped root")
    return target


def verify_data(entry, data):
    if len(data) != entry["bytes"] or len(data) > MAX_SOURCE_BYTES:
        raise ValueError("source length differs from pinned metadata: " + entry["path"])
    if hashlib.sha256(data).hexdigest() != entry["sha256"]:
        raise ValueError("source SHA256 mismatch: " + entry["path"])
    blob = b"blob " + str(len(data)).encode("ascii") + b"\0" + data
    if hashlib.sha1(blob).hexdigest() != entry["git_blob_sha1"]:
        raise ValueError("Git blob SHA1 mismatch: " + entry["path"])


def verify_sources(lock, source_root, fetch_missing=False):
    repo = lock["repository"]
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo):
        raise ValueError("invalid GitHub repository identity")
    paths = [entry["path"] for entry in lock["files"]]
    if len(paths) != len(set(paths)) or len(paths) > 32:
        raise ValueError("duplicate/too many source files")
    result = {}
    for entry in lock["files"]:
        if not re.fullmatch(r"[0-9a-f]{40}", entry["git_blob_sha1"]) or not 0 < entry["bytes"] <= MAX_SOURCE_BYTES:
            raise ValueError("invalid pinned blob identity/size")
        path = checked_path(source_root, entry["path"])
        if not path.exists():
            if not fetch_missing:
                raise FileNotFoundError(f"{entry['path']} missing; use --fetch-missing for the pinned public GitHub blob")
            endpoint = f"repos/{repo}/git/blobs/{entry['git_blob_sha1']}"
            proc = subprocess.run(["gh", "api", endpoint], capture_output=True, timeout=60, check=False)
            if proc.returncode:
                error = proc.stderr.decode("utf-8", "replace")[:1000]
                raise RuntimeError("GitHub read failed. If authentication failed, reconnect GitHub in Arena. " + error)
            if len(proc.stdout) > MAX_SOURCE_BYTES * 2:
                raise ValueError("GitHub blob response exceeds bound")
            blob = json.loads(proc.stdout)
            if blob.get("encoding") != "base64" or blob.get("sha") != entry["git_blob_sha1"]:
                raise ValueError("unexpected GitHub blob response")
            data = base64.b64decode(blob["content"])
            verify_data(entry, data)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        data = bounded_bytes(path, MAX_SOURCE_BYTES)
        verify_data(entry, data)
        result[entry["path"]] = data
    return result


def csv_bytes(rows):
    # Reuse the auditor's formula-safe CSV serializer without any office runtime.
    from audit_eagle import spreadsheet_safe
    stream = io.StringIO(newline="")
    fields = list(dict.fromkeys(k for row in rows for k in row))
    writer = csv.DictWriter(stream, fieldnames=fields, lineterminator="\n")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: spreadsheet_safe(v) for k, v in row.items()})
    return stream.getvalue().encode("utf-8")


def package_sources(root, source_root, out_root, fetch_missing=False):
    root, source_root, out_root = Path(root), Path(source_root), Path(out_root)
    lock = json.loads((root / "docs/catalogues/pi-eagle-source-lock.json").read_text())
    originals = verify_sources(lock, source_root, fetch_missing)
    out_root.mkdir(parents=True, exist_ok=True)
    members = {"upstream/" + path: data for path, data in originals.items()}
    members["source-lock.json"] = json_bytes(lock)
    summaries, cad_rows, upstream_rows = [], [], []
    for layer in ("2", "4"):
        prefix = f"Hardware/{layer}-Layer-Version/"
        bom = "BOM.xlsx" if layer == "2" else "Blueberry Pi BOM.csv"
        summary, cad, upstream, notices = audit_pair(source_root / (prefix + "Blueberry Pi.sch"),
                                                    source_root / (prefix + "Blueberry Pi.brd"),
                                                    source_root / (prefix + bom))
        if structural_findings(summary):
            raise ValueError("limited structural audit failed: " + json.dumps(structural_findings(summary)))
        name = layer + "-layer"
        audit_files = {"source-audit.json": json_bytes(summary), "cad-elements-bom.csv": csv_bytes(cad),
                       "upstream-bom-transcribed.csv": csv_bytes(upstream),
                       "embedded-library-notices.json": json_bytes(notices)}
        for filename, data in audit_files.items():
            member = f"audits/{name}/{filename}"
            members[member] = data
            dest = out_root / "blueberry-audits" / name / filename
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        summaries.append(dict(summary, design=name, source_commit=lock["commit"], source_bom_path=prefix + bom))
        cad_rows += [dict(design=name, **row) for row in cad]
        upstream_rows += [dict(design=name, **row) for row in upstream]
    readme = f"""# Blueberry-PI: unmodified upstream EAGLE sources and limited static audits

Repository: https://github.com/{lock['repository']}
Commit: {lock['commit']}
Root tree: {lock['tree_sha']}
Reference/review date: {lock['reference_date']} (not a stock or fabrication date).

## What is delivered

- Both original EAGLE 9 XML schematic/board pairs, original BOMs, README files
  and root LICENSE, under their original paths inside `upstream/`.
- Four read-only derived audit files per design under `audits/`. The derived
  two-layer CSV is NOT a replacement or a repaired copy of the upstream Strict
  OOXML workbook; that workbook's original bytes are retained too.
- `source-lock.json` records each original length, Git blob SHA1 and SHA256.
  `SHA256SUMS.txt` covers all other package members, excluding itself.

These are retrieved existing designs, NOT newly engineered boards. Only TWO of
356 catalogue entries have native EAGLE pairs in this package. The other354 are
not manufactured, reverse engineered, converted or represented by placeholders.

## Limits — read before opening or building

The four-layer author's README explicitly says that PCB is UNTESTED.
The auditor checks XML/library identities, explicit schematic pin-to-pad nets
against board contactrefs, and source-BOM reference/quantity agreement. It does
NOT implement EAGLE ERC/DRC, implicit supply rules, component-value/assembly
reconciliation, package geometry, power/layout review, simulation, sourcing or
manufacturing approval. No EAGLE application was opened. Zero detected errors
in those LIMITED checks does not establish a working or safe circuit.

Two-layer source BOM:61 numeric lines/168 units, versus 173 CAD elements;
CAD-only H1-H4/LOGO2 are disclosed, not silently priced. Four-layer source BOM:
85 lines/202 units, exact reference coverage of202 board elements. Neither BOM
is fully specified or verified for procurement. CAD elements such as holes,
logos, modules and DNP options are not automatically purchasable components.

Preserve `upstream/LICENSE`, all upstream README files and every embedded
library notice. Root BSD-3-Clause is NOT a blanket relicense of third-party
libraries (including SparkFun/GeekAmmo CC BY-SA notices). Embedded descriptions
are retained as inert JSON text as well as unchanged inside the CAD. No imported
ULP, firmware, executable, external URL, script or embedded action is run here.

Original CAD bytes are unchanged. Before considering fabrication, an engineer
must review exact revision, rights, net semantics, footprints, power, assembly
options, sourcing and testing in a real CAD environment. No manufacturing files,
approved substitutes, purchasable BOM total, delivery promise or warranty is
provided by this research package.
"""
    members["README.md"] = readme.encode("utf-8")
    sums = "".join(hashlib.sha256(data).hexdigest() + "  " + path + "\n" for path, data in sorted(members.items()))
    members["SHA256SUMS.txt"] = sums.encode("utf-8")
    dest = out_root / PACKAGE_NAME
    # Fixed member metadata makes a rebuild byte-deterministic with Python/zlib
    # held constant. Original upstream file bytes are never rewritten.
    with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path, data in sorted(members.items()):
            info = zipfile.ZipInfo(path, (2019, 11, 19, 19, 7, 54))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compresslevel=9)
    return {"path": dest, "summaries": summaries, "cad_rows": cad_rows, "upstream_rows": upstream_rows,
            "original_files": len(originals), "original_bytes": sum(map(len, originals.values())),
            "package_sha256": hashlib.sha256(dest.read_bytes()).hexdigest(),
            "content_sha256": hashlib.sha256(members["SHA256SUMS.txt"]).hexdigest()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=REPO_ROOT)
    parser.add_argument("--source-dir", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--fetch-missing", action="store_true")
    args = parser.parse_args()
    source = args.source_dir or args.root / ".cache/pi-hardware-sources/blueberry"
    out = args.out or args.root / "docs/catalogues/pi-research"
    result = package_sources(args.root, source, out, args.fetch_missing)
    print(json.dumps({k: str(v) if isinstance(v, Path) else v for k, v in result.items()
                      if k not in ("summaries", "cad_rows", "upstream_rows")}, indent=2))


if __name__ == "__main__":
    main()
