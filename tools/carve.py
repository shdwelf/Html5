#!/usr/bin/env python3
"""
carve.py - locate ciphertext regions in a FAT12 floppy image or a bare file.

Scores sliding windows on Shannon entropy and printable density, groups hot
windows into runs, trims to plausible boundaries, and checks each run for a
little-endian length prefix that matches its own size. Emits each candidate
plus a JSON manifest.

  ./carve.py sneakers.img -o cand
  ./carve.py --file SNEAKERS.EXE -o cand
  ./carve.py sneakers.img --list-only
"""

import argparse
import json
import math
import os
import struct
import sys

SECTOR = 512
ATTR_LFN = 0x0F
ATTR_VOL = 0x08
ATTR_DIR = 0x10


def entropy(buf):
    if not buf:
        return 0.0
    counts = [0] * 256
    for b in buf:
        counts[b] += 1
    n = len(buf)
    h = 0.0
    for c in counts:
        if c:
            p = c / n
            h -= p * math.log2(p)
    return h


def printable(buf):
    if not buf:
        return 0.0
    return sum(1 for b in buf if 32 <= b < 127 or b in (9, 10, 13)) / len(buf)


class Fat12:
    def __init__(self, blob):
        self.blob = blob
        bps = struct.unpack_from("<H", blob, 0x0B)[0]
        spc = blob[0x0D]
        res = struct.unpack_from("<H", blob, 0x0E)[0]
        nfats = blob[0x10]
        rootn = struct.unpack_from("<H", blob, 0x11)[0]
        spf = struct.unpack_from("<H", blob, 0x16)[0]
        if bps not in (512, 1024, 2048, 4096) or spc == 0:
            raise ValueError("not a FAT12 BPB")
        self.bps, self.spc = bps, spc
        self.fat_off = (res) * bps
        self.root_off = (res + nfats * spf) * bps
        self.data_off = self.root_off + rootn * 32
        self.cluster_bytes = bps * spc

    def _next(self, cluster):
        off = self.fat_off + (cluster * 3) // 2
        val = struct.unpack_from("<H", self.blob, off)[0]
        return (val & 0xFFF) if cluster % 2 == 0 else (val >> 4)

    def entries(self):
        for i in range(0, 0x2000, 32):
            e = self.blob[self.root_off + i:self.root_off + i + 32]
            if len(e) < 32 or e[0] == 0:
                break
            if e[0] == 0xE5:
                continue
            attr = e[11]
            if attr in (ATTR_LFN, ATTR_VOL) or attr & ATTR_DIR:
                continue
            name = e[0:8].decode("latin-1").rstrip()
            ext = e[8:11].decode("latin-1").rstrip()
            full = name + ("." + ext if ext else "")
            yield full, struct.unpack_from("<H", e, 26)[0], struct.unpack_from("<I", e, 28)[0]

    def read(self, cluster, size):
        out = bytearray()
        seen = set()
        while cluster and cluster < 0xFF8 and cluster not in seen:
            seen.add(cluster)
            off = self.data_off + (cluster - 2) * self.cluster_bytes
            out += self.blob[off:off + self.cluster_bytes]
            cluster = self._next(cluster)
            if len(out) >= size:
                break
        return bytes(out[:size])


def scan(name, data, a, manifest):
    windows = []
    step = a.step
    for off in range(0, max(len(data) - a.window, 0) + 1, step):
        w = data[off:off + a.window]
        h = entropy(w)
        p = printable(w)
        if h >= a.entropy and p <= a.max_print:
            windows.append((off, h, p))
    if not windows:
        return 0

    runs = []
    cur = [windows[0]]
    for w in windows[1:]:
        if w[0] - cur[-1][0] <= step * 2:
            cur.append(w)
        else:
            runs.append(cur)
            cur = [w]
    runs.append(cur)

    made = 0
    for run in runs:
        start = run[0][0]
        end = min(run[-1][0] + a.window, len(data))
        if end - start < a.min_len:
            continue
        start -= start % 256
        end = min(end + (256 - end % 256), len(data))
        block = data[start:end]
        h = entropy(block)
        p = printable(block)
        if h < a.entropy or p > a.max_print:
            continue

        prefix_ok, prefix_val = False, None
        for width, fmt in ((2, "<H"), (4, "<I")):
            if start >= width:
                v = struct.unpack_from(fmt, data, start - width)[0]
                if abs(v - len(block)) <= 16 or abs(v - (len(block) + 4)) <= 16:
                    prefix_ok, prefix_val = True, v
                    break

        idx = len(manifest["candidates"])
        out = os.path.join(a.out, "cand_%03d_%s_0x%x_%d.bin"
                           % (idx, name.replace(".", "_"), start, len(block)))
        open(out, "wb").write(block)
        manifest["candidates"].append({
            "source": name, "offset": start, "length": len(block),
            "entropy": round(h, 3), "printable": round(p, 3),
            "prefix_ok": prefix_ok, "prefix_value": prefix_val, "file": out,
        })
        print("  %-14s off=0x%-7x len=%-7d H=%.2f P=%.2f%s"
              % (name, start, len(block), h, p,
                 "  prefix=%d" % prefix_val if prefix_ok else ""))
        made += 1
    return made


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("image", nargs="?")
    ap.add_argument("--file")
    ap.add_argument("-o", "--out", default="cand")
    ap.add_argument("--list-only", action="store_true")
    ap.add_argument("--window", type=int, default=256)
    ap.add_argument("--step", type=int, default=64)
    ap.add_argument("--min-len", type=int, default=512)
    ap.add_argument("--entropy", type=float, default=7.2)
    ap.add_argument("--max-print", type=float, default=0.5)
    a = ap.parse_args()

    if not a.image and not a.file:
        sys.exit("give an image or --file")
    os.makedirs(a.out, exist_ok=True)
    manifest = {"candidates": []}

    targets = []
    if a.file:
        targets.append((os.path.basename(a.file), open(a.file, "rb").read()))
    else:
        blob = open(a.image, "rb").read()
        print("image %d bytes, magic %s" % (len(blob), blob[:3].hex()))
        if blob[:2] not in (b"\xEB", b"\xE9") and b"FAT" not in blob[:64]:
            print("warning: no FAT boot signature; trying raw scan anyway")
        try:
            vol = Fat12(blob)
            for name, cluster, size in vol.entries():
                print("  file %-14s cluster=%-5d size=%d" % (name, cluster, size))
                if a.list_only:
                    continue
                targets.append((name, vol.read(cluster, size)))
        except Exception as exc:
            print("FAT parse failed (%s); raw scanning whole image" % exc)
            targets.append((os.path.basename(a.image), blob))

    if a.list_only:
        return

    print("\nscanning %d target(s)" % len(targets))
    total = 0
    for name, data in targets:
        if len(data) < a.min_len:
            continue
        med = entropy(data[:min(len(data), 65536)])
        flag = "  <-- high baseline, may be packed" if med > 7.0 else ""
        print("\n%s (%d bytes, head entropy %.2f)%s" % (name, len(data), med, flag))
        total += scan(name, data, a, manifest)

    path = os.path.join(a.out, "candidates.json")
    json.dump(manifest, open(path, "w"), indent=1)
    print("\n%d candidate(s) -> %s" % (total, path))
    ranked = sorted(manifest["candidates"],
                    key=lambda c: (-c["prefix_ok"], -c["entropy"], -c["length"]))
    if ranked:
        print("\nbest first:")
        for c in ranked[:5]:
            print("  %s off=0x%x len=%d prefix=%s"
                  % (c["source"], c["offset"], c["length"], c["prefix_ok"]))
        print("\nfeed the top candidate to wrand.py as --target")


if __name__ == "__main__":
    main()