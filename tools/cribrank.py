#!/usr/bin/env python3
"""
cribrank.py - rank carved candidates by how plausibly they decrypt to the
press-kit transcript, and show the plaintext around every crib hit.

Two modes:
  keyed (default)   needs --params and --table from wrand.py. Decrypts each
                    candidate over a sweep of stream offsets and scores crib
                    hits, longest match, printable density and bigram fitness.
  --structural      no key. Ranks on length-prefix presence, block alignment,
                    size plausibility and repetition only. Weak but free.

  ./cribrank.py cand/candidates.json --params wrand_out.params \
                --table wrand_out.table --corpus sneakers.txt -o ranked
  ./cribrank.py cand/candidates.json --params wrand_out.params \
                --table wrand_out.table --corpus sneakers.txt --context 120
  ./cribrank.py cand/candidates.json --structural
"""

import argparse
import collections
import json
import math
import os
import re
import sys

VARIANTS = {
    "tp_rand20":   lambda s: ((s >> 16) * 20) >> 16,
    "hiword_m20":  lambda s: (s >> 16) % 20,
    "hiword_m21":  lambda s: (s >> 16) % 21,
    "lo16_m20":    lambda s: (s & 0xFFFF) % 20,
    "hiword20_p1": lambda s: (((s >> 16) * 20) >> 16) + 1,
    "topbyte_m20": lambda s: (s >> 24) % 20,
}

DEFAULT_CRIBS = [
    "too many secrets", "setec astronomy", "setec", "no more secrets",
    "my voice is my passport", "cattle mutilations", "verify me",
    "sneakers", "encryption", "press kit", "production notes",
    "robert redford", "universal pictures", "black box",
]


def load_params(path):
    p = {}
    for line in open(path):
        if "=" in line:
            k, v = line.strip().split("=", 1)
            p[k] = v
    return {
        "seed": int(p["seed"], 0), "variant": p["variant"],
        "mult": int(p["mult"]), "inc": int(p["inc"]),
        "sign": int(p["sign"]), "skip": int(p.get("skip", 0)),
    }


def walk(seed, n, mult, inc, sign, fn, skip=0):
    s = seed & 0xFFFFFFFF
    probe = 0
    out = bytearray()
    for i in range(skip + n):
        s = (s * mult + inc) & 0xFFFFFFFF
        probe = (probe + sign * fn(s)) & 0xFF
        if i >= skip:
            out.append(probe)
    return bytes(out)


def load_bigrams(path):
    counts, total, prev = {}, 0, None
    for line in open(path, "rb"):
        for b in line:
            if prev is not None:
                counts[(prev, b)] = counts.get((prev, b), 0) + 1
                total += 1
            prev = b
    return ({k: math.log(v / total) for k, v in counts.items()},
            math.log(0.5 / total))


def bigram_score(data, lp, floor):
    prev, s = None, 0.0
    for b in data:
        if prev is not None:
            s += lp.get((prev, b), floor)
        prev = b
    return s


def load_cribs(corpus, extra):
    cribs = {c.lower() for c in DEFAULT_CRIBS}
    cribs.update(c.lower() for c in extra if len(c) >= 5)
    text = open(corpus, "rb").read().decode("latin-1").lower()
    words = re.findall(r"[a-z']+", text)
    grams = collections.Counter(tuple(words[i:i + 3]) for i in range(len(words) - 2))
    for phrase, n in grams.most_common(80):
        if n >= 2:
            cribs.add(" ".join(phrase))
    return sorted(c for c in cribs if len(c) >= 5)


def decrypt(ct, table, probes):
    return bytes(c ^ table[p] for c, p in zip(ct, probes))


def keyed_score(ct, table, params, cribs, lp, floor, sweep):
    fn = VARIANTS[params["variant"]]
    best = None
    for extra_skip in range(0, sweep + 1):
        probes = walk(params["seed"], len(ct), params["mult"], params["inc"],
                      params["sign"], fn, skip=params["skip"] + extra_skip)
        pt = decrypt(ct, table, probes)
        low = pt.lower()
        hits = [(c, low.find(c.encode("latin-1"))) for c in cribs]
        hits = [(c, p) for c, p in hits if p >= 0]
        longest = max((len(c) for c, _ in hits), default=0)
        printable = sum(1 for b in pt if 32 <= b < 127 or b in (9, 10, 13)) / max(len(pt), 1)
        score = (len(hits) * 120 + longest * 8 + printable * 60
                 + bigram_score(pt, lp, floor) / max(len(pt), 1))
        if best is None or score > best[0]:
            best = (score, extra_skip, pt, hits, printable)
    return best


def sanitize(buf):
    return "".join(chr(b) if 32 <= b < 127 or b in (9, 10) else "." for b in buf)


def contexts(pt, hits, ctx, maxhits):
    """Merge hit windows so adjacent cribs print as one passage."""
    spans = []
    for crib, pos in sorted(hits, key=lambda h: h[1])[:maxhits]:
        spans.append([max(0, pos - ctx), min(len(pt), pos + len(crib) + ctx)])
    merged = []
    for s in spans:
        if merged and s[0] <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], s[1])
        else:
            merged.append(s)
    return merged


def render(pt, start, end, hits):
    chunk = bytearray(pt[start:end])
    for crib, pos in sorted(hits, key=lambda h: -h[1]):
        a, b = pos - start, pos - start + len(crib)
        if a >= 0 and b <= len(chunk):
            chunk[a:b] = b"[" + bytes(chunk[a:b]) + b"]"
    return sanitize(chunk)


def show_hits(pt, hits, ctx, maxhits):
    if not hits:
        print("   no crib hits")
        return
    total = len(hits)
    shown = min(total, maxhits)
    for start, end in contexts(pt, hits, ctx, maxhits):
        inside = [(c, p) for c, p in hits if start <= p < end]
        print("   @0x%04x  %s" % (start, render(pt, start, end, inside)))
    if total > shown:
        print("   ... %d more hit(s) not shown (raise --max-hits)" % (total - shown))


def structural_score(c):
    score = 0.0
    if c.get("prefix_ok"):
        score += 100
    if c["offset"] % 256 == 0:
        score += 20
    elif c["offset"] % 64 == 0:
        score += 8
    if 512 <= c["length"] <= 65536:
        score += 25
    score += min(c["length"], 4096) / 4096 * 20
    score += (c["entropy"] - 7.0) * 40
    return score


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("manifest")
    ap.add_argument("--params")
    ap.add_argument("--table")
    ap.add_argument("--corpus")
    ap.add_argument("--structural", action="store_true")
    ap.add_argument("--crib", action="append", default=[])
    ap.add_argument("--sweep", type=int, default=512)
    ap.add_argument("--context", type=int, default=60)
    ap.add_argument("--max-hits", type=int, default=8)
    ap.add_argument("--head", type=int, default=240)
    ap.add_argument("--top", type=int, default=10)
    ap.add_argument("-o", "--out", default="ranked")
    a = ap.parse_args()

    cands = json.load(open(a.manifest))["candidates"]
    if not cands:
        sys.exit("manifest has no candidates")
    os.makedirs(a.out, exist_ok=True)

    if a.structural:
        ranked = sorted(cands, key=structural_score, reverse=True)
        for c in ranked:
            c["score"] = round(structural_score(c), 1)
        print("%-14s %-10s %7s %7s  score" % ("source", "offset", "len", "H"))
        for c in ranked[:a.top]:
            print("%-14s 0x%-8x %7d %7.2f  %.1f"
                  % (c["source"], c["offset"], c["length"], c["entropy"], c["score"]))
        json.dump(ranked, open(os.path.join(a.out, "ranked.json"), "w"), indent=1)
        return

    if not (a.params and a.table and a.corpus):
        sys.exit("keyed mode needs --params --table --corpus")
    params = load_params(a.params)
    table = open(a.table, "rb").read()
    if len(table) != 256:
        sys.exit("table must be 256 bytes")
    lp, floor = load_bigrams(a.corpus)
    cribs = load_cribs(a.corpus, a.crib)
    print("%d cribs, sweeping %d offsets per candidate" % (len(cribs), a.sweep + 1))

    results = []
    for c in cands:
        ct = open(c["file"], "rb").read()
        if not ct:
            continue
        score, skip_adj, pt, hits, printable = keyed_score(
            ct, table, params, cribs, lp, floor, a.sweep)
        c.update({"score": round(score, 1), "skip_adj": skip_adj,
                  "hits": [[h, p] for h, p in hits],
                  "printable": round(printable, 3)})
        results.append((score, c, pt))
        print("  %-14s 0x%-8x score=%7.1f hits=%d print=%.0f%%"
              % (c["source"], c["offset"], score, len(hits), printable * 100))

    results.sort(key=lambda r: -r[0])
    print("\nranked:")
    for score, c, _ in results[:a.top]:
        print("  %7.1f  %-14s 0x%-8x len=%-6d skip+%-4d print=%.0f%%  %s"
              % (score, c["source"], c["offset"], c["length"], c["skip_adj"],
                 c["printable"] * 100,
                 ", ".join(h for h, _ in c["hits"][:4]) or "-"))

    for score, c, pt in results[:a.top]:
        print("\n--- %s @0x%x  score %.1f  skip+%d"
              % (c["source"], c["offset"], score, c["skip_adj"]))
        show_hits(pt, [tuple(h) for h in c["hits"]], a.context, a.max_hits)
        if not c["hits"] and a.head:
            print("   head: %s" % sanitize(pt[:a.head]))

    if results:
        score, best, pt = results[0]
        out = os.path.join(a.out, "best.bin")
        open(out, "wb").write(pt)
        print("\nbest decrypted to %s (score %.1f)" % (out, score))

    json.dump([c for _, c, _ in results],
              open(os.path.join(a.out, "ranked.json"), "w"), indent=1)


if __name__ == "__main__":
    main()