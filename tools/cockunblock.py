#!/usr/bin/python3
"""
cockunblock.py — optimized edition (2.0)
========================================
Solves cock.li COCKCHALLENGE proof-of-work codes.

Original 1.1 problems this fixes:
  * argon2-cffi >= 21.2 changed PasswordHasher defaults (Argon2id, hash_len=32),
    which silently changes the digest -> solutions that the server rejects.
    We pin the *era-correct* primitives explicitly: Argon2i, hash_len=16, v=19.
    (--type id available if the server was modernized.)
  * Single-threaded. We fan out over multiprocessing with early-exit.
  * Random prefix every run -> runs can't be resumed/parallelized by hand.
    We accept a fixed prefix so several machines (or reruns) share the search.
  * No rate/ETA reporting; dots only. We report it/s + ETA.
  * `random.randbytes` needs py3.9+, `import readline` is pointless headless.

2.1 (2026-12-14): deep-dive source check (see docs/cockli-hashish-deepdive.md)
  found the community-confirmed server semantics to be Argon2id, v19, p=1,
  32-byte tag, salt bytes as-is (zfill(16) is a no-op for the site's usual
  16-char salts) — verified byte-for-byte against CreationWong/Argon2PoW's
  published vector. Added --hashlen and --salt-mode so all semantics are
  reachable. The provided candidate COCKLI-UNBLOCK-AAAE6268-7491 passes under
  Argon2id / 32-byte tag / zfill(16); our -4339 was mined under Argon2i/16.

Challenge format:  COCKCHALLENGE:<memory_cost>:<time_cost>:<salt>:<difficulty>
Solution format:   COCKLI-UNBLOCK-<8 UPPER HEX>-<n>
Win condition:     BE32(argon2(pw)[0:4]) < 256 ** (4 - log256(difficulty))
                   == 2**32 / difficulty   (so `difficulty` = expected iterations)

Usage:
  python3 cockunblock.py COCKCHALLENGE:262144:1:SALTe2651f7b:4500
  python3 cockunblock.py COCKCHALLENGE:... --prefix AAAE6268 --workers 6
  python3 cockunblock.py COCKCHALLENGE:... --verify COCKLI-UNBLOCK-AAAE6268-7491
  python3 cockunblock.py COCKCHALLENGE:... --type id --hashlen 32 --salt-mode asis
"""

from argparse import ArgumentParser
from base64 import b64decode
from binascii import hexlify
from math import log
from multiprocessing import Event, Process, Queue, cpu_count
from queue import Empty
from struct import unpack
from sys import exit
from time import time

from argon2.low_level import Type, hash_secret_raw

PW_PREFIX = "COCKLI-UNBLOCK-"
DIFFICULTY_MAX = 4294967296  # 256 ** 4


def parse_challenge(challenge: str, salt_mode: str = "zfill"):
    parts = challenge.strip().split(":")
    if len(parts) < 5 or parts[0] != "COCKCHALLENGE":
        raise ValueError("not a COCKCHALLENGE code")
    memory_cost = int(parts[1])
    time_cost = int(parts[2])
    raw_salt = parts[3].encode("utf-8")
    # zfill: zero-pad short salts to 16 (v1.1 fix kept); asis: bytes as-is,
    # matching the community-confirmed reference semantics (CreationWong/Klez).
    salt = raw_salt.zfill(16) if salt_mode == "zfill" else raw_salt
    difficulty = int(parts[4])
    if difficulty <= 0 or difficulty > DIFFICULTY_MAX:
        raise ValueError("difficulty out of range")
    return memory_cost, time_cost, salt, difficulty


def threshold_for(difficulty: int) -> float:
    # Exactly the original formula: BE32(hash[0:4]) must be < this.
    return 256 ** (4 - log(difficulty, 256))


def digest(pw: str, *, salt: bytes, memory_cost: int, time_cost: int,
           argon_type: Type, hash_len: int = 16) -> bytes:
    return hash_secret_raw(
        secret=pw.encode("utf-8"),
        salt=salt,
        time_cost=time_cost,
        memory_cost=memory_cost,
        parallelism=1,
        hash_len=hash_len,
        type=argon_type,
    )


def check(pw: str, *, salt, memory_cost, time_cost, argon_type, hash_len=16):
    """Return (ok, first4, raw_tag)."""
    raw = digest(pw, salt=salt, memory_cost=memory_cost, time_cost=time_cost,
                 argon_type=argon_type, hash_len=hash_len)
    first4 = unpack(">I", raw[0:4])[0]
    return first4, raw


def worker(wid, prefix, n0, step, salt, memory_cost, time_cost, argon_type,
           hash_len, difficulty_raw, found, outq, progress):
    n = n0
    while not found.is_set():
        pw = f"{PW_PREFIX}{prefix}-{n}"
        first4, raw = check(pw, salt=salt, memory_cost=memory_cost,
                            time_cost=time_cost, argon_type=argon_type,
                            hash_len=hash_len)
        if first4 < difficulty_raw:
            outq.put((pw, first4, hexlify(raw).decode()))
            found.set()
            return
        progress.put(1)
        n += step


def main():
    ap = ArgumentParser(description="Solve cock.li COCKCHALLENGE proof-of-work.")
    ap.add_argument("challenge", help="COCKCHALLENGE:<m>:<t>:<salt>:<difficulty>")
    ap.add_argument("--prefix", default="AAAE6268",
                    help="8 upper-hex chars after COCKLI-UNBLOCK- (default AAAE6268)")
    ap.add_argument("--workers", type=int, default=max(1, min(6, cpu_count() - 1)),
                    help="parallel workers (each needs memory_cost RAM!)")
    ap.add_argument("--type", choices=["i", "id"], default="i",
                    help="argon2 variant: i = era-correct default, id = modern")
    ap.add_argument("--hashlen", type=int, default=16,
                    help="tag length in bytes (era default 16; confirmed server refs use 32)")
    ap.add_argument("--salt-mode", choices=["zfill", "asis"], default="zfill",
                    help="zfill = zero-pad short salts to 16 bytes (default); "
                         "asis = salt bytes exactly as given (community-confirmed refs)")
    ap.add_argument("--start", type=int, default=1, help="first n to try")
    ap.add_argument("--verify", metavar="CODE",
                    help="just verify a candidate code, then exit")
    a = ap.parse_args()

    memory_cost, time_cost, salt, difficulty = parse_challenge(a.challenge, a.salt_mode)
    difficulty_raw = threshold_for(difficulty)
    argon_type = Type.I if a.type == "i" else Type.ID

    print(f"memory_cost={memory_cost}KiB time_cost={time_cost} salt={salt!r}")
    print(f"difficulty={difficulty}  target: BE32 < {difficulty_raw:.4f}")
    print(f"variant=Argon2{ a.type } hash_len={a.hashlen} salt_mode={a.salt_mode}"
          f"  expected iterations ~{difficulty}")

    if a.verify:
        t0 = time()
        first4, raw = check(a.verify, salt=salt, memory_cost=memory_cost,
                            time_cost=time_cost, argon_type=argon_type,
                            hash_len=a.hashlen)
        ok = first4 < difficulty_raw
        print(f"verify {a.verify}\n  first4={first4} ({'PASS' if ok else 'fail'})"
              f"  hash={hexlify(raw).decode()}  ({time()-t0:.2f}s)")
        exit(0 if ok else 1)

    found, outq, progress = Event(), Queue(), Queue()
    procs = []
    for wid in range(a.workers):
        p = Process(target=worker,
                    args=(wid, a.prefix.upper(), a.start + wid, a.workers, salt,
                          memory_cost, time_cost, argon_type, a.hashlen,
                          difficulty_raw, found, outq, progress))
        p.start()
        procs.append(p)

    print(f"searching with {a.workers} workers, prefix {PW_PREFIX}{a.prefix.upper()}- ...")
    t0, done = time(), 0
    solution = None
    try:
        while solution is None:
            try:
                solution = outq.get(timeout=0.5)
            except Empty:
                pass
            while True:
                try:
                    done += progress.get_nowait()
                except Empty:
                    break
            el = time() - t0
            rate = done / el if el else 0.0
            eta = (difficulty - done) / rate if rate else float("inf")
            print(f"\r{done} tried  {rate:.1f} it/s  elapsed {el:6.0f}s  eta {eta:6.0f}s   ",
                  end="", flush=True)
    except KeyboardInterrupt:
        print("\ninterrupted")
    finally:
        found.set()
        for p in procs:
            p.join(timeout=5)
            if p.is_alive():
                p.terminate()

    if solution:
        pw, first4, rawhex = solution
        print()
        print("SOLUTION FOUND")
        print(f"Your unblock code is: {pw}")
        print("This is the code you enter into the site to pass the challenge.")
        print()
        print("Here's the hash you generated. It just looks cool.")
        print(rawhex)
        print(f"(first4={first4} < {difficulty_raw:.4f})")
    else:
        exit(1)


if __name__ == "__main__":
    main()
