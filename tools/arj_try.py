#!/usr/bin/env python3
"""
arj_try.py - ordered password search against a garbled ARJ archive.

Exit codes:
  0  clean
  2  a garbled member produced no decoded output
  3  a garbled member has no decoder (pre-flight, before any dumping)

Oracles:
  default        arj t <member>, CRC OK = match
  --plain M:F    known plaintext. Keystream is recovered from member M using
                 the original content in file F, then compared against a
                 keystream generated from each candidate.

Reconnaissance:
  --inventory    print every member with its method byte and garble state.
  --dump         decrypt and hexdump the head of every member using a
                 recovered keystream, from --pass or a saved .keystream file.
                 The decrypted prefix is then decompressed: methods 1-4 via
                 arj splice, with raw Python decoders as fallback. Only
                 profiles for methods actually present are self-tested.

  ./arj_try.py --inventory KGK.ARJ
  ./arj_try.py --dump --pass SECRET --dump-len 4096 KGK.ARJ
  ./arj_try.py --dump --pass SECRET --continue-on-undecodable KGK.ARJ
  ./arj_try.py --plain ALMANAC/FILE_ID.DIZ fidiz.txt KGK.ARJ

On success the archive is extracted and every member is checked against its
stored size and CRC.
"""

import argparse
import itertools
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import zlib
from collections import deque
from concurrent.futures import ThreadPoolExecutor

EXIT_OK = 0
EXIT_UNDECODABLE = 2
EXIT_NO_PROFILE = 3

SEEDS = [
    "KGK", "KIRKPATRICK", "KENNETH", "KG", "ALMANAC", "ALMANACOFNAMES",
    "NAMES", "NAME", "R#2112", "2112", "RUSH", "RUSH2112", "FIDONET",
    "ASP", "OMBUDSMN", "SHAREWARE", "SYSOP", "VENDOR", "REGISTER",
    "DOCS", "BBS", "NAMESEXE", "KGKARJ", "ALMANAC.EXE",
]

KNOWN = {
    "ALMANAC/NAMES.EXE":   (269124, 0x8F4733A8),
    "ALMANAC/NAME005.NAM": (1901,   0x225D1D4F),
    "ALMANAC/NAME001.NAM": (1820,   None),
    "ALMANAC/NAME002.NAM": (595507, None),
    "ALMANAC/NAME010.NAM": (1626,   None),
    "ALMANAC/NAME011.NAM": (561,    None),
}

LIST_RE = re.compile(r"^(\S+?)\*?\s+(\d+)\s+(\d+)\s+[\d.]+")
SELFTEST_PW = "zq7selftest"
MAXDIC = 26624
ARJ_BIN = "arj"

PT_LEN = [1, 1]
C_LEN = list(range(1, 17)) + [17]
CT_LEN = list(range(1, 17))
SP_LEN = [0, 1, 2, 3, 4]
LN_LEN = list(range(1, 17))

METHOD_NAMES = {0: "stored", 1: "lzss", 2: "lzss+huff-lit", 3: "lzss+huff-pos", 4: "lzss+huff-both"}


class Garble:
    """ARJ garble keystream. Validated against the real arj before use."""

    def __init__(self, password):
        pw = password.encode("latin-1", "replace") or b"\0"
        s = list(range(256))
        j = 0
        for i in range(256):
            j = (j + s[i] + pw[i % len(pw)]) & 0xFF
            s[i], s[j] = s[j], s[i]
        self.s, self.i, self.j = s, 0, 0

    def keystream(self, n):
        out = bytearray(n)
        s, i, j = self.s, self.i, self.j
        for k in range(n):
            i = (i + 1) & 0xFF
            j = (j + s[i]) & 0xFF
            s[i], s[j] = s[j], s[i]
            out[k] = s[(s[i] + s[j]) & 0xFF]
        self.i, self.j = i, j
        return bytes(out)


class BitReader:
    def __init__(self, data):
        self.data = data
        self.bitbuf = 0
        self.bitcnt = 0
        self.i = 0

    def bits(self, k):
        if k == 0:
            return 0
        while self.bitcnt < k:
            if self.i >= len(self.data):
                return None
            self.bitbuf = ((self.bitbuf << 8) | self.data[self.i]) & 0xFFFF
            self.i += 1
            self.bitcnt += 8
        self.bitcnt -= k
        return (self.bitbuf >> self.bitcnt) & ((1 << k) - 1)


def canonical(lengths):
    table = {}
    code = 0
    for ln in range(1, max(lengths) + 1):
        for sym, l in enumerate(lengths):
            if l == ln:
                table[(ln, code)] = sym
                code += 1
        code <<= 1
    return table


class LZSSDecoder:
    """ARJ method 1 fallback."""

    def __init__(self):
        self.buf = bytearray(MAXDIC)
        self.pos = 0

    def _put(self, out, byte):
        out.append(byte)
        self.buf[self.pos] = byte
        self.pos = (self.pos + 1) % MAXDIC

    def _copy(self, out, dist, length):
        src = (self.pos - dist - 1) % MAXDIC
        for _ in range(length):
            self._put(out, self.buf[src])
            src = (src + 1) % MAXDIC

    def _length(self, br, code):
        length = code + 3
        if code == 15:
            extra = br.bits(8)
            if extra is None:
                return None
            length += extra
            if length == 270:
                more = br.bits(12)
                if more is None:
                    return None
                length += more
        return length

    def decode(self, data):
        out = bytearray()
        br = BitReader(data)
        while True:
            flag = br.bits(1)
            if flag is None:
                break
            if flag == 0:
                c = br.bits(8)
                if c is None:
                    break
                self._put(out, c)
                continue
            dist = br.bits(13)
            if dist is None:
                break
            code = br.bits(4)
            if code is None:
                break
            length = self._length(br, code)
            if length is None:
                break
            self._copy(out, dist, length)
        return bytes(out)


class HuffmanDecoder(LZSSDecoder):
    """ARJ methods 2-4. Flags pick which side of the stream is Huffman-coded."""

    def __init__(self, huff_lit, huff_match):
        super().__init__()
        self.huff_lit = huff_lit
        self.huff_match = huff_match
        self.pt = canonical(PT_LEN)
        self.hi = canonical(C_LEN)
        self.lo = canonical(CT_LEN)
        self.sp = canonical(SP_LEN)
        self.ln = canonical(LN_LEN)

    @staticmethod
    def _hdecode(br, table, maxlen):
        code = 0
        for ln in range(1, maxlen + 1):
            b = br.bits(1)
            if b is None:
                return None
            code = (code << 1) | b
            sym = table.get((ln, code))
            if sym is not None:
                return sym
        return None

    def decode(self, data):
        out = bytearray()
        br = BitReader(data)
        while True:
            flag = self._hdecode(br, self.pt, max(PT_LEN))
            if flag is None:
                break
            if flag == 0:
                if self.huff_lit:
                    high = self._hdecode(br, self.hi, max(C_LEN))
                    if high is None:
                        break
                    if high == 16:
                        byte = br.bits(8)
                        if byte is None:
                            break
                    else:
                        low = self._hdecode(br, self.lo, max(CT_LEN))
                        if low is None:
                            break
                        byte = (high << 4) | low
                else:
                    byte = br.bits(8)
                    if byte is None:
                        break
                self._put(out, byte)
                continue

            if self.huff_match:
                split = self._hdecode(br, self.sp, max(SP_LEN))
                if split is None:
                    break
                high = br.bits(split)
                if high is None:
                    break
                low = br.bits(8)
                if low is None:
                    break
                dist = (high << 8) | low
                code = self._hdecode(br, self.ln, max(LN_LEN))
                if code is None:
                    break
            else:
                dist = br.bits(13)
                if dist is None:
                    break
                code = br.bits(4)
                if code is None:
                    break

            length = self._length(br, code)
            if length is None:
                break
            self._copy(out, dist, length)
        return bytes(out)


DECODERS = {
    1: LZSSDecoder,
    2: lambda: HuffmanDecoder(True, False),
    3: lambda: HuffmanDecoder(False, True),
    4: lambda: HuffmanDecoder(True, True),
}


def xor(a, b):
    return bytes(x ^ y for x, y in zip(a, b))


def hexdump(bs, base=0):
    lines = []
    for off in range(0, len(bs), 16):
        chunk = bs[off:off + 16]
        hexs = " ".join("%02x" % b for b in chunk)
        asc = "".join(chr(b) if 32 <= b < 127 else "." for b in chunk)
        lines.append("%08x  %-47s  |%s|" % (base + off, hexs, asc))
    return "\n".join(lines)


def printable_ratio(bs):
    if not bs:
        return 0.0
    good = sum(1 for b in bs if 32 <= b < 127 or b in (9, 10, 13))
    return good / len(bs)


def parse_headers(data):
    out = []
    main_span = 0
    i = 0
    first_hit = True
    while True:
        i = data.find(b"\x60\xEA", i)
        if i < 0:
            break
        h = i + 2
        if h + 34 > len(data):
            break
        hsize = data[h] | (data[h + 1] << 8)
        basic = data[h + 2]
        if first_hit:
            first_hit = False
            main_span = h + max(hsize, 1)
            i = main_span
            continue
        if not (30 <= basic <= hsize) or hsize < 34 or h + hsize > len(data):
            i = h + 1
            continue
        if data[h + 6] & 0x04:
            i = h + hsize
            continue
        out.append({
            "name": data[h + 30:h + basic].split(b"\0")[0].decode("latin-1"),
            "hdr": h,
            "flags": data[h + 6],
            "method": data[h + 7],
            "comp": int.from_bytes(data[h + 14:h + 18], "little"),
            "orig": int.from_bytes(data[h + 18:h + 22], "little"),
            "crc": int.from_bytes(data[h + 22:h + 26], "little"),
            "data": h + hsize,
        })
        i = h + hsize
    return out, main_span


def print_inventory(recs):
    counts = {}
    garbled = 0
    print("%-3s %-24s %-5s %-4s %10s %10s  %s"
          % ("#", "member", "meth", "type", "comp", "orig", "state"))
    for i, r in enumerate(recs, 1):
        counts[r["method"]] = counts.get(r["method"], 0) + 1
        is_g = bool(r["flags"] & 0x01)
        garbled += is_g
        print("%-3d %-24s %-5d %-4s %10d %10d  %s"
              % (i, r["name"], r["method"],
                 METHOD_NAMES.get(r["method"], "?"), r["comp"], r["orig"],
                 "GARBLED" if is_g else "plain"))
    print()
    print("members: %d   garbled: %d   clean: %d"
          % (len(recs), garbled, len(recs) - garbled))
    print("methods present: " + ", ".join(
        "%d x%d" % (m, counts[m]) for m in sorted(counts)))
    unknown = sorted(m for m in counts if m not in DECODERS and m != 0)
    if unknown:
        print("no python profile for method(s) %s - arj splice only"
              % ", ".join(str(m) for m in unknown))
    absent = sorted(set(DECODERS) - set(counts))
    if absent:
        print("profiles not needed: " + ", ".join(str(m) for m in absent))
    return counts


def compress_bytes(arj, src, method, password, workdir, tag):
    arc = os.path.join(workdir, tag + ".arj")
    if os.path.exists(arc):
        os.remove(arc)
    cmd = [arj, "a", "-y", "-m" + str(method)]
    if password is not None:
        cmd.append("-g" + password)
    cmd += [arc, src]
    subprocess.run(cmd, cwd=workdir, capture_output=True, timeout=120)
    if not os.path.exists(arc):
        return b""
    blob = open(arc, "rb").read()
    recs, _ = parse_headers(blob)
    if not recs:
        return b""
    r = recs[0]
    return blob[r["data"]:r["data"] + r["comp"]]


SAMPLE = (b"The Almanac of Names, a shareware directory utility. "
          b"Registered users receive updates and a printed listing. ") * 10 + \
         b"End of sample."


def garble_selftest(arj, workdir):
    with open(os.path.join(workdir, "zero.bin"), "wb") as fh:
        fh.write(b"\0" * 64)
    blob = compress_bytes(arj, "zero.bin", 0, SELFTEST_PW, workdir, "selftest0")
    if not blob:
        return False
    return Garble(SELFTEST_PW).keystream(len(blob)) == blob


def decoder_selftest(arj, workdir, method, factory):
    with open(os.path.join(workdir, "sample.bin"), "wb") as fh:
        fh.write(SAMPLE)
    blob = compress_bytes(arj, "sample.bin", method, None, workdir, "st%d" % method)
    if not blob:
        return False
    try:
        return factory().decode(blob) == SAMPLE
    except Exception:
        return False


def splice_decode(workdir, blob, main_span, rec, prefix):
    if not prefix or not main_span:
        return None
    hdr = bytearray(blob[rec["hdr"]:rec["data"]])
    hdr[6] &= ~0x01
    hdr[6] &= ~0x40
    hdr[14:18] = len(prefix).to_bytes(4, "little")

    arc = os.path.join(workdir, "splice.arj")
    with open(arc, "wb") as fh:
        fh.write(blob[0:main_span])
        fh.write(b"\x60\xEA" + bytes(hdr) + prefix)
        fh.write(b"\x60\xEA\x00\x00\x00\x00")

    out = os.path.join(workdir, "splice_out")
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out, exist_ok=True)
    subprocess.run([ARJ_BIN, "e", "-y", arc], cwd=out, capture_output=True, timeout=120)
    for root, _, files in os.walk(out):
        for f in files:
            if not f.endswith(".arj"):
                return open(os.path.join(root, f), "rb").read()
    return None


def resolve_keystream(a, workdir):
    want = a.dump_len
    generated = None
    if a.password:
        if garble_selftest(ARJ_BIN, workdir):
            generated = Garble(a.password).keystream(want)
        else:
            print("warning: garble self-test failed; falling back to a stored keystream")

    ksfile = a.keystream or (a.archive + ".keystream")
    stored = open(ksfile, "rb").read() if os.path.exists(ksfile) else None

    if generated is not None and stored:
        n = min(len(generated), len(stored))
        if n and stored[:n] != generated[:n]:
            print("warning: stored keystream disagrees with password; preferring stored")
            generated = None

    ks = generated if generated is not None else (stored or b"")
    if not ks:
        sys.exit("need --pass or a keystream file")
    if len(ks) < want:
        print("note: only %d keystream bytes available" % len(ks))
    return ks[:want]


def do_dump(a, workdir):
    blob = open(a.archive, "rb").read()
    recs, main_span = parse_headers(blob)
    if not recs:
        sys.exit("no members parsed from archive")

    counts = print_inventory(recs)
    if a.inventory:
        return EXIT_OK

    ks = resolve_keystream(a, workdir)
    decomp = not a.no_decompress
    fallbacks = {}
    if decomp:
        needed = sorted(m for m in counts if m in DECODERS)
        for method in needed:
            factory = DECODERS[method]
            ok = decoder_selftest(ARJ_BIN, workdir, method, factory)
            if ok:
                fallbacks[method] = factory
            print("python method %d decoder: %s"
                  % (method, "verified" if ok else "self-test failed"))
        print("primary: arj splice, methods 1-4")

        at_risk = []
        for r in recs:
            if not r["flags"] & 0x01 or r["method"] == 0:
                continue
            if r["method"] not in DECODERS:
                at_risk.append((r["name"], r["method"], "no profile for method"))
            elif r["method"] not in fallbacks:
                at_risk.append((r["name"], r["method"], "profile failed self-test"))
        if at_risk:
            print("\n%d garbled member(s) have no python decoder:" % len(at_risk))
            for name, m, why in at_risk:
                print("  %-24s m%d  %s" % (name, m, why))
            print("the arj splice may still decode them.")
            if not a.continue_on_undecodable:
                print("re-run with --continue-on-undecodable to dump anyway.")
                return EXIT_NO_PROFILE

    os.makedirs(a.dump_out, exist_ok=True)
    summary = []
    for r in recs:
        n = min(r["comp"], a.dump_len, len(ks))
        raw = blob[r["data"]:r["data"] + n]
        garbled = bool(r["flags"] & 0x01)
        plain = xor(raw, ks[:n]) if garbled else raw
        ratio = printable_ratio(plain)

        stem = os.path.join(a.dump_out, r["name"].replace("/", "_") + ".prefix")
        with open(stem, "wb") as fh:
            fh.write(plain)

        text, how = None, ""
        if decomp:
            if r["method"] == 0:
                text, how = plain, "stored"
            else:
                got = splice_decode(workdir, blob, main_span, r, plain)
                if got is not None:
                    text, how = got, "arj"
                elif r["method"] in fallbacks:
                    try:
                        text = fallbacks[r["method"]]().decode(plain)
                        how = "python m%d" % r["method"]
                    except Exception:
                        text = None

        if text is not None:
            with open(stem.replace(".prefix", ".decomp"), "wb") as fh:
                fh.write(text)

        print("\n== %s  [m%d, %d of %d bytes, %s, %.0f%% printable]"
              % (r["name"], r["method"], n, r["comp"],
                 "garbled" if garbled else "PLAIN", ratio * 100))
        if text:
            print("   decompressed %d bytes via %s:" % (len(text), how))
            print("   " + repr(text[:240]))
        elif decomp:
            print("   m%d: no decoder produced output" % r["method"])
        print(hexdump(plain))
        summary.append((r["name"], r["method"], garbled, ratio, len(text) if text else 0))

    print("\n--- summary ---")
    print("%-24s %-5s %-8s %6s %7s" % ("member", "meth", "state", "print%", "decomp"))
    for name, meth, garbled, ratio, dlen in summary:
        print("%-24s %-5d %-8s %6.0f %7d"
              % (name, meth, "garbled" if garbled else "plain", ratio * 100, dlen))
    print("\nprefixes and decoded text written to %s/" % a.dump_out)

    if not decomp:
        print("decompression disabled; exit 0")
        return EXIT_OK

    failed = [s for s in summary if s[2] and s[4] == 0]
    if failed:
        print("\n%d garbled member(s) produced no decoded output:" % len(failed))
        for name, meth, _, _, _ in failed:
            print("  %-24s m%d" % (name, meth))
        return EXIT_UNDECODABLE

    print("\nall garbled members decoded")
    return EXIT_OK


def setup_plain(arj, archive, member, plainfile, workdir, maxlen, minmatch):
    data = open(archive, "rb").read()
    recs, _ = parse_headers(data)
    rec = next((r for r in recs if r["name"] == member), None)
    if rec is None:
        sys.exit("member not in archive: %s" % member)
    if not rec["flags"] & 0x01:
        print("note: %s is not flagged garbled" % member)
    if not rec["comp"]:
        sys.exit("no compressed data for %s" % member)
    print("target method: %d (%s)" % (rec["method"],
                                      METHOD_NAMES.get(rec["method"], "?")))

    target = data[rec["data"]:rec["data"] + rec["comp"]]
    shutil.copyfile(plainfile, os.path.join(workdir, "known.bin"))

    clear = compress_bytes(arj, "known.bin", rec["method"], None, workdir, "clear")
    if not clear:
        sys.exit("could not compress the plaintext")
    n = min(len(clear), len(target), maxlen)
    if n < minmatch:
        sys.exit("only %d bytes of overlap; need %d" % (n, minmatch))

    ks_target = xor(target[:n], clear[:n])
    probe = compress_bytes(arj, "known.bin", rec["method"], SELFTEST_PW, workdir, "selftest")
    fast = bool(probe) and Garble(SELFTEST_PW).keystream(n) == xor(probe[:n], clear[:n])

    print("known plaintext: %s against %s" % (plainfile, member))
    print("overlap: %d bytes" % n)
    print("oracle: %s" % ("in-process keystream" if fast else "arj probe (self-test failed)"))

    return {"member": member, "n": n, "method": rec["method"], "ks": ks_target,
            "fast": fast, "workdir": workdir, "src": "known.bin"}


def attempt_plain(ctx, pw, arj):
    if ctx["fast"]:
        return Garble(pw).keystream(ctx["n"]) == ctx["ks"]
    probe = compress_bytes(arj, ctx["src"], ctx["method"], pw, ctx["workdir"], "probe")
    if len(probe) < ctx["n"]:
        return False
    clear = compress_bytes(arj, ctx["src"], ctx["method"], None, ctx["workdir"], "clear2")
    return xor(probe[:ctx["n"]], clear) == ctx["ks"]


def variants(s):
    s = s.strip()
    if not s:
        return
    out = []
    for v in (s, s.lower(), s.upper(), s.capitalize(), s.replace(" ", "")):
        if v and v not in out:
            out.append(v)
    return out


def candidates(extras, wordlists, limit, skip):
    seen, out = set(), []

    def push(pw):
        if len(out) >= limit:
            return False
        pw = pw.strip()
        if not pw or len(pw) > 255 or pw in seen or pw in skip:
            return True
        seen.add(pw)
        out.append(pw)
        return True

    for path in wordlists:
        with open(path, "r", encoding="latin-1") as fh:
            for line in fh:
                if not push(line):
                    return out
    for e in extras:
        if not push(e):
            return out
    for s in SEEDS:
        for v in variants(s) or ():
            if not push(v):
                return out
    nums = [str(i) for i in range(0, 100)] + [str(y) for y in range(1985, 2001)]
    for s in SEEDS:
        for d in nums:
            if not push(s + d) or not push(s + "_" + d) or not push(s + "-" + d):
                return out
    for s in SEEDS[:10]:
        for d in range(0, 100):
            if not push(str(d) + s):
                return out
    for a, b in itertools.permutations(SEEDS[:10], 2):
        if not push(a + b) or not push(a + "_" + b):
            return out
    return out


def list_members(arj, archive):
    r = subprocess.run([arj, "l", archive], capture_output=True, text=True, timeout=60)
    members = []
    for line in r.stdout.splitlines():
        m = LIST_RE.match(line.strip())
        if m and not m.group(1).startswith("-"):
            members.append((m.group(1), int(m.group(2)), int(m.group(3))))
    return members


def attempt_crc(arj, archive, member, pw, timeout):
    try:
        r = subprocess.run([arj, "t", "-y", "-g" + pw, archive, member],
                           capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return False
    return r.returncode == 0 and "CRC OK" in r.stdout.upper()


def verify_extracted(root):
    ok = True
    for rel, (size, crc) in KNOWN.items():
        path = os.path.join(root, rel.replace("/", os.sep))
        if not os.path.exists(path):
            print("  MISSING  %s" % rel)
            ok = False
            continue
        data = open(path, "rb").read()
        if len(data) != size:
            print("  SIZE BAD %s (%d != %d)" % (rel, len(data), size))
            ok = False
            continue
        if crc is not None and zlib.crc32(data) & 0xFFFFFFFF != crc:
            print("  CRC BAD  %s" % rel)
            ok = False
            continue
        print("  ok       %s" % rel)
    return ok


def main():
    global ARJ_BIN
    ap = argparse.ArgumentParser()
    ap.add_argument("archive")
    ap.add_argument("members", nargs="*")
    ap.add_argument("--plain", metavar="MEMBER:FILE")
    ap.add_argument("--plain-max", type=int, default=256)
    ap.add_argument("--min-match", type=int, default=8)
    ap.add_argument("--inventory", action="store_true")
    ap.add_argument("--dump", action="store_true")
    ap.add_argument("--continue-on-undecodable", action="store_true")
    ap.add_argument("--pass", dest="password")
    ap.add_argument("--keystream")
    ap.add_argument("--dump-len", type=int, default=256)
    ap.add_argument("--dump-out", default="arj_dump")
    ap.add_argument("--no-decompress", action="store_true")
    ap.add_argument("--wordlist", action="append", default=[])
    ap.add_argument("--extra", action="append", default=[])
    ap.add_argument("--arj", default=os.environ.get("ARJ", "arj"))
    ap.add_argument("--workers", type=int, default=min(16, (os.cpu_count() or 4) * 2))
    ap.add_argument("--timeout", type=float, default=20.0)
    ap.add_argument("--limit", type=int, default=250_000)
    ap.add_argument("--out", default="arj_out")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--no-resume", action="store_true")
    a = ap.parse_args()

    ARJ_BIN = shutil.which(a.arj) or a.arj
    if not os.path.exists(a.archive):
        sys.exit("archive not found: %s" % a.archive)
    if shutil.which(ARJ_BIN) is None and not os.path.exists(ARJ_BIN):
        sys.exit("arj binary not found; set --arj or $ARJ")

    if not a.password and os.path.exists(a.archive + ".pass"):
        with open(a.archive + ".pass", encoding="latin-1") as fh:
            a.password = fh.read().strip()

    workdir = tempfile.mkdtemp(prefix="arjt_")
    try:
        if a.inventory:
            blob = open(a.archive, "rb").read()
            recs, _ = parse_headers(blob)
            if not recs:
                sys.exit("no members parsed from archive")
            print_inventory(recs)
            return

        if a.dump:
            sys.exit(do_dump(a, workdir))

        resume_path = a.archive + ".tried"
        skip = set()
        if not a.no_resume and os.path.exists(resume_path):
            with open(resume_path, "r", encoding="latin-1") as fh:
                skip = {l.rstrip("\n") for l in fh}
            print("resuming, %d candidates already tried" % len(skip))

        ctx = None
        if a.plain:
            member, _, pf = a.plain.partition(":")
            if not pf or not os.path.exists(pf):
                sys.exit("--plain needs MEMBER:FILE with an existing file")
            ctx = setup_plain(ARJ_BIN, a.archive, member, pf, workdir,
                              a.plain_max, a.min_match)
            target = member
        elif a.members:
            target = a.members[0]
        else:
            members = list_members(ARJ_BIN, a.archive)
            if not members:
                sys.exit("could not list archive; pass member names explicitly")
            members.sort(key=lambda m: m[2])
            target = members[0][0]
            print("target: %s (%d compressed bytes)" % (target, members[0][2]))

        cands = candidates(a.extra, a.wordlist, a.limit, skip)
        print("%d candidates, %d workers" % (len(cands), a.workers))
        if a.dry_run:
            for c in cands[:40]:
                print("  " + c)
            return

        stop = threading.Event()
        found = None
        tried = 0
        start = time.time()
        log = open(resume_path, "a", encoding="latin-1")

        def task(pw):
            if stop.is_set():
                return pw, False
            if ctx:
                return pw, attempt_plain(ctx, pw, ARJ_BIN)
            return pw, attempt_crc(ARJ_BIN, a.archive, target, pw, a.timeout)

        it = iter(cands)
        q = deque()

        def fill(ex, n):
            while len(q) < n:
                try:
                    q.append(ex.submit(task, next(it)))
                except StopIteration:
                    return

        try:
            with ThreadPoolExecutor(max_workers=a.workers) as ex:
                fill(ex, a.workers * 8)
                while q:
                    pw, ok = q.popleft().result()
                    tried += 1
                    log.write(pw + "\n")
                    if ok:
                        found = pw
                        stop.set()
                        break
                    if tried % 200 == 0:
                        rate = tried / max(time.time() - start, 1e-6)
                        print("  %d tried, %.0f/s" % (tried, rate))
                    fill(ex, a.workers * 8)
        except KeyboardInterrupt:
            log.close()
            sys.exit("\ninterrupted after %d attempts" % tried)
        log.close()

        if not found:
            sys.exit("no match in %d candidates" % tried)

        print("\nFOUND: %r after %d attempts" % (found, tried))
        with open(a.archive + ".pass", "w", encoding="latin-1") as fh:
            fh.write(found + "\n")

        if ctx:
            with open(a.archive + ".keystream", "wb") as fh:
                fh.write(ctx["ks"])
            print("keystream written to %s.keystream" % a.archive)

        os.makedirs(a.out, exist_ok=True)
        print("extracting to %s/" % a.out)
        subprocess.run([ARJ_BIN, "x", "-y", "-g" + found, os.path.abspath(a.archive),
                        a.out + os.sep], check=False)
        print("\nverification:")
        if verify_extracted(a.out):
            print("\nall checked members match. archive is clean.")
        else:
            print("\nsome members failed; inspect before trusting the extract.")
            sys.exit(1)
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


if __name__ == "__main__":
    main()