#!/usr/bin/env python3
"""Manage only the isolated lab. Never activates the host-network profile."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
PREFIX = ["docker", "compose", "-f", str(HERE / "compose.json")]


def run(args, capture=False, show=False):
    p = subprocess.run(PREFIX + args, cwd=HERE, capture_output=True, text=True, check=False)
    if p.returncode:
        # Compose command diagnostics never contain lab secrets (lab.py withholds
        # them by design); show a bounded tail so CI failures are actionable.
        tail = ((p.stderr or "") + (p.stdout or ""))[-1200:].strip()
        detail = (": " + tail) if show and tail else ""
        raise RuntimeError("Docker Compose command failed (" + " ".join(args[:1]) + ")" + detail)
    return p.stdout if capture else ""


def doctor():
    result = {"docker_client": bool(shutil.which("docker")), "tun_device": Path("/dev/net/tun").exists(),
              "free_bytes": shutil.disk_usage(HERE).free, "network_changed": False,
              "firmware_compiled": False, "vm_boot_tested": False, "production_accepted": False}
    if result["docker_client"]:
        for name, args in (("compose_available", ["docker", "compose", "version"]),
                           ("docker_daemon_accessible", ["docker", "info"])):
            result[name] = subprocess.run(args, capture_output=True, check=False, timeout=20).returncode == 0
    return result


def test_lab():
    # Wait for the actual Docker health states, not a receipt left by an old run.
    deadline = time.monotonic() + 150
    endpoints = {"wg-server", "wg-client", "ovpn-server", "ovpn-client"}
    while True:
        raw = run(["ps", "--all", "--format", "json"], capture=True).strip()
        try:
            rows = json.loads(raw) if raw.startswith("[") else [json.loads(s) for s in raw.splitlines() if s]
        except ValueError as error:
            raise RuntimeError("could not read actual container health states") from error
        states = {r.get("Service"): r for r in rows}
        if endpoints <= states.keys() and all(states[s].get("Health") == "healthy" for s in endpoints):
            break
        if any(states.get(s, {}).get("State") in ("exited", "dead") for s in endpoints) or time.monotonic() > deadline:
            summary = {s: {k: states.get(s, {}).get(k) for k in ("State", "Health", "Status")} for s in sorted(states)}
            raise RuntimeError("four current healthy endpoints were not observed; no tunnel result accepted; states=" + json.dumps(summary))
        time.sleep(1)
    results = []
    for role in ("wg-client", "ovpn-client"):
        for action in ("verify", "outage-check"):
            text = run(["exec", "-T", role, "python3", "/opt/mango/lab.py", action, role], capture=True)
            results.append(json.loads(text))
    return {"schema": 1, "results": results, "private_tunnel_runtime_tested": True,
            "router_or_tina_firmware_tested": False, "vm_boot_tested": False,
            "internet_kill_switch_tested": False, "production_accepted": False}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("action", choices=("doctor", "config", "build", "up", "test", "down", "reset-keys"))
    p.add_argument("--yes-delete-lab-keys", action="store_true")
    args = p.parse_args()
    if args.action == "doctor":
        print(json.dumps(doctor(), indent=2))
        return
    if not shutil.which("docker"):
        raise RuntimeError("Docker is absent; install on the dedicated test VM, not an unapproved host")
    if args.action == "config":
        run(["config", "--quiet"], show=True)
    elif args.action == "build":
        run(["build", "--pull"], show=True)
    elif args.action == "up":
        run(["up", "-d"], show=True)
    elif args.action == "test":
        print(json.dumps(test_lab(), indent=2))
    elif args.action == "down":
        run(["down", "--remove-orphans"])
    else:
        if not args.yes_delete_lab_keys:
            raise RuntimeError("reset requires --yes-delete-lab-keys; this irreversibly removes this project's key volumes")
        run(["down", "--volumes", "--remove-orphans"])


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError, subprocess.TimeoutExpired, ValueError) as error:
        print("lab incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
