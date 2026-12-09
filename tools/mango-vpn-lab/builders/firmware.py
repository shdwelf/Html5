#!/usr/bin/env python3
"""Explicit full-source builds. Preflight is the default; never flashes a device.

OpenWrt is pinned to the GL-MT300N-V2 profile. Tina requires a COMPLETE, locally
reviewed MQ Pro SDK; the known legacy overlay alone is deliberately rejected.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import platform
import re
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent if (HERE.parent / "sources.json").is_file() else HERE
GIB = 1024 ** 3
REQUIRED = ("CONFIG_PACKAGE_kmod-tun=y", "CONFIG_PACKAGE_kmod-wireguard=y",
            "CONFIG_PACKAGE_wireguard-tools=y", "CONFIG_PACKAGE_openvpn-openssl=y")
PROFILE = "glinet_gl-mt300n-v2"
LUNCH = "d1-h_mq_pro-tina"


class BuildError(RuntimeError):
    pass


def digest(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def run(argv, cwd, capture=False):
    p = subprocess.run([str(a) for a in argv], cwd=cwd, check=False,
                       stdout=subprocess.PIPE if capture else None,
                       stderr=subprocess.PIPE if capture else None, text=True)
    if p.returncode:
        raise BuildError(f"{Path(argv[0]).name} failed, exit {p.returncode}; no artifact accepted")
    return p.stdout.strip() if capture else ""


def existing_parent(path):
    path = Path(path).absolute()
    while not path.exists():
        path = path.parent
    return path


def preflight(kind, work):
    required = 35 if kind == "openwrt" else 80
    free = shutil.disk_usage(existing_parent(work)).free
    missing = [p for p in ("git", "make", "gcc", "python3", "bash") if not shutil.which(p)]
    blockers = []
    if platform.system() != "Linux" or platform.machine() not in ("x86_64", "amd64"):
        blockers.append("builders currently support Linux x86-64 build hosts only")
    if missing:
        blockers.append("missing tools: " + ", ".join(missing))
    if free < required * GIB:
        blockers.append(f"need at least {required} GiB free; have {free / GIB:.2f} GiB")
    return {"kind": kind, "free_bytes": free, "minimum_free_gib": required,
            "blockers": blockers, "compiled": False, "boot_tested": False}


def contained(root, name, regular=True):
    p = PurePosixPath(name)
    if not name or p.is_absolute() or ".." in p.parts or "\\" in name:
        raise BuildError("SDK review path must be a relative contained path")
    root = Path(root).resolve()
    path = root.joinpath(*p.parts)
    if path.is_symlink() or not path.resolve().is_relative_to(root):
        raise BuildError("SDK review path escapes or is a symlink")
    if regular and not path.is_file():
        raise BuildError("missing full-SDK file: " + name)
    return path


def check_config(text, openwrt=False):
    lines = set(text.splitlines())
    needed = list(REQUIRED)
    if openwrt:
        needed += ["CONFIG_TARGET_ramips=y", "CONFIG_TARGET_ramips_mt76x8=y",
                   "CONFIG_TARGET_ramips_mt76x8_DEVICE_" + PROFILE + "=y"]
    missing = [line for line in needed if line not in lines]
    if missing or "CONFIG_PACKAGE_openvpn-nossl=y" in lines:
        raise BuildError("defconfig dropped required VPN/target symbols or enabled nossl: " + ", ".join(missing))


def feed_pins(text):
    result = {}
    for line in text.splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        match = re.fullmatch(r"src-git(?:-full)? ([a-z0-9_-]+) https://\S+\^([a-f0-9]{40})", line)
        if not match or match[1] in result:
            raise BuildError("release feeds must all be uniquely commit-pinned")
        result[match[1]] = match[2]
    if not result:
        raise BuildError("release feed pins missing")
    return result


def checkout(repo, commit, directory):
    directory = Path(directory)
    if not re.fullmatch(r"[a-f0-9]{40}", commit):
        raise BuildError("source must be an exact Git commit")
    if not (directory / ".git").exists():
        if directory.exists() and list(directory.iterdir()):
            raise BuildError("refusing to replace a nonempty non-Git source directory")
        directory.mkdir(parents=True, exist_ok=True)
        run(["git", "init", "--quiet"], directory)
        run(["git", "remote", "add", "origin", "https://github.com/" + repo + ".git"], directory)
        run(["git", "-c", "protocol.file.allow=never", "fetch", "--depth", "1", "origin", commit], directory)
        run(["git", "checkout", "--detach", commit], directory)
    actual = run(["git", "rev-parse", "HEAD"], directory, True)
    dirty = run(["git", "status", "--porcelain", "--untracked-files=no"], directory, True)
    if actual != commit or dirty:
        raise BuildError("source commit differs or tracked files changed; no reset/clean attempted")


def export_files(files, out, receipt):
    out = Path(out)
    if out.is_symlink() or (out.exists() and any(out.iterdir())):
        raise BuildError("artifact destination must be empty; previous artifacts are never overwritten")
    out.mkdir(parents=True, exist_ok=True)
    sums = {}
    for source in files:
        if source.is_symlink() or not source.is_file() or not source.stat().st_size:
            raise BuildError("missing/empty/symlink artifact; compilation not accepted")
        dest = out / source.name
        if dest.name in sums:
            raise BuildError("duplicate artifact basename")
        shutil.copyfile(source, dest)
        sums[dest.name] = {"bytes": dest.stat().st_size, "sha256": digest(dest)}
    receipt.update(schema=1, compiled=True, boot_tested=False, flashed=False, artifacts=sums)
    (out / "build-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
    (out / "sha256sums").write_text("".join(v["sha256"] + "  " + k + "\n" for k, v in sorted(sums.items())))
    return receipt


def openwrt_build(work, out, jobs):
    pin = json.loads((ROOT / "sources.json").read_text())["openwrt"]
    src = Path(work) / "openwrt"
    checkout(pin["repo"], pin["commit"], src)
    feeds = feed_pins((src / "feeds.conf.default").read_text())
    if feeds != pin["feeds"]:
        raise BuildError("release feed lock mismatch")
    run(["./scripts/feeds", "update", "-a"], src)
    for name, commit in feeds.items():
        if run(["git", "rev-parse", "HEAD"], src / "feeds" / name, True) != commit:
            raise BuildError("feed checkout mismatch: " + name)
    run(["./scripts/feeds", "install", "-a"], src)
    (src / ".config").write_bytes((ROOT / "config/openwrt-mango-v2.config").read_bytes())
    run(["make", "defconfig"], src)
    check_config((src / ".config").read_text(), openwrt=True)
    run(["make", f"-j{jobs}", "download"], src)
    run(["make", f"-j{jobs}", "V=s"], src)
    target = src / "bin/targets/ramips/mt76x8"
    metadata = json.loads((target / "profiles.json").read_text())
    profile = metadata.get("profiles", {}).get(PROFILE)
    if not profile:
        raise BuildError("generated profiles.json does not identify GL-MT300N-V2")
    images = list(target.glob("*glinet_gl-mt300n-v2-squashfs-sysupgrade.bin"))
    if len(images) != 1 or images[0].stat().st_size > pin["image_limit_kib"] * 1024:
        raise BuildError("expected single sysupgrade image absent/oversize; never truncate to fit flash")
    entries = [i for i in profile.get("images", []) if i.get("name") == images[0].name]
    if len(entries) != 1 or entries[0].get("sha256") != digest(images[0]):
        raise BuildError("sysupgrade metadata/hash mismatch")
    selected = images + [target / "profiles.json", src / ".config"] + list(target.glob("*.manifest"))
    return export_files(selected, out, {"kind": "openwrt", "target": PROFILE,
                                        "source_commit": pin["commit"], "feeds": feeds,
                                        "oem_glinet_firmware": False, "image_limit_kib": pin["image_limit_kib"]})


def inspect_sdk(sdk, review):
    sdk = Path(sdk).resolve()
    if not review or not Path(review).is_file():
        raise BuildError("complete SDK + filled sdk-review.json required; the old board overlay is not an SDK")
    r = json.loads(Path(review).read_text())
    if r.get("schema") != 1 or r.get("target") != "mangopi-mq-pro-d1" or r.get("lunch") != LUNCH:
        raise BuildError("SDK review is not for the D1 MQ Pro board")
    for gate in ("source_rights_reviewed", "host_dependencies_reviewed", "wireguard_backport_reviewed", "vpn_security_reviewed"):
        if r.get(gate) is not True:
            raise BuildError("full SDK approval missing: " + gate)
    commit = r.get("sdk_git_commit", "")
    if not re.fullmatch(r"[a-f0-9]{40}", commit) or run(["git", "rev-parse", "HEAD"], sdk, True) != commit:
        raise BuildError("reviewed full SDK commit mismatch")
    if run(["git", "status", "--porcelain", "--untracked-files=no"], sdk, True):
        raise BuildError("reviewed SDK has tracked changes")
    for name in ("Makefile", "build/envsetup.sh", "lichee/linux-5.4/Makefile", "lichee/brandy-2.0/build.sh",
                 "target/allwinner/d1-h-mq_pro/vendorsetup.sh"):
        contained(sdk, name)
    inputs = r.get("inputs", {})
    if set(inputs) != {"kernel_config", "openvpn_recipe", "wireguard_recipe", "envsetup", "lunch_menu"}:
        raise BuildError("review must fingerprint all five required SDK inputs")
    texts = {}
    for name, item in inputs.items():
        path = contained(sdk, item["path"])
        if not re.fullmatch(r"[a-f0-9]{64}", item["sha256"]) or digest(path) != item["sha256"]:
            raise BuildError("reviewed SDK input hash mismatch: " + name)
        texts[name] = path.read_text()
    if inputs["envsetup"]["path"] != "build/envsetup.sh" or inputs["lunch_menu"]["path"] != "target/allwinner/d1-h-mq_pro/vendorsetup.sh":
        raise BuildError("reviewed environment/lunch files are not the actual build entrypoints")
    if not re.search(r"^\s*add_lunch_combo\s+" + re.escape(LUNCH) + r"\s*$", texts["lunch_menu"], re.M):
        raise BuildError("MQ Pro selector absent")
    for symbol in ("CONFIG_RISCV=y", "CONFIG_64BIT=y"):
        if symbol not in texts["kernel_config"].splitlines():
            raise BuildError("kernel is not the reviewed RISC-V64 configuration")
    for symbol in ("CONFIG_TUN", "CONFIG_WIREGUARD"):
        if not re.search(r"^" + symbol + r"=[ym]$", texts["kernel_config"], re.M):
            raise BuildError("kernel missing reviewed VPN support: " + symbol)
    match = re.search(r"^PKG_VERSION\s*:?=\s*(\d+)\.(\d+)(?:\.\d+)?\s*$", texts["openvpn_recipe"], re.M)
    if not match or tuple(map(int, match.groups())) < (2, 6):
        raise BuildError("OpenVPN2.6+ recipe required; legacy2.3.10/nossl is refused")
    for name in ("openvpn_recipe", "wireguard_recipe"):
        if not re.search(r"^PKG_HASH\s*:?=\s*[a-fA-F0-9]{64}\s*$", texts[name], re.M) or "http://" in texts[name]:
            raise BuildError("reviewed VPN recipes need HTTPS sources and SHA256, not legacy HTTP/MD5")
    for path in (sdk / "target/allwinner/d1-h-mq_pro").rglob("*"):
        if "telnet" in path.name.lower() or path.suffix.lower() in (".key", ".pem"):
            raise BuildError("MQ Pro overlay still contains legacy telnet/sample key files")
    if not r.get("artifacts"):
        raise BuildError("review must identify exact board-specific pack output paths")
    for name in r["artifacts"]:
        contained(sdk, name, regular=False)
    return r


def merge_tina_config(sdk):
    path = Path(sdk) / ".config"
    current = path.read_text()
    requested = (ROOT / "config/tina-vpn.config").read_text().splitlines()
    settings = [s for s in requested if s.startswith("CONFIG_")]
    names = {s.split("=", 1)[0] for s in settings}
    keep = [s for s in current.splitlines() if not any(s.startswith(k + "=") or s == "# " + k + " is not set" for k in names)]
    path.write_text("\n".join(keep + settings) + "\n")


def tina_build(sdk, review, out, jobs):
    r = inspect_sdk(sdk, review)
    # One shell preserves the selected vendor environment. No eval/user-supplied
    # shell snippets. Explicit --build --approve-source-execution is mandatory.
    script = '''set -eo pipefail
source build/envsetup.sh
lunch "$1"
python3 "$2" _tina-config --work "$PWD"
make defconfig
python3 "$2" _tina-check --work "$PWD"
make -j"$3"
pack
'''
    run(["bash", "-c", script, "mango-tina-build", LUNCH, str(Path(__file__).resolve()), str(jobs)], sdk)
    return export_files([contained(sdk, p) for p in r["artifacts"]], out,
                        {"kind": "tina", "target": "mangopi-mq-pro-d1", "lunch": LUNCH,
                         "sdk_git_commit": r["sdk_git_commit"], "sdk_review_sha256": digest(review),
                         "review_is_operator_attestation_not_independent_certification": True})


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("kind", choices=("openwrt", "tina", "_tina-config", "_tina-check"))
    p.add_argument("--work", type=Path, default=Path("/work"))
    p.add_argument("--out", type=Path, default=Path("/out"))
    p.add_argument("--sdk", type=Path)
    p.add_argument("--review", type=Path)
    p.add_argument("--jobs", type=int, default=2)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--preflight-only", action="store_true")
    mode.add_argument("--build", action="store_true")
    p.add_argument("--approve-source-execution", action="store_true")
    args = p.parse_args()
    if args.kind.startswith("_"):
        if args.kind == "_tina-config":
            merge_tina_config(args.work)
        else:
            check_config((args.work / ".config").read_text())
        return
    if not 1 <= args.jobs <= 16:
        raise BuildError("jobs must be1..16; budget real RAM for parallel compilation")
    result = preflight(args.kind, args.work)
    if args.kind == "tina":
        if not args.sdk:
            result["blockers"].append("complete, reviewed D1 MQ Pro SDK not supplied")
        else:
            try:
                inspect_sdk(args.sdk, args.review)
            except (BuildError, KeyError, OSError, ValueError) as error:
                result["blockers"].append(str(error))
    print(json.dumps(result, indent=2), flush=True)
    if result["blockers"]:
        return 2
    if not args.build:
        return 0
    if os.geteuid() == 0 or not args.approve_source_execution:
        raise BuildError("builds require a non-root account and explicit --approve-source-execution")
    args.work.mkdir(parents=True, exist_ok=True)
    if args.kind == "openwrt":
        receipt = openwrt_build(args.work, args.out, args.jobs)
    else:
        receipt = tina_build(args.sdk, args.review, args.out, args.jobs)
    print(json.dumps(receipt, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (BuildError, OSError, KeyError, ValueError) as error:
        print("build refused/incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
