#!/usr/bin/env python3
"""Opt-in private, SPLIT-TUNNEL VPN on a dedicated Linux VM's host network.

Not enabled by the isolated Compose file. No arbitrary provider .conf/.ovpn,
script hooks, DNS edits, default routes, Internet privacy or kill-switch claim.
A local acknowledgement is an accident-prevention gate, NOT a security audit.
"""
import argparse
import base64
import ipaddress
import json
import os
from pathlib import Path
import re
import signal
import stat
import subprocess
import sys
import threading
import time

PRIVATE = tuple(ipaddress.ip_network(n) for n in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))
ACK = "dedicated-vm-split-tunnel"
INTERFACE = "mango0"


class PolicyError(RuntimeError):
    pass


def private_network(value, *, address=False):
    try:
        obj = ipaddress.ip_interface(value) if address else ipaddress.ip_network(value, strict=True)
        net = obj.network if address else obj
    except (TypeError, ValueError) as error:
        raise PolicyError("invalid IPv4 route/address") from error
    if net.version != 4 or not any(net.subnet_of(p) for p in PRIVATE):
        raise PolicyError("only RFC1918 split-tunnel routes/addresses; default/public/IPv6 routes are refused")
    return obj


def host(value):
    if not isinstance(value, str) or not 1 <= len(value) <= 253 or not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?", value):
        raise PolicyError("remote must be a plain hostname or IPv4 address, without URL/credentials/commands")
    try:
        addr = ipaddress.ip_address(value)
    except ValueError:
        if value.lower() == "localhost" or any(not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?", label) for label in value.split(".")):
            raise PolicyError("invalid remote hostname")
    else:
        if addr.version != 4 or addr.is_loopback or addr.is_link_local or addr.is_multicast or addr.is_unspecified:
            raise PolicyError("loopback/link-local/metadata/multicast remote refused")
    return value


def port(value):
    if type(value) is not int or not 1 <= value <= 65535:
        raise PolicyError("remote port must be1..65535")
    return value


def spec_policy(value, protocol):
    fields = {"schema", "protocol"}
    fields |= ({"remote_host", "remote_port", "addresses", "allowed_ips", "keepalive"} if protocol == "wireguard"
               else {"remote_host", "remote_port", "server_cert_name", "routes"})
    if not isinstance(value, dict) or set(value) != fields or value.get("schema") != 1 or value.get("protocol") != protocol:
        raise PolicyError("unexpected private spec schema/protocol/options; arbitrary VPN scripts are never accepted")
    host(value["remote_host"]); port(value["remote_port"])
    route_field = "allowed_ips" if protocol == "wireguard" else "routes"
    routes = value[route_field]
    if not isinstance(routes, list) or not 1 <= len(routes) <= 16 or any(not isinstance(r, str) for r in routes):
        raise PolicyError("one to sixteen explicit private split routes required")
    nets = [private_network(r) for r in routes]
    if any(a.overlaps(b) for i, a in enumerate(nets) for b in nets[i + 1:]):
        raise PolicyError("duplicate/overlapping private routes")
    if protocol == "wireguard":
        addresses = value["addresses"]
        if not isinstance(addresses, list) or not 1 <= len(addresses) <= 4 or any(not isinstance(a, str) for a in addresses):
            raise PolicyError("one to four private interface addresses required")
        parsed = [private_network(a, address=True) for a in addresses]
        if len({a.ip for a in parsed}) != len(parsed):
            raise PolicyError("duplicate interface address")
        if type(value["keepalive"]) is not int or not 0 <= value["keepalive"] <= 120:
            raise PolicyError("keepalive must be0..120")
    elif not isinstance(value["server_cert_name"], str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,127}", value["server_cert_name"]):
        raise PolicyError("an exact TLS server certificate name is mandatory")
    return value


def secure_file(root, name):
    root = Path(root)
    if root.is_symlink() or not root.is_dir():
        raise PolicyError("private config directory missing or a symlink")
    info = root.stat()
    if info.st_uid != os.geteuid() or stat.S_IMODE(info.st_mode) != 0o700:
        raise PolicyError("private config directory must be owned by this account, mode0700")
    path = root / name
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.geteuid() or stat.S_IMODE(info.st_mode) != 0o600 or info.st_size > 65536:
        raise PolicyError("private input must be a regular owned mode0600 file <=64KiB")
    return path


def wg_key(path):
    try:
        text = path.read_text().strip()
        decoded = base64.b64decode(text, validate=True)
        if len(decoded) != 32 or base64.b64encode(decoded).decode() != text:
            raise ValueError()
        return text
    except (UnicodeError, ValueError) as error:
        raise PolicyError("invalid WireGuard key; key content withheld") from error


def render(value, root):
    """Return config in memory only. Never print it or store it in Git/artifacts."""
    root = Path(root)
    protocol = value["protocol"]
    spec_policy(value, protocol)
    if protocol == "wireguard":
        keys = {n: wg_key(secure_file(root, n + ".key")) for n in ("private", "peer-public", "preshared")}
        return ("[Interface]\nPrivateKey = " + keys["private"] + "\nAddress = " + ", ".join(value["addresses"]) +
                "\n\n[Peer]\nPublicKey = " + keys["peer-public"] + "\nPresharedKey = " + keys["preshared"] +
                "\nEndpoint = " + value["remote_host"] + ":" + str(value["remote_port"]) +
                "\nAllowedIPs = " + ", ".join(value["allowed_ips"]) +
                "\nPersistentKeepalive = " + str(value["keepalive"]) + "\n")
    for name in ("ca.crt", "client.crt", "client.key", "tls-crypt.key"):
        secure_file(root, name)
    # Mount is fixed and read-only. Paths cannot be injected by spec fields.
    routes = "".join(f"route {ipaddress.ip_network(r).network_address} {ipaddress.ip_network(r).netmask}\n" for r in value["routes"])
    return (f"client\ndev {INTERFACE}\nproto udp4\nremote {value['remote_host']} {value['remote_port']}\n"
            "nobind\nresolv-retry 5\nauth-nocache\nscript-security 1\nroute-nopull\n"
            'pull-filter ignore "redirect-gateway"\npull-filter ignore "route "\npull-filter ignore "dhcp-option"\n'
            "remote-cert-tls server\nverify-x509-name " + value["server_cert_name"] + " name\n"
            "tls-version-min 1.2\ndata-ciphers AES-256-GCM:CHACHA20-POLY1305\nallow-compression no\ndisable-dco\n"
            "ca /private-vpn/ca.crt\ncert /private-vpn/client.crt\nkey /private-vpn/client.key\n"
            "tls-crypt /private-vpn/tls-crypt.key\nverb 3\nlog-append /run/private-openvpn.log\n" + routes)


def command(argv, *, check=True):
    p = subprocess.run(argv, capture_output=True, check=False, timeout=35)
    if check and p.returncode:
        raise PolicyError(Path(argv[0]).name + " failed; private output withheld")
    return p


def reject_route_conflicts(desired, existing):
    for row in existing:
        dest = row.get("dst", "default")
        if dest == "default":
            continue
        try:
            current = ipaddress.ip_network(dest, strict=False)
        except ValueError as error:
            raise PolicyError("cannot verify existing host routes") from error
        if any(current.overlaps(private_network(r)) for r in desired):
            raise PolicyError("requested tunnel overlaps an existing host/management route; no changes made")


def run_private(protocol, root, acknowledge):
    if acknowledge != ACK or os.environ.get("MANGO_HOST_NETWORK_ACK") != ACK:
        raise PolicyError("explicit dedicated-VM/split-tunnel acknowledgement required")
    if os.geteuid() != 0 or not Path("/.dockerenv").exists() or os.environ.get("MANGO_PRIVATE_HOST_CONTAINER") != "1":
        raise PolicyError("activation is restricted to the explicit dedicated-VM host-network Compose service")
    if not Path("/dev/net/tun").exists():
        raise PolicyError("TUN is unavailable; never fall back to privileged mode")
    root = Path(root)
    value = spec_policy(json.loads(secure_file(root, "tunnel.json").read_text()), protocol)
    config = render(value, root)
    names = json.loads(command(["ip", "-j", "link", "show"]).stdout)
    if any(n.get("ifname") == INTERFACE for n in names):
        raise PolicyError("mango0 already exists; refusing to take ownership of an existing interface")
    desired = value["allowed_ips" if protocol == "wireguard" else "routes"]
    reject_route_conflicts(desired, json.loads(command(["ip", "-j", "-4", "route", "show", "table", "main"]).stdout))
    path = Path("/run/mango0.conf")
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "w") as stream:
        stream.write(config)
    del config
    stop = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stop.set())
    process, wg_up = None, False
    try:
        if protocol == "wireguard":
            command(["wg-quick", "up", str(path)])
            wg_up = True
        else:
            process = subprocess.Popen(["openvpn", "--config", str(path)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(json.dumps({"state": "started-not-peer-accepted", "host_network": True,
                          "split_tunnel_only": True, "production_accepted": False}), flush=True)
        while not stop.wait(0.5):
            if process is not None and process.poll() is not None:
                raise PolicyError("private OpenVPN exited; inspect ephemeral /run log locally, never upload it")
    finally:
        if process is not None and process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill(); process.wait()
        if wg_up:
            command(["wg-quick", "down", str(path)], check=False)
        path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("check", "run"))
    parser.add_argument("--protocol", choices=("wireguard", "openvpn"), required=True)
    parser.add_argument("--config-dir", type=Path, default=Path("/private-vpn"))
    parser.add_argument("--accept-host-network", default="")
    args = parser.parse_args()
    if args.action == "run":
        run_private(args.protocol, args.config_dir, args.accept_host_network)
    else:
        value = spec_policy(json.loads(secure_file(args.config_dir, "tunnel.json").read_text()), args.protocol)
        render(value, args.config_dir)
        print(json.dumps({"schema_valid": True, "secrets_logged": False, "network_changed": False,
                          "split_tunnel_only": True, "production_accepted": False}))


if __name__ == "__main__":
    try:
        main()
    except (PolicyError, OSError, ValueError, KeyError, TypeError, subprocess.TimeoutExpired):
        # No private field values, addresses, key content, command stdout or
        # provider errors reach CI logs. Diagnose in the dedicated VM locally.
        print("private VPN refused/incomplete; inspect local configuration and policy, not shared logs", file=sys.stderr)
        sys.exit(2)
