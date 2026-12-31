#!/usr/bin/env python3
"""
sbox.py - recover the black-box byte table from known plaintext, then fill the
gaps by hill-climbing on English bigram statistics.

Two models, because the animation supports both readings:
  position      c[i] = p[i] XOR T[i mod 256]   probe steps pin to pin, one per byte
  substitution  c[i] = T[p[i]]                 true 256-entry S-box, position-blind

  ./sbox.py detect --known pt.txt:ct.bin
  ./sbox.py solve --known pt.txt:ct.bin --corpus sneakers.txt --mode position -o T.bin
  ./sbox.py solve --known pt.txt:ct.bin --corpus sneakers.txt --mode substitution -o T.bin
  ./sbox.py apply T.bin --mode position other.bin -o other.dec

`detect` reads the known pair and reports which model the data is consistent
with, plus how much of the table the known text actually pins. Run it first.
"""

import argparse
import math
import os
import random
import sys

SAMPLE = 20000
FLOOR_TOTAL = 1e-9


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
    lp = {k: math.log(v / total) for k, v in counts.items()}
    return lp, math.log(0.5 / total)


def bigram_score(data, lp, floor):
    prev = None
    s = 0.0
    for b in data:
        if prev is not None:
            s += lp.get((prev, b), floor)
        prev = b
    return s


def read_pair(spec):
    if ":" not in spec:
        sys.exit("--known needs PTFILE:CTFILE")
    pt_path, ct_path = spec.split(":", 1)
    pt = open(pt_path, "rb").read()
    ct = open(ct_path, "rb").read()
    n = min(len(pt), len(ct))
    if n < 256:
        sys.exit("need at least 256 bytes of aligned known plaintext")
    return pt[:n], ct[:n]


def detect(pt, ct):
    pos_ok, pos_conflict = True, None
    seen = {}
    for i in range(len(pt)):
        d = pt[i] ^ ct[i]
        k = i % 256
        if k in seen and seen[k] != d:
            pos_ok = False
            pos_conflict = (i, k)
            break
        seen[k] = d

    sub_ok, sub_conflict = True, None
    m = {}
    for p, c in zip(pt, ct):
        if p in m and m[p] != c:
            sub_ok = False
            sub_conflict = (p, m[p], c)
            break
        m[p] = c

    return {
        "position": pos_ok,
        "pos_conflict": pos_conflict,
        "pos_slots": len(seen),
        "substitution": sub_ok,
        "sub_conflict": sub_conflict,
        "sub_slots": len(m),
    }


def build_position(pt, ct):
    table = bytearray(256)
    filled = bytearray(256)
    for i in range(len(pt)):
        k = i % 256
        table[k] = pt[i] ^ ct[i]
        filled[k] = 1
    return table, filled


def build_substitution(pt, ct):
    key = bytearray(256)
    filled = bytearray(256)
    for p, c in zip(pt, ct):
        key[c] = p
        filled[c] = 1
    return key, filled


def apply_position(ct, table):
    return bytes(c ^ table[i % 256] for i, c in enumerate(ct))


def apply_substitution(ct, key):
    return bytes(key[b] for b in ct)


def solve_position(ct, table, filled, lp, floor):
    """Each slot is independent: pick the XOR delta that best scores its column."""
    for slot in range(256):
        if filled[slot]:
            continue
        col = ct[slot::256]
        if not col:
            table[slot] = 0
            continue
        best_d, best_s = 0, None
        for d in range(256):
            cand = bytes(b ^ d for b in col)
            s = bigram_score(cand, lp, floor)
            if best_s is None or s > best_s:
                best_d, best_s = d, s
        table[slot] = best_d
        filled[slot] = 1
    return table


def seed_substitution(ct, key, filled):
    """Most frequent ciphertext byte becomes space; rest fill by frequency order."""
    freq = sorted(range(256), key=lambda b: -ct.count(b))
    order = b" etaoinshrdlucmfwypvbgkjqxz"
    nxt = 0
    for b in freq:
        if filled[b]:
            continue
        while nxt < len(order) and order[nxt] in key[:256] and filled[b] == 0 and False:
            break
        key[b] = order[nxt % len(order)] if nxt < len(order) else 0x20
        nxt += 1
    # identity for anything still unassigned
    for b in range(256):
        if not filled[b] and key[b] == 0:
            key[b] = b
    return key


def anneal(ct, key, locked, lp, floor, iters, rng):
    sample = ct[:SAMPLE]
    free = [b for b in range(256) if not locked[b]]
    if len(free) < 2:
        return key, bigram_score(apply_substitution(sample, key), lp, floor)

    def sc(k):
        return bigram_score(apply_substitution(sample, k), lp, floor)

    cur = sc(key)
    best_key, best_sc = key[:], cur
    for it in range(iters):
        t = 3.0 * (1.0 - it / iters) + 0.05
        a = free[rng.randrange(len(free))]
        b = free[rng.randrange(len(free))]
        if a == b:
            continue
        key[a], key[b] = key[b], key[a]
        s = sc(key)
        d = s - cur
        if d >= 0 or rng.random() < math.exp(d / t):
            cur = s
            if s > best_sc:
                best_sc, best_key = s, key[:]
        else:
            key[a], key[b] = key[b], key[a]
    return best_key, best_sc


def polish(ct, key, locked, lp, floor):
    """Coordinate ascent: for each free symbol try every replacement, keep the best."""
    sample = ct[:SAMPLE]
    improved = True
    while improved:
        improved = False
        base = bigram_score(apply_substitution(sample, key), lp, floor)
        for b in range(256):
            if locked[b]:
                continue
            old = key[b]
            best_v, best_s = old, base
            for v in range(256):
                key[b] = v
                s = bigram_score(apply_substitution(sample, key), lp, floor)
                if s > best_s:
                    best_v, best_s = v, s
            key[b] = best_v
            if best_s > base:
                base = best_s
                improved = True
    return key


def cmd_detect(a):
    pt, ct = read_pair(a.known)
    d = detect(pt, ct)
    print("known bytes: %d" % len(pt))
    print("position model : %s (%d/256 slots pinned)%s"
          % ("consistent" if d["position"] else "BROKEN",
             d["pos_slots"],
             "" if d["pos_conflict"] is None
             else ", first conflict at offset %d slot %d" % d["pos_conflict"]))
    print("substitution   : %s (%d/256 symbols pinned)%s"
          % ("consistent" if d["substitution"] else "BROKEN",
             d["sub_slots"],
             "" if d["sub_conflict"] is None
             else ", first conflict p=0x%02x (0x%02x vs 0x%02x)" % d["sub_conflict"]))
    if not d["position"] and not d["substitution"]:
        print("\nneither fits: the probe is not a plain sequence. Use the RandSeed"
              " sweep in janice.py, or check that the known pair is aligned.")
    elif d["position"]:
        print("\nposition model fits. Slots already pinned: %d. Missing: %d."
              % (d["pos_slots"], 256 - d["pos_slots"]))
    if d["position"] and d["pos_slots"] >= 256:
        print("all 256 slots pinned by known text - solve is exact, no hill-climb needed.")


def cmd_solve(a):
    pt, ct = read_pair(a.known)
    lp, floor = load_bigrams(a.corpus)

    if a.mode == "position":
        table, filled = build_position(pt, ct)
        before = int(filled.sum())
        table = solve_position(ct, table, filled, lp, floor)
        open(a.out, "wb").write(bytes(table))
        print("position table written to %s" % a.out)
        print("pinned by known text: %d, solved by column scoring: %d"
              % (before, 256 - before))
        return

    key, filled = build_substitution(pt, ct)
    locked = bytearray(filled)
    print("pinned by known text: %d symbols, %d free" % (sum(locked), 256 - sum(locked)))
    key = seed_substitution(ct, key, filled)
    rng = random.Random(a.seed)
    best_key, best_sc = None, None
    for r in range(a.restarts):
        k, s = anneal(ct[:SAMPLE], key[:], locked, lp, floor, a.iters, rng)
        print("  restart %d score %.1f" % (r + 1, s))
        if best_sc is None or s > best_sc:
            best_key, best_sc = k, s
    best_key = polish(ct, best_key, locked, lp, floor)
    final = bigram_score(apply_substitution(ct[:SAMPLE], best_key), lp, floor)
    open(a.out, "wb").write(bytes(best_key))
    print("substitution key written to %s (score %.1f)" % (a.out, final))


def cmd_apply(a):
    table = open(a.table, "rb").read()
    if len(table) != 256:
        sys.exit("table must be exactly 256 bytes")
    data = open(a.input, "rb").read()
    out = (apply_position(data, table) if a.mode == "position"
           else apply_substitution(data, table))
    open(a.out, "wb").write(out)
    head = out[:512]
    printable = sum(1 for b in head if 32 <= b < 127 or b in (9, 10, 13))
    print("%d bytes -> %s (%.0f%% printable in first 512)"
          % (len(out), a.out, 100 * printable / max(len(head), 1)))
    for magic in (b"Too many secrets", b"SETEC", b"Setec", b"SNEAKERS"):
        if magic in out:
            print("HIT: %r present" % magic)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)

    d = sub.add_parser("detect")
    d.add_argument("--known", required=True)
    d.set_defaults(func=cmd_detect)

    s = sub.add_parser("solve")
    s.add_argument("--known", required=True)
    s.add_argument("--corpus", required=True)
    s.add_argument("--mode", choices=("position", "substitution"), required=True)
    s.add_argument("-o", "--out", required=True)
    s.add_argument("--iters", type=int, default=200000)
    s.add_argument("--restarts", type=int, default=8)
    s.add_argument("--seed", type=int, default=1)
    s.set_defaults(func=cmd_solve)

    p = sub.add_parser("apply")
    p.add_argument("table")
    p.add_argument("input")
    p.add_argument("--mode", choices=("position", "substitution"), required=True)
    p.add_argument("-o", "--out", required=True)
    p.set_defaults(func=cmd_apply)

    a = ap.parse_args()
    a.func(a)


if __name__ == "__main__":
    main()