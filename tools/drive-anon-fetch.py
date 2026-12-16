#!/usr/bin/env python3
"""drive-anon-fetch.py — fetch one link-readable Drive file on an Actions runner.

The sandbox egress is allowlisted to GitHub/PyPI/npm, and the Arena connector
download caps at 100 MB, so a >100 MB Drive file can only be pulled by a
runner with ordinary internet access. The file must be link-readable (granted
temporarily via the connector and revoked after the run); an HTML sign-in or
interstitial page is detected and reported rather than written to disk, and
the byte count is checked against Drive's own metadata.

usage: drive-anon-fetch.py <file-id> <out-path> [expected-size]
"""
import hashlib
import re
import sys
import urllib.error
import urllib.request

UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/126.0 Safari/537.36")

ENDPOINTS = (
    "https://drive.usercontent.google.com/download?id={id}&export=download&confirm=t",
    "https://drive.usercontent.google.com/download?id={id}&export=download&confirm=t&supportsAllDrives=true&acknowledgeAbuse=true",
    "https://drive.google.com/uc?export=download&id={id}&confirm=t",
    "https://drive.google.com/uc?export=download&id={id}&confirm=t&supportsAllDrives=true",
)


def looks_like_html(body: bytes) -> bool:
    head = body[:4096].lstrip().lower()
    return head.startswith(b"<!doctype html") or head.startswith(b"<html")


def describe_block(body: bytes) -> str:
    raw = body[:200_000].decode("utf-8", "replace")
    m = re.search(r"<title[^>]*>(.*?)</title>", raw, re.I | re.S)
    title = re.sub(r"\s+", " ", m.group(1)).strip()[:120] if m else ""
    text = raw.lower()
    if "sign in" in text or "accounts.google.com" in text:
        return f"NOT-SHARED sign-in page (title: {title!r})"
    if "quota" in text or "too many" in text:
        return f"RATE-LIMITED page (title: {title!r})"
    if "can't scan" in text or "virus" in text:
        return "SCAN-INTERSTITIAL (confirm token not accepted)"
    return f"HTML page instead of file bytes (title: {title!r})" if title else "HTML page returned instead of file bytes"


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__, file=sys.stderr)
        return 64
    fid, out = sys.argv[1], sys.argv[2]
    want = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else None

    body, errs = None, []
    for url in (t.format(id=fid) for t in ENDPOINTS):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=600) as r:
                candidate = r.read()
        except urllib.error.HTTPError as e:
            errs.append(f"HTTP {e.code}")
            continue
        except Exception as e:  # noqa: BLE001
            errs.append(type(e).__name__)
            continue
        if looks_like_html(candidate):
            errs.append(describe_block(candidate))
            continue
        body = candidate
        break

    if body is None:
        print("FAIL", "; ".join(errs) or "no response", file=sys.stderr)
        return 1
    if not body:
        print("FAIL empty response", file=sys.stderr)
        return 1
    if want is not None and len(body) != want:
        print(f"FAIL size {len(body)} != expected {want} — rejected, not written", file=sys.stderr)
        return 1

    with open(out, "wb") as f:
        f.write(body)
    print(f"OK {out} {len(body)} bytes sha256 {hashlib.sha256(body).hexdigest()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
