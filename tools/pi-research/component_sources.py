#!/usr/bin/env python3
"""Bounded read-only acquisition of explicitly locked public component documents.

Only --fetch-missing permits missing blob reads; --verify-pins permits separately
checking commit/root/directory-tree membership via gh. Offline builds do neither.
No downloaded code, firmware, CAD, macro, ULP, workflow or document action runs.
Output must be ignored. Successful hashing/membership is not manufacturer
identity, licence, stock, procurement or engineering approval.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
MAX_FILE = 16 * 1024 * 1024
MAX_TOTAL = 96 * 1024 * 1024
MAX_SOURCES = 192
PIN_METHOD = "GitHub-commit-root-and-directory-tree-membership"


def checked_path(root, name):
    if not isinstance(name, str):
        raise ValueError("unsafe document path")
    path = PurePosixPath(name)
    if (not name or name == "." or path.as_posix() != name or path.is_absolute()
            or ".." in path.parts or "\\" in name or any(ord(c) < 32 for c in name)):
        raise ValueError("unsafe document path")
    destination = Path(root) / name
    if not destination.resolve().is_relative_to(Path(root).resolve()):
        raise ValueError("document path escapes output directory")
    return destination


def validate_entries(entries):
    entries = [e for e in entries if e.get("kind") == "github-blob"]
    if len(entries) > MAX_SOURCES:
        raise ValueError("component document source-count bound exceeded")
    ids, paths = set(), set()
    for e in entries:
        if (not isinstance(e.get("id"), str) or not re.fullmatch(r"[A-Z0-9][A-Z0-9-]{1,95}", e["id"])
                or not isinstance(e.get("repository"), str)
                or not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", e["repository"])
                or any(not isinstance(e.get(k), str) or not re.fullmatch(r"[0-9a-f]{40}", e[k])
                       for k in ("commit", "tree_sha", "git_blob_sha1"))
                or type(e.get("bytes")) is not int or not 0 < e["bytes"] <= MAX_FILE
                or (e.get("sha256") is not None and (not isinstance(e["sha256"], str)
                    or not re.fullmatch(r"[0-9a-f]{64}", e["sha256"])))):
            raise ValueError("invalid locked document identity")
        # Validate every path before any network call or output write.
        checked_path(ROOT / ".cache/component-path-control", e["path"])
        key = e["repository"], e["path"]
        if e["id"] in ids or key in paths:
            raise ValueError("duplicate component source ID/path")
        ids.add(e["id"]); paths.add(key)
    if sum(e["bytes"] for e in entries) > MAX_TOTAL:
        raise ValueError("component document byte bound exceeded")
    return entries


def verify(entry, data):
    if type(entry["bytes"]) is not int or not 0 < len(data) <= MAX_FILE or len(data) != entry["bytes"]:
        raise ValueError("document size differs from locked source")
    blob = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
    if blob != entry["git_blob_sha1"]:
        raise ValueError("Git blob identity differs from locked source")
    sha = hashlib.sha256(data).hexdigest()
    if entry.get("sha256") and sha != entry["sha256"]:
        raise ValueError("document SHA256 differs from locked source")
    return sha


def bounded_source(path):
    with Path(path).open("rb") as stream:
        data = stream.read(MAX_FILE + 1)
    if len(data) > MAX_FILE:
        raise ValueError("source file exceeds bound")
    return data


def github_json(endpoint):
    proc = subprocess.run(["gh", "api", endpoint], capture_output=True, timeout=75, check=False)
    if proc.returncode:
        raise RuntimeError("GitHub source read failed; if authentication failed reconnect GitHub in Arena. "
                           + proc.stderr.decode("utf-8", "replace")[:800])
    if len(proc.stdout) > MAX_FILE * 2:
        raise ValueError("source API response exceeds bound")
    return json.loads(proc.stdout)


def verify_membership(entry, api=github_json, cache=None):
    """Check blob belongs to exact path/root/commit, never just any valid blob.

    Lookup is injectable for independent synthetic controls. Directory-tree
    responses are nonrecursive, must be complete, and are cached only in-memory.
    The returned publisher commit date is not an independent retrieval receipt.
    """
    cache = {} if cache is None else cache
    prefix = "repos/" + entry["repository"] + "/git/"

    def get(endpoint):
        if endpoint not in cache:
            cache[endpoint] = api(endpoint)
        return cache[endpoint]

    commit = get(prefix + "commits/" + entry["commit"])
    if commit.get("sha") != entry["commit"] or commit.get("tree", {}).get("sha") != entry["tree_sha"]:
        raise ValueError("locked commit/root-tree mismatch")
    tree_sha = entry["tree_sha"]
    parts = PurePosixPath(entry["path"]).parts
    for n, part in enumerate(parts):
        tree = get(prefix + "trees/" + tree_sha)
        children = tree.get("tree", [])
        if (tree.get("sha") != tree_sha or tree.get("truncated") is not False
                or not isinstance(children, list) or len(children) > 10000
                or len({c.get("path") for c in children}) != len(children)):
            raise ValueError("incomplete/duplicate source directory-tree response")
        matches = [c for c in children if c.get("path") == part]
        if len(matches) != 1:
            raise ValueError("locked source path missing from exact tree")
        child = matches[0]
        if n == len(parts)-1:
            if (child.get("type") != "blob" or child.get("mode") not in {"100644", "100755"}
                    or child.get("sha") != entry["git_blob_sha1"] or child.get("size") != entry["bytes"]):
                raise ValueError("source path/blob/type/size membership mismatch")
        else:
            if child.get("type") != "tree" or not re.fullmatch(r"[0-9a-f]{40}", child.get("sha", "")):
                raise ValueError("source directory is not a Git tree")
            tree_sha = child["sha"]
    return {"method": PIN_METHOD, "commit": entry["commit"], "tree_sha": entry["tree_sha"],
            "path": entry["path"], "git_blob_sha1": entry["git_blob_sha1"], "bytes": entry["bytes"],
            "commit_date_as_reported": commit.get("committer", {}).get("date"),
            "independent_retrieval_timestamp": None}


def acquire(entries, destination, fetch=False, verify_pins=False, api=github_json):
    entries = validate_entries(entries)
    results, cache = [], {}
    for e in entries:
        p = checked_path(destination, e["repository"] + "/" + e["path"])
        missing = not p.is_file()
        if missing and not fetch:
            raise FileNotFoundError("not materialized: " + e["id"])
        # Any new blob is preceded by real path membership verification. Existing
        # bytes can be reverified offline, or explicitly recheck all pins online.
        pin = verify_membership(e, api, cache) if verify_pins or missing else None
        if missing:
            obj = api("repos/" + e["repository"] + "/git/blobs/" + e["git_blob_sha1"])
            if (obj.get("sha") != e["git_blob_sha1"] or obj.get("encoding") != "base64"
                    or obj.get("size") != e["bytes"] or not isinstance(obj.get("content"), str)
                    or len(obj["content"]) > MAX_FILE*2):
                raise ValueError("unexpected GitHub source response")
            data = base64.b64decode("".join(obj["content"].split()), validate=True)
            verify(e, data)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(data)
        sha = verify(e, bounded_source(p))
        result = {"id": e["id"], "path": str(p), "bytes": e["bytes"], "sha256": sha,
                  "stock_verified": False, "executed": False}
        if pin is not None:
            result["pin_verification"] = pin
        results.append(result)
    return results


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--ledger", type=Path, default=ROOT / "docs/catalogues/pi-component-evidence.json")
    ap.add_argument("--output", type=Path, default=ROOT / ".cache/pi-components/sources")
    ap.add_argument("--fetch-missing", action="store_true")
    ap.add_argument("--verify-pins", action="store_true", help="explicit read-only commit/root/path API checks")
    args = ap.parse_args()
    if not args.output.resolve().is_relative_to(ROOT):
        raise ValueError("source cache must stay inside this workspace")
    ignore = subprocess.run(["git", "check-ignore", "-q", str(args.output / "source-cache-control")], cwd=ROOT, check=False)
    if ignore.returncode:
        raise ValueError("source cache must be Git-ignored; never publish third-party PDFs implicitly")
    ledger = json.loads(args.ledger.read_text())
    results = acquire(ledger["sources"], args.output, args.fetch_missing, args.verify_pins)
    print(json.dumps({"files": results, "source_files_read": len(results),
                      "source_bytes": sum(e["bytes"] for e in results), "orders": False,
                      "stock_or_rights_approval": False}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, FileNotFoundError, subprocess.TimeoutExpired) as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
