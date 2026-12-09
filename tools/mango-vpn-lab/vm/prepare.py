#!/usr/bin/env python3
"""Create real persistent x86-64 build/test VM disks from a LOCAL verified image.

Requires a separately obtained official Ubuntu24.04 amd64 cloud-image QCOW2 and
its independently checked SHA256. No image/SDK fetch, key generation, VM start,
port publication or boot-success inference is performed by this command.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys

HERE = Path(__file__).resolve().parent
SIZES = {"build": {"disk_gib": 120, "ram_mib": 16384, "cpus": 4, "ssh_port": 2222, "min_free_gib": 100},
         "test": {"disk_gib": 24, "ram_mib": 3072, "cpus": 2, "ssh_port": 2223, "min_free_gib": 8}}


def sha256(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def public_key(text):
    fields = text.strip().split()
    if len(fields) < 2 or fields[0] != "ssh-ed25519" or "\n" in text.strip() or "\r" in text:
        raise ValueError("provide one OpenSSH Ed25519 PUBLIC key, never a private key")
    raw = base64.b64decode(fields[1], validate=True)
    if raw[:4] != struct.pack(">I", 11) or raw[4:15] != b"ssh-ed25519" or raw[15:19] != struct.pack(">I", 32) or len(raw) != 51:
        raise ValueError("invalid Ed25519 public-key encoding")
    return fields[0] + " " + fields[1]  # Do not retain personal comments.


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("role", choices=SIZES)
    p.add_argument("--cloud-image", required=True, type=Path)
    p.add_argument("--cloud-image-sha256", required=True)
    p.add_argument("--ssh-public-key", required=True, type=Path)
    args = p.parse_args()
    if not re.fullmatch(r"[a-f0-9]{64}", args.cloud_image_sha256) or args.cloud_image.is_symlink() or not args.cloud_image.is_file():
        raise ValueError("regular, hash-pinned local cloud image required")
    key = public_key(args.ssh_public_key.read_text())
    for tool in ("qemu-img", "cloud-localds"):
        if not shutil.which(tool):
            raise ValueError("missing VM preparation tool: " + tool)
    if sha256(args.cloud_image) != args.cloud_image_sha256:
        raise ValueError("cloud image checksum mismatch; nothing created")
    size = SIZES[args.role]
    if shutil.disk_usage(HERE).free < size["min_free_gib"] * 1024 ** 3:
        raise ValueError(f"need at least {size['min_free_gib']}GiB free for this role; no existing work is deleted")
    info = json.loads(subprocess.run(["qemu-img", "info", "-f", "qcow2", "--output=json", str(args.cloud_image)], check=True, capture_output=True, text=True).stdout)
    if info.get("format") != "qcow2" or info.get("backing-filename") or 'data-file' in json.dumps(info):
        raise ValueError("use a standalone official QCOW2, never a backing/external-data-file image")
    out = HERE / "output" / args.role
    if out.is_symlink() or out.exists():
        raise ValueError("VM output already exists; refusing to overwrite/delete a VM")
    out.mkdir(parents=True, mode=0o700)
    os.chmod(out, 0o700)
    user = json.loads((HERE / (args.role + ".user-data.json")).read_text())
    user["users"][0]["ssh_authorized_keys"] = [key]
    (out / "user-data").write_text("#cloud-config\n" + json.dumps(user, indent=2) + "\n")
    (out / "meta-data").write_text(json.dumps({"instance-id": "mango-" + args.role, "local-hostname": user["hostname"]}) + "\n")
    previous = os.umask(0o077)
    try:
        subprocess.run(["qemu-img", "convert", "-f", "qcow2", "-O", "qcow2", str(args.cloud_image.resolve()), str(out / "root.qcow2")], check=True)
        subprocess.run(["qemu-img", "resize", "-f", "qcow2", str(out / "root.qcow2"), str(size["disk_gib"]) + "G"], check=True)
        subprocess.run(["cloud-localds", str(out / "seed.iso"), str(out / "user-data"), str(out / "meta-data")], check=True)
    finally:
        os.umask(previous)
    (out / "prepared.json").write_text(json.dumps({"schema": 1, "role": args.role, "source_image_sha256": args.cloud_image_sha256,
        **size, "boot_tested": False, "firmware_compiled": False, "persistent_disk_created": True}, indent=2) + "\n")
    print("Persistent disk + cloud-init seed prepared, NOT boot tested: " + str(out))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        print("VM preparation incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
