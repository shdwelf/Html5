#!/usr/bin/env python3
"""
wrand.py - solve the RandSeed walk plus its table in one pass.

Model: probe = (probe + Random(20)) & 0xFF ; c[i] = p[i] XOR TABLE[probe]

The table is not searched. Given a known plaintext, each candidate seed yields
a probe walk, the walk yields table entries, and revisiting a probe with a
different delta disqualifies the seed. Survivors are scored by decrypting a
separate target region; unvisited slots are then repaired by coordinate ascent.

  ./wrand.py --known pt.txt:ct.bin --target ct2.bin --corpus sneakers.txt
  ./wrand.py --known pt.txt:ct.bin --target ct2.bin --corpus sneakers.txt \
             --seeds 0:1048576 --skip 4096 -o table.bin

--skip is the byte offset of the target region inside the same stream. Use 0
if the program restarts the walk per section.
"""

import argparse
import math
import multiprocessing as mp
import os
import sys

# LCG constants worth trying: Borland, ANSI/glibc, MSVC, Numerical Recipes.
MULTS = [134775813, 1103515245, 1664525, 214013, 22695477]
INCS = [1, 12345]

# How the state becomes a 0..20-ish step.
VARIANTS = {
    "tp_rand20":   lambda s: ((s >> 16) * 20) >> 16,
    "hiword_m20":  lambda s: (s >> 16) % 20,
    "hiword_m21":  lambda s: (s >> 16) % 21,
    "lo16_m20":    lambda s: (s & 0xFFFF) % 20,
    "hiword20_p1": lambda s: (((s >> 16) * 20) >> 16) + 1,
    "topbyte_m20": lambda s: (s >> 24) % 20,
}

SAMPLE = 4096


def walk(seed, n, mult, inc, sign, fn, skip=0):
    s = seed & 0xFFFFFFFF
    probe = 0
    out = bytearray()
    total = skip + n
    for i in range(total):
        s = (s * mult + inc) & 0xFFFFFFFF
        probe = (probe + sign * fn(s)) & 0xFF
        if i >= skip:
            out.append(probe)
    return bytes(out)


def bigram_score(data, lp, floor):
    prev = None
    s = 0.0
    for b in data:
        if prev is not None:
            s += lp.get((prev, b), floor)
        prev = b
    return s


def job(args):
    mult, inc, sign, vname, seed, pt, ct, tgt, skip, lp, floor = args
    fn = VARIANTS[vname]

    probes = walk(seed, len(pt), mult, inc, sign, fn)
    table = bytearray(256)
    seen = bytearray(256)
    conflicts = 0
    for pr, p, c in zip(probes, pt, ct):
        d = p ^ c
        if seen[pr] and table[pr] != d:
            conflicts += 1
            if conflicts > 4:
                return None
        table[pr] = d
        seen[pr] = 1

    tp = walk(seed, len(tgt), mult, inc, sign, fn, skip=skip)
    out = bytearray()
    covered = 0
    for pr, c in zip(tp, tgt):
        if seen[pr]:
            out.append(c ^ table[pr])
            covered += 1
        else:
            out.append(0x20)

    if not covered:
        return None
    cov = covered / len(tgt)
    if cov < 0.5:
        return None

    score = bigram_score(bytes(out), lp, floor) * cov - conflicts * 200.0
    return (score, conflicts, cov, seed, vname, mult, inc, sign,
            bytes(table), bytes(seen), bytes(out))


def polish(tgt, table, seen, probes, lp, floor):
    """Coordinate ascent over slots the known text never visited."""
    def sc(t):
        out = bytearray()
        for pr, c in zip(probes, tgt):
            out.append(c ^ t[pr] if seen[pr] else 0x20)
        return bigram_score(bytes(out), lp, floor)

    cur = sc(table)
    free = [i for i in range(256) if not seen[i]]
    improved = True
    while improved:
        improved = False
        for slot in free:
            old = table[slot]
            best_v, best_s = old, cur
            for v in range(256):
                table[slot] = v
                s = sc(table)
                if s > best_s:
                    best_v, best_s = v, s
            table[slot] = best_v
            if best_s > cur:
                cur = best_s
                improved = True
    return table, cur


def load_bigrams(path):
    counts = {}
    total = 0
    prev = None
    with open(path, "rb") as fh:
        for line in fh:
            for b in line:
                if prev is not None:
                    counts[(prev, b)] = counts.get((prev, b), 0) + 1
                    total += 1
                prev = b
    if not total:
        sys.exit("empty corpus")
    return ({k: math.log(v / total) for k, v in counts.items()},
            math.log(0.5 / total))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--known", required=True, metavar="PT:CT")
    ap.add_argument("--target", required=True)
    ap.add_argument("--corpus", required=True)
    ap.add_argument("--seeds", default="0:65536", metavar="A:B")
    ap.add_argument("--skip", type=int, default=0)
    ap.add_argument("--prefix", type=int, default=48)
    ap.add_argument("--procs", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--top", type=int, default=10)
    ap.add_argument("-o", "--out", default="wrand_out")
    ap.add_argument("--no-polish", action="store_true")
    a = ap.parse_args()

    if ":" not in a.known:
        sys.exit("--known needs PTFILE:CTFILE")
    pt_path, ct_path = a.known.split(":", 1)
    pt = open(pt_path, "rb").read()[:a.prefix]
    ct = open(ct_path, "rb").read()[:a.prefix]
    if len(pt) < 16 or len(pt) != len(ct):
        sys.exit("need >=16 aligned known bytes")
    tgt = open(a.target, "rb").read()[:SAMPLE]
    if not tgt:
        sys.exit("empty target")

    lo, hi = (int(x) for x in a.seeds.split(":"))
    lp, floor = load_bigrams(a.corpus)

    combos = [(m, i, s, v) for m in MULTS for i in INCS for s in (1, -1) for v in VARIANTS]
    jobs = ((m, i, s, v, seed, pt, ct, tgt, a.skip, lp, floor)
            for (m, i, s, v) in combos for seed in range(lo, hi))
    total = len(combos) * (hi - lo)
    print("%d combos x %d seeds = %d candidates on %d procs"
          % (len(combos), hi - lo, total, a.procs))

    hits = []
    done = 0
    with mp.Pool(a.procs) as pool:
        for res in pool.imap_unordered(job, jobs, chunksize=512):
            done += 1
            if res:
                hits.append(res)
            if done % 200000 == 0:
                print("  %d/%d, %d hits" % (done, total, len(hits)))

    if not hits:
        sys.exit("no seed survived. widen --seeds, raise --prefix, or check alignment")

    hits.sort(key=lambda r: -r[0])
    print("\ntop candidates:")
    for r in hits[:a.top]:
        score, conf, cov, seed, vname, mult, inc, sign = r[:8]
        print("  %.0f  seed=0x%-8x %-12s mult=%d inc=%d sign=%+d cov=%.0f%% conf=%d"
              % (score, seed, vname, mult, inc, sign, cov * 100, conf))

    best = hits[0]
    _, conf, cov, seed, vname, mult, inc, sign, table, seen, out = best

    if not a.no_polish:
        probes = walk(seed, len(tgt), mult, inc, sign, VARIANTS[vname], skip=a.skip)
        table, sc = polish(tgt, bytearray(table), seen, probes, lp, floor)
        out = bytes(c ^ table[pr] if seen[pr] else 0x20 for pr, c in zip(probes, tgt))
        print("\npolished: %d unvisited slots solved" % (256 - sum(seen)))

    open(a.out + ".table", "wb").write(bytes(table))
    open(a.out + ".bin", "wb").write(out)
    open(a.out + ".params", "w").write(
        "seed=0x%x\nvariant=%s\nmult=%d\ninc=%d\nsign=%d\nskip=%d\n"
        % (seed, vname, mult, inc, sign, a.skip))
    print("wrote %s.{table,bin,params}" % a.out)

    head = out[:400]
    for magic in (b"Too many secrets", b"SETEC", b"Setec", b"SNEAKERS", b"secrets"):
        if magic in out:
            print("HIT: %r" % magic)
    print("\n%s" % head.decode("latin-1", "replace"))
    cov2 = sum(1 for b in head if 32 <= b < 127 or b in (9, 10, 13)) / max(len(head), 1)
    print("\nprintable in head: %.0f%%" % (cov2 * 100))


if __name__ == "__main__":
    main()