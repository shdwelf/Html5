#!/usr/bin/env python3
# ~/.config/aria2/duxiu-curate.py
"""Pick duxiu files by metadata; emit an aria2 --select-file list and a manifest."""
import argparse, json, re, subprocess, sys

IDX = re.compile(r"^\s*(\d+)\|(.+)$")
SIZE = re.compile(r"^\s*\|(\d+)\s*$")
TOKEN = re.compile(r"[0-9A-Za-z]{6,}")


def show_files(torrent):
    """Return [(idx, path, size)] from `aria2c --show-files`."""
    p = subprocess.run(["aria2c", "--show-files", torrent],
                       capture_output=True, text=True)
    if p.returncode != 0:
        sys.exit(f"aria2c --show-files failed: {p.stderr.strip()}")
    rows, cur = [], None
    for line in p.stdout.splitlines():
        m = IDX.match(line)
        if m:
            cur = [int(m.group(1)), m.group(2).strip(), 0]
            rows.append(cur)
            continue
        s = SIZE.match(line)
        if s and cur:
            cur[2] = int(s.group(1))
    return [tuple(r) for r in rows]


def norm(v):
    return str(v or "").strip().lower()


def load_records(path, args):
    """aacid/ssid/md5 -> record, for records matching every criterion."""
    hits = {}
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            try:
                r = json.loads(line)
            except json.JSONDecodeError:
                continue
            blob = " ".join(norm(r.get(k)) for k in
                            ("title", "author", "publisher", "subjects",
                             "description", "series"))
            if args.grep and not all(t.lower() in blob for t in args.grep):
                continue
            if args.lang and not any(norm(r.get("language")).startswith(l)
                                     for l in args.lang):
                continue
            if args.publisher and not any(p.lower() in norm(r.get("publisher"))
                                          for p in args.publisher):
                continue
            try:
                year = int(str(r.get("year") or "")[:4])
            except ValueError:
                year = None
            if args.year_min and (year is None or year < args.year_min):
                continue
            if args.year_max and (year is None or year > args.year_max):
                continue
            for key in ("aacid", "ssid", "md5", "md5_base32", "sha1"):
                v = norm(r.get(key))
                if v:
                    hits.setdefault(v, r)
    return hits


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--torrent", required=True)
    ap.add_argument("--records", required=True)
    ap.add_argument("--grep", action="append", default=[],
                    help="substring; repeatable, ANDed")
    ap.add_argument("--lang", action="append", default=[])
    ap.add_argument("--publisher", action="append", default=[])
    ap.add_argument("--year-min", type=int)
    ap.add_argument("--year-max", type=int)
    ap.add_argument("--limit-files", type=int, default=1500)
    ap.add_argument("--limit-gb", type=float, default=130.0)
    ap.add_argument("--out", default="select.txt")
    ap.add_argument("--manifest", default="manifest.tsv")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    rows = show_files(args.torrent)
    hits = load_records(args.records, args)
    if not hits:
        sys.exit("no records matched the criteria")

    matched, seen = [], set()
    for idx, path, size in rows:
        for tok in TOKEN.findall(path):
            rec = hits.get(tok.lower())
            if rec and idx not in seen:
                seen.add(idx)
                matched.append((idx, path, size, rec))
                break

    if not matched:
        sys.exit("criteria matched records, but none of them are in this torrent")

    matched.sort(key=lambda m: (str(m[3].get("year") or ""),
                                norm(m[3].get("title"))))

    chosen, total = [], 0
    cap = args.limit_gb * 1e9
    for idx, path, size, rec in matched:
        if len(chosen) >= args.limit_files or total + size > cap:
            break
        chosen.append((idx, path, size, rec))
        total += size

    def ranges(nums):
        nums = sorted(nums)
        out, start, prev = [], nums[0], nums[0]
        for n in nums[1:]:
            if n == prev + 1:
                prev = n
                continue
            out.append(f"{start}-{prev}" if prev > start else str(start))
            start = prev = n
        out.append(f"{start}-{prev}" if prev > start else str(start))
        return ",".join(out)

    print(f"{len(matched)} files matched, {len(chosen)} selected, "
          f"{total/1e9:.2f} GB", file=sys.stderr)
    if args.dry_run:
        for idx, path, size, rec in chosen[:30]:
            print(f"{idx}\t{rec.get('title')}\t{rec.get('author')}", file=sys.stderr)
        return

    with open(args.out, "w") as fh:
        fh.write(ranges([c[0] for c in chosen]))
    with open(args.manifest, "w", encoding="utf-8") as fh:
        fh.write("idx\tsize\tyear\ttitle\tauthor\taacid\tpath\n")
        for idx, path, size, rec in chosen:
            fh.write("\t".join(str(x) for x in (
                idx, size, rec.get("year"), rec.get("title"),
                rec.get("author"), rec.get("aacid"), path)) + "\n")
    print(f"wrote {args.out} and {args.manifest}", file=sys.stderr)


if __name__ == "__main__":
    main()