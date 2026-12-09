#!/usr/bin/env python3
"""Private, two-ended VPN functional lab. Never a router gateway or VM image.

The only interface changes are explicit `run`/`outage-check` operations inside
Compose endpoint containers. Keys are generated at run time in role-specific
volumes; CA private material is temporary. No provider secrets are accepted.
"""
import argparse
import base64
import hashlib
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
import os
from pathlib import Path
import re
import secrets
import signal
import stat
import subprocess
import sys
import tempfile
import threading
import time
from urllib.parse import parse_qs, urlsplit

HERE = Path(__file__).resolve().parent
ROLES = ("wg-server", "wg-client", "ovpn-server", "ovpn-client")
PRIVATE = [ipaddress.ip_network(n) for n in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")]


class LabError(RuntimeError):
    pass


def topology(path=None):
    value = json.loads(Path(path or HERE / "topology.json").read_text())
    if value.get("schema") != 1 or set(value.get("roles", {})) != set(ROLES):
        raise LabError("unknown topology/roles")
    nets = [ipaddress.ip_network(value[k], strict=True) for k in
            ("transport_subnet", "wireguard_subnet", "openvpn_subnet")]
    if any(n.version != 4 or not any(n.subnet_of(p) for p in PRIVATE) for n in nets):
        raise LabError("lab networks must be private IPv4, never default/public routes")
    if any(a.overlaps(b) for i, a in enumerate(nets) for b in nets[i + 1:]):
        raise LabError("lab networks overlap")
    addresses = []
    for name in ROLES:
        role = value["roles"][name]
        protocol = "wireguard" if name.startswith("wg-") else "openvpn"
        if role["protocol"] != protocol or role["interface"] != ("wg0" if protocol == "wireguard" else "tun0"):
            raise LabError("invalid protocol/interface")
        addr = ipaddress.ip_address(role["transport_ip"])
        if addr not in nets[0] or addr in (nets[0].network_address, nets[0].broadcast_address):
            raise LabError("endpoint outside transport network")
        addresses.append(addr)
        if role["vpn_ip"] is not None:
            net = nets[1 if protocol == "wireguard" else 2]
            vpn = ipaddress.ip_address(role["vpn_ip"])
            if vpn not in net or vpn in (net.network_address, net.broadcast_address):
                raise LabError("endpoint outside tunnel network")
        elif name != "ovpn-client":
            raise LabError("missing fixed VPN address")
    if len(set(addresses)) != len(addresses) or value.get("probe_port") != 8080:
        raise LabError("duplicate endpoint or unexpected probe port")
    if value.get("internet_gateway") is not False or value.get("ipv6_tunnel_tested") is not False:
        raise LabError("lab must not claim an Internet gateway/IPv6 test")
    return value


def command(argv, *, data=None, timeout=30):
    """Capture rather than log arguments/output that might contain key material."""
    try:
        proc = subprocess.run(argv, input=data, capture_output=True, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise LabError("required tool unavailable or timed out: " + Path(argv[0]).name) from error
    if proc.returncode:
        raise LabError(f"{Path(argv[0]).name} failed (exit {proc.returncode}); output withheld")
    return proc.stdout


def secure_dir(path):
    path = Path(path)
    if path.is_symlink():
        raise LabError("refusing symlink key directory")
    path.mkdir(parents=True, exist_ok=True, mode=0o700)
    if not path.is_dir() or path.stat().st_uid != os.geteuid():
        raise LabError("key directory must be owned by the invoking user")
    if stat.S_IMODE(path.stat().st_mode) != 0o700:
        try:
            path.chmod(0o700)
        except OSError as error:
            raise LabError("cannot set key-directory mode0700: " + (error.strerror or str(error))) from error
    return path


def secure_write(path, text):
    path = Path(path)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "wb") as stream:
        stream.write(text.encode() if isinstance(text, str) else text)


def read_secret(path, limit=65536):
    path = Path(path)
    info = path.lstat()
    if (not stat.S_ISREG(info.st_mode) or stat.S_IMODE(info.st_mode) != 0o600
            or info.st_uid != os.geteuid() or info.st_size > limit):
        raise LabError("unexpected key file identity/permissions/size")
    with path.open("rb") as stream:
        return stream.read(limit + 1)


def wg_key(value):
    try:
        text = value.decode().strip() if isinstance(value, bytes) else value.strip()
        raw = base64.b64decode(text, validate=True)
        if len(raw) != 32 or base64.b64encode(raw).decode() != text:
            raise ValueError()
    except (ValueError, UnicodeError) as error:
        raise LabError("invalid generated WireGuard key") from error
    return text


def wireguard_configs(t, wg_binary="wg"):
    private = {r: wg_key(command([wg_binary, "genkey"])) for r in ROLES[:2]}
    public = {r: wg_key(command([wg_binary, "pubkey"], data=(private[r] + "\n").encode())) for r in private}
    psk = wg_key(command([wg_binary, "genpsk"]))
    server, client = t["roles"]["wg-server"], t["roles"]["wg-client"]
    prefix = ipaddress.ip_network(t["wireguard_subnet"]).prefixlen
    result = {}
    for name, peer in (("wg-server", "wg-client"), ("wg-client", "wg-server")):
        role, other = t["roles"][name], t["roles"][peer]
        text = (f"[Interface]\nPrivateKey = {private[name]}\nAddress = {role['vpn_ip']}/{prefix}\n")
        if name == "wg-server":
            text += f"ListenPort = {server['port']}\n"
        text += (f"\n[Peer]\nPublicKey = {public[peer]}\nPresharedKey = {psk}\n"
                 f"AllowedIPs = {other['vpn_ip']}/32\n")
        if name == "wg-client":
            text += f"Endpoint = {server['transport_ip']}:{server['port']}\nPersistentKeepalive = 15\n"
        result[name] = text
    return result


def openvpn_configs(t):
    server = t["roles"]["ovpn-server"]
    network = ipaddress.ip_network(t["openvpn_subnet"])
    common = ("dev tun0\nproto udp4\npersist-key\npersist-tun\n"
              "ca /keys/ca.crt\ncert /keys/cert.crt\nkey /keys/key.pem\n"
              "tls-crypt /keys/tls-crypt.key\ntls-version-min 1.2\n"
              "data-ciphers AES-256-GCM:CHACHA20-POLY1305\n"
              "allow-compression no\ndisable-dco\nverb 3\n"
              "log-append /run/openvpn.log\nstatus /run/openvpn.status 5\n")
    return {
        "ovpn-server": (common + f"port {server['port']}\ntopology subnet\n"
                        f"server {network.network_address} {network.netmask}\n"
                        "dh none\nkeepalive 5 30\nverify-client-cert require\n"
                        "remote-cert-tls client\nverify-x509-name mango-lab-client name\n"
                        "explicit-exit-notify 1\n"),
        "ovpn-client": (common + f"client\nremote {server['transport_ip']} {server['port']}\n"
                        "nobind\nresolv-retry 0\nauth-nocache\n"
                        "remote-cert-tls server\nverify-x509-name mango-lab-server name\n"
                        "route-nopull\npull-filter ignore \"redirect-gateway\"\n"
                        "pull-filter ignore \"dhcp-option\"\n")}


def make_pki(role_dirs):
    """ECDSA mutual TLS; no CA private key or CSR is exported to an endpoint."""
    previous = os.umask(0o077)
    try:
        with tempfile.TemporaryDirectory(prefix="mango-lab-ca-") as temp:
            ca = Path(temp)
            command(["openssl", "genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:P-256", "-out", str(ca / "ca.key")])
            command(["openssl", "req", "-new", "-x509", "-sha256", "-days", "7", "-key", str(ca / "ca.key"),
                     "-out", str(ca / "ca.crt"), "-subj", "/CN=Mango-disposable-lab-CA",
                     "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
                     "-addext", "keyUsage=critical,keyCertSign,cRLSign"])
            for role, suffix, eku in (("ovpn-server", "server", "serverAuth"), ("ovpn-client", "client", "clientAuth")):
                dest = role_dirs[role]
                command(["openssl", "genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:P-256", "-out", str(dest / "key.pem")])
                (dest / "key.pem").chmod(0o600)
                command(["openssl", "req", "-new", "-sha256", "-key", str(dest / "key.pem"),
                         "-out", str(ca / "request.csr"), "-subj", "/CN=mango-lab-" + suffix])
                (ca / "extensions").write_text("basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=" + eku + "\n")
                command(["openssl", "x509", "-req", "-sha256", "-days", "7", "-in", str(ca / "request.csr"),
                         "-CA", str(ca / "ca.crt"), "-CAkey", str(ca / "ca.key"),
                         "-set_serial", str(secrets.randbits(128) | 1), "-extfile", str(ca / "extensions"),
                         "-out", str(dest / "cert.crt")])
                (dest / "cert.crt").chmod(0o600)
                secure_write(dest / "ca.crt", (ca / "ca.crt").read_bytes())
                command(["openssl", "verify", "-purpose", "sslserver" if suffix == "server" else "sslclient",
                         "-CAfile", str(dest / "ca.crt"), str(dest / "cert.crt")])
    finally:
        os.umask(previous)


def initialize(out, t=None, wg_binary="wg"):
    t = t or topology()
    out = secure_dir(out)
    dirs = {r: secure_dir(out / r) for r in ROLES}
    populated = [bool(list(d.iterdir())) for d in dirs.values()]
    if any(populated):
        if not all(populated):
            raise LabError("partial key state; stop the lab and explicitly reset all four role volumes")
        generations = []
        for role, dest in dirs.items():
            ready = json.loads(read_secret(dest / "ready.json"))
            if ready.get("schema") != 1 or ready.get("role") != role:
                raise LabError("invalid role readiness marker")
            expected = set(ready["file_sha256"]) | {"ready.json"}
            if {p.name for p in dest.iterdir()} != expected:
                raise LabError("unexpected material in role volume")
            for filename, digest in ready["file_sha256"].items():
                if Path(filename).name != filename or hashlib.sha256(read_secret(dest / filename)).hexdigest() != digest:
                    raise LabError("key/config material changed; refusing silent regeneration")
            generations.append(ready["generation"])
        if len(set(generations)) != 1:
            raise LabError("mixed key generations; explicitly reset all four volumes")
        for role in ROLES[2:]:
            command(["openssl", "verify", "-purpose", "sslserver" if role.endswith("server") else "sslclient",
                     "-CAfile", str(dirs[role] / "ca.crt"), str(dirs[role] / "cert.crt")])
        return {"state": "keys-ready", "reused": True, "private_material_logged": False}
    for role, config in wireguard_configs(t, wg_binary).items():
        secure_write(dirs[role] / "wg0.conf", config)
    make_pki(dirs)
    # OpenVPN Static key V1: 256 random bytes, encoded as sixteen 32-hex lines.
    key = secrets.token_bytes(256).hex()
    tls_key = "-----BEGIN OpenVPN Static key V1-----\n" + "\n".join(key[n:n + 32] for n in range(0, len(key), 32)) + "\n-----END OpenVPN Static key V1-----\n"
    for role, config in openvpn_configs(t).items():
        secure_write(dirs[role] / ("server.conf" if role.endswith("server") else "client.conf"), config)
        secure_write(dirs[role] / "tls-crypt.key", tls_key)
    generation = secrets.token_hex(16)
    for role, dest in dirs.items():
        digests = {p.name: hashlib.sha256(read_secret(p)).hexdigest() for p in sorted(dest.iterdir())}
        secure_write(dest / "ready.json", json.dumps({"schema": 1, "role": role, "generation": generation, "file_sha256": digests}) + "\n")
    return {"state": "keys-ready", "reused": False, "private_material_logged": False}


def container_only(admin=False):
    if os.environ.get("MANGO_VPN_CONTAINER") != "1" or not (Path("/.dockerenv").exists() or Path("/run/.containerenv").exists()):
        raise LabError("interface operations/probes are restricted to the explicit Compose containers")
    if admin:
        fields = dict(line.split(":", 1) for line in Path("/proc/self/status").read_text().splitlines() if ":" in line)
        if not int(fields.get("CapEff", "0").strip(), 16) & (1 << 12):
            raise LabError("endpoint lacks CAP_NET_ADMIN; no privileged/host-network fallback")
        if not Path("/dev/net/tun").exists():
            raise LabError("/dev/net/tun is missing; no host-device creation attempted")


def interface_ip(role, t):
    try:
        records = json.loads(command(["ip", "-j", "-4", "address", "show", "dev", t["roles"][role]["interface"]]))
    except LabError:
        return None
    ips = [a["local"] for r in records for a in r.get("addr_info", []) if a.get("family") == "inet"]
    fixed = t["roles"][role]["vpn_ip"]
    if fixed:
        return fixed if fixed in ips else None
    net = ipaddress.ip_network(t["openvpn_subnet"])
    return next((ip for ip in ips if ipaddress.ip_address(ip) in net and ip != t["roles"]["ovpn-server"]["vpn_ip"]), None)


class ProbeHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urlsplit(self.path)
        query = parse_qs(parsed.query)
        if parsed.path != "/probe" or set(query) != {"nonce"} or len(query["nonce"]) != 1 or not re.fullmatch(r"[0-9a-f]{64}", query["nonce"][0]):
            self.send_error(400)
            return
        payload = json.dumps({"schema": 1, "protocol": self.server.protocol,
                              "nonce": query["nonce"][0], "observed_source": self.client_address[0],
                              "server_vpn_ip": self.server.server_address[0]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args):
        pass


def payload_probe(host, port, source, protocol, timeout=2):
    nonce = secrets.token_hex(32)
    connection = http.client.HTTPConnection(host, port, timeout=timeout, source_address=(source, 0))
    try:
        connection.request("GET", "/probe?nonce=" + nonce)
        response = connection.getresponse()
        body = response.read(4097)
        if response.status != 200 or len(body) > 4096:
            raise LabError("invalid tunnel payload response")
        value = json.loads(body)
        expected = {"schema": 1, "protocol": protocol, "nonce": nonce,
                    "observed_source": source, "server_vpn_ip": host}
        if value != expected:
            raise LabError("payload identity/source/nonce mismatch")
        return value
    except (OSError, ValueError, http.client.HTTPException) as error:
        raise LabError("tunnel payload did not verify") from error
    finally:
        connection.close()


def verify(role, t=None):
    t = t or topology()
    source = interface_ip(role, t)
    if not source:
        raise LabError("expected tunnel IPv4 address is absent")
    protocol = t["roles"][role]["protocol"]
    server_role = "wg-server" if protocol == "wireguard" else "ovpn-server"
    target = t["roles"][server_role]["vpn_ip"]
    payload_probe(target, t["probe_port"], source, protocol)
    result = {"role": role, "tunnel_payload_verified": True, "source_bound_to_vpn_ip": True,
              "internet_gateway_tested": False, "ipv6_tested": False}
    if role == "wg-client":
        handshakes = command(["wg", "show", "wg0", "latest-handshakes"]).decode().splitlines()
        traffic = command(["wg", "show", "wg0", "transfer"]).decode().splitlines()
        if not handshakes or not traffic or any(len(s.split()) != 2 or int(s.split()[1]) <= 0 for s in handshakes):
            raise LabError("no nonzero WireGuard handshake")
        if any(len(s.split()) != 3 or min(map(int, s.split()[1:])) <= 0 for s in traffic):
            raise LabError("no bidirectional WireGuard byte counters")
        result.update(nonzero_wireguard_handshake=True, bidirectional_wireguard_counters=True)
    return result


def run_role(role, t=None):
    container_only(admin=True)
    t = t or topology()
    stop = threading.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())
    process, server, wg_up = None, None, False
    try:
        if role.startswith("wg-"):
            command(["wg-quick", "up", "/keys/wg0.conf"], timeout=40)
            wg_up = True
        else:
            version = command(["openvpn", "--version"]).decode().splitlines()[0]
            match = re.search(r"OpenVPN (\d+)\.(\d+)", version)
            if not match or tuple(map(int, match.groups())) < (2, 6):
                raise LabError("OpenVPN2.6+ required; legacy/nossl configurations are refused")
            config = "/keys/server.conf" if role.endswith("server") else "/keys/client.conf"
            process = subprocess.Popen(["openvpn", "--config", config], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        deadline = time.monotonic() + 60
        while not interface_ip(role, t):
            if process is not None and process.poll() is not None:
                raise LabError("OpenVPN exited; inspect the endpoint's ephemeral /run/openvpn.log locally")
            if stop.wait(0.25) or time.monotonic() >= deadline:
                raise LabError("tunnel interface startup incomplete")
        if role.endswith("server"):
            server = ThreadingHTTPServer((t["roles"][role]["vpn_ip"], t["probe_port"]), ProbeHandler)
            server.protocol = t["roles"][role]["protocol"]
            threading.Thread(target=server.serve_forever, daemon=True).start()
        print(json.dumps({"role": role, "state": "interface-ready-not-yet-peer-verification"}), flush=True)
        while not stop.wait(0.5):
            if process is not None and process.poll() is not None:
                raise LabError("OpenVPN process exited; no successful tunnel result inferred")
    finally:
        if server:
            server.shutdown()
            server.server_close()
        if process is not None and process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=8)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
        if wg_up:
            subprocess.run(["wg-quick", "down", "/keys/wg0.conf"], capture_output=True, check=False, timeout=20)


def outage_check(role, t=None):
    container_only(admin=True)
    if role not in ("wg-client", "ovpn-client"):
        raise LabError("outage control is only for a private lab client")
    t = t or topology()
    verify(role, t)
    iface = t["roles"][role]["interface"]
    command(["ip", "link", "set", "dev", iface, "down"])
    failed = False
    try:
        try:
            verify(role, t)
        except LabError:
            failed = True
        if not failed:
            raise LabError("negative control failed: traffic verified with tunnel down")
    finally:
        command(["ip", "link", "set", "dev", iface, "up"])
    deadline = time.monotonic() + 45
    while True:
        try:
            verify(role, t)
            break
        except LabError:
            if time.monotonic() >= deadline:
                raise LabError("tunnel did not recover after the negative control")
            time.sleep(0.5)
    return {"role": role, "downed_interface_payload_rejected": True, "restored_tunnel_verified": True,
            "not_a_production_kill_switch_test": True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="action", required=True)
    init = subs.add_parser("init"); init.add_argument("--out", type=Path, default=Path("/out"))
    for name in ("run", "verify", "outage-check"):
        subs.add_parser(name).add_argument("role", choices=ROLES)
    subs.add_parser("versions")
    args = parser.parse_args()
    if args.action == "init":
        result = initialize(args.out)
    elif args.action == "run":
        run_role(args.role)
        return
    elif args.action == "versions":
        result = {tool: command([tool, "version" if tool == "openssl" else "--version"]).decode().splitlines()[0] for tool in ("wg", "openvpn", "openssl")}
    else:
        container_only()
        result = verify(args.role) if args.action == "verify" else outage_check(args.role)
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except (LabError, ValueError, KeyError, OSError) as error:
        print("lab refused/incomplete: " + str(error), file=sys.stderr)
        sys.exit(2)
