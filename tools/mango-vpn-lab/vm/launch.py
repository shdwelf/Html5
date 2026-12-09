#!/usr/bin/env python3
"""Launch only the separate x86-64 build/test hosts, never emulate the boards."""
import argparse
import json
import os
from pathlib import Path
import shutil
import sys

HERE = Path(__file__).resolve().parent


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("role", choices=("build", "test"))
    p.add_argument("--first-boot-seed", action="store_true")
    p.add_argument("--setup-egress", action="store_true", help="test VM only: explicit Internet for apt/image setup")
    p.add_argument("--kvm", action="store_true", help="explicitly request available hardware acceleration")
    args = p.parse_args()
    if not shutil.which("qemu-system-x86_64"):
        raise ValueError("QEMU x86-64 is missing")
    out = HERE / "output" / args.role
    r = json.loads((out / "prepared.json").read_text())
    if r.get("role") != args.role or not (out / "root.qcow2").is_file():
        raise ValueError("prepare the actual persistent VM disk first")
    if args.first_boot_seed and not (out / "seed.iso").is_file():
        raise ValueError("cloud-init seed missing")
    # The isolated test VM has NO Internet by default. Only loopback SSH is
    # forwarded, never public VPN/SDR/application ports. Compose is internal too.
    net = f"user,id=net0,hostfwd=tcp:127.0.0.1:{r['ssh_port']}-:22"
    if args.role == "test" and not args.setup_egress:
        net += ",restrict=on"
    command = ["qemu-system-x86_64", "-name", "mango-" + args.role, "-machine", "q35",
               "-accel", "kvm" if args.kvm else "tcg", "-m", str(r["ram_mib"]), "-smp", str(r["cpus"]),
               "-drive", f"file={out / 'root.qcow2'},format=qcow2,if=virtio",
               "-netdev", net, "-device", "virtio-net-pci,netdev=net0", "-nographic", "-monitor", "none"]
    if args.first_boot_seed:
        command += ["-drive", f"file={out / 'seed.iso'},format=raw,if=virtio,readonly=on"]
    os.execvp(command[0], command)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError) as error:
        print("VM launch incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
