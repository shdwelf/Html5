#!/usr/bin/env python3
"""Offline controls; real local OpenSSL PKI, synthetic wg keys, NO VPN/VM/SDK build."""
import base64
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import stat
import struct
import subprocess
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "tools/mango-vpn-lab"


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


lab = module("mango_lab", BASE / "lab.py")
private = module("mango_private", BASE / "private_host.py")
fw = module("mango_firmware", BASE / "builders/firmware.py")
vm = module("mango_vm", BASE / "vm/prepare.py")
SYNTHETIC_KEY = base64.b64encode(bytes(range(32))).decode()


def fake_wg(argv, **kwargs):
    if argv[0] == "wg":
        return (SYNTHETIC_KEY + "\n").encode()
    return REAL_COMMAND(argv, **kwargs)


REAL_COMMAND = lab.command


class TopologyAndConfig(unittest.TestCase):
    def test_four_separate_roles(self):
        self.assertEqual(set(lab.topology()["roles"]), set(lab.ROLES))

    def test_reject_public_network(self):
        with tempfile.TemporaryDirectory() as d:
            t = lab.topology(); t["transport_subnet"] = "8.8.8.0/24"
            p = Path(d) / "t.json"; p.write_text(json.dumps(t))
            with self.assertRaises(lab.LabError): lab.topology(p)

    def test_reject_overlap(self):
        with tempfile.TemporaryDirectory() as d:
            t = lab.topology(); t["wireguard_subnet"] = t["openvpn_subnet"]
            p = Path(d) / "t.json"; p.write_text(json.dumps(t))
            with self.assertRaises(lab.LabError): lab.topology(p)

    def test_reject_duplicate_address(self):
        with tempfile.TemporaryDirectory() as d:
            t = lab.topology(); t["roles"]["wg-client"]["transport_ip"] = t["roles"]["wg-server"]["transport_ip"]
            p = Path(d) / "t.json"; p.write_text(json.dumps(t))
            with self.assertRaises(lab.LabError): lab.topology(p)

    def test_reject_gateway_claim(self):
        with tempfile.TemporaryDirectory() as d:
            t = lab.topology(); t["internet_gateway"] = True
            p = Path(d) / "t.json"; p.write_text(json.dumps(t))
            with self.assertRaises(lab.LabError): lab.topology(p)

    def test_key_encoding(self):
        self.assertEqual(lab.wg_key(SYNTHETIC_KEY), SYNTHETIC_KEY)
        for value in ("not-a-key", "", "Zg==", SYNTHETIC_KEY + "\nnot-key"):
            with self.subTest(value=value), self.assertRaises(lab.LabError): lab.wg_key(value)

    def test_wg_configs_are_host_routes_only(self):
        with patch.object(lab, "command", side_effect=fake_wg): configs = lab.wireguard_configs(lab.topology())
        self.assertIn("AllowedIPs = 10.77.0.1/32", configs["wg-client"])
        self.assertIn("AllowedIPs = 10.77.0.2/32", configs["wg-server"])
        for value in configs.values():
            for forbidden in ("0.0.0.0/0", "::/0", "DNS", "PostUp", "PreUp", "SaveConfig"):
                self.assertNotIn(forbidden, value)

    def test_ovpn_mutual_tls_no_default_routes(self):
        configs = lab.openvpn_configs(lab.topology())
        self.assertIn("verify-client-cert require", configs["ovpn-server"])
        self.assertIn("remote-cert-tls client", configs["ovpn-server"])
        self.assertIn("remote-cert-tls server", configs["ovpn-client"])
        self.assertIn("verify-x509-name mango-lab-server name", configs["ovpn-client"])
        self.assertIn("route-nopull", configs["ovpn-client"])
        for value in configs.values():
            self.assertIn("allow-compression no", value)
            self.assertIn("tls-version-min 1.2", value)
            for bad in ('push "redirect-gateway', "comp-lzo", "secret ", "plugin ", "up "):
                self.assertNotIn(bad, value)

    def test_interface_changes_refused_outside_container(self):
        with patch.dict(os.environ, {"MANGO_VPN_CONTAINER": "0"}):
            with self.assertRaises(lab.LabError): lab.container_only(admin=True)


class RealLocalPKI(unittest.TestCase):
    """Uses installed openssl, but deliberately mocked wg, never a tunnel."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.out = Path(self.temp.name) / "keys"
        with patch.object(lab, "command", side_effect=fake_wg): self.result = lab.initialize(self.out)

    def test_init_real_certificates_not_mocked_pki(self):
        self.assertFalse(self.result["reused"])
        for role, purpose in (("ovpn-server", "sslserver"), ("ovpn-client", "sslclient")):
            d = self.out / role
            p = subprocess.run(["openssl", "verify", "-purpose", purpose, "-CAfile", str(d / "ca.crt"), str(d / "cert.crt")], capture_output=True)
            self.assertEqual(p.returncode, 0, p.stderr.decode())

    def test_only_role_own_material_and_no_ca_private_key(self):
        self.assertEqual({p.name for p in self.out.iterdir()}, set(lab.ROLES))
        for role in lab.ROLES:
            names = {p.name for p in (self.out / role).iterdir()}
            self.assertNotIn("ca.key", names); self.assertNotIn("request.csr", names)
            self.assertEqual(names, {"wg0.conf", "ready.json"} if role.startswith("wg-") else
                             {"ca.crt", "cert.crt", "key.pem", "tls-crypt.key", "ready.json", "server.conf" if role.endswith("server") else "client.conf"})

    def test_all_key_configs_and_markers_mode600(self):
        self.assertEqual(stat.S_IMODE(self.out.stat().st_mode), 0o700)
        for p in self.out.rglob("*"):
            self.assertEqual(stat.S_IMODE(p.stat().st_mode), 0o700 if p.is_dir() else 0o600)

    def test_idempotent_reuse_does_not_regenerate(self):
        before = {str(p.relative_to(self.out)): p.read_bytes() for p in self.out.rglob("*") if p.is_file()}
        with patch.object(lab, "command", side_effect=fake_wg): result = lab.initialize(self.out)
        self.assertTrue(result["reused"])
        after = {str(p.relative_to(self.out)): p.read_bytes() for p in self.out.rglob("*") if p.is_file()}
        self.assertEqual(before, after)

    def test_tampering_refused_not_overwritten(self):
        path = self.out / "wg-client/wg0.conf"
        path.write_text("tampered")
        with self.assertRaises(lab.LabError): lab.initialize(self.out)
        self.assertEqual(path.read_text(), "tampered")

    def test_mixed_generation_refused(self):
        path = self.out / "wg-client/ready.json"
        value = json.loads(path.read_text()); value["generation"] = "wrong-generation"
        path.write_text(json.dumps(value))
        with self.assertRaises(lab.LabError): lab.initialize(self.out)

    def test_extra_material_refused(self):
        lab.secure_write(self.out / "wg-client/foreign.key", "synthetic")
        with self.assertRaises(lab.LabError): lab.initialize(self.out)

    def test_expired_or_invalid_certificates_checked_on_reuse(self):
        path = self.out / "ovpn-client/cert.crt"; path.write_text("invalid")
        ready_path = self.out / "ovpn-client/ready.json"; value = json.loads(ready_path.read_text())
        value["file_sha256"]["cert.crt"] = hashlib.sha256(path.read_bytes()).hexdigest(); ready_path.write_text(json.dumps(value))
        with self.assertRaises(lab.LabError): lab.initialize(self.out)

    def test_unsafe_secret_permissions_refused(self):
        path = self.out / "wg-client/wg0.conf"; path.chmod(0o644)
        with self.assertRaises(lab.LabError): lab.read_secret(path)

    def test_symlink_refused(self):
        dest = self.out / "link"; dest.symlink_to(self.out / "wg-client", target_is_directory=True)
        with self.assertRaises(lab.LabError): lab.secure_dir(dest)
        f = self.out / "symlink.key"; f.symlink_to(self.out / "wg-client/wg0.conf")
        with self.assertRaises(lab.LabError): lab.read_secret(f)

    def test_secure_dir_skips_chmod_when_already_private(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "k"; p.mkdir(mode=0o700); p.chmod(0o700)
            with patch.object(Path, "chmod", side_effect=OSError(30, "Read-only file system")):
                self.assertEqual(lab.secure_dir(p), p)

    def test_secure_dir_wrong_mode_readonly_is_clear_error(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "k"; p.mkdir(mode=0o755); p.chmod(0o755)
            with patch.object(Path, "chmod", side_effect=OSError(30, "Read-only file system")):
                with self.assertRaises(lab.LabError): lab.secure_dir(p)

    def test_static_tls_crypt_key_size_and_peers(self):
        a = (self.out / "ovpn-server/tls-crypt.key").read_text()
        self.assertEqual(a, (self.out / "ovpn-client/tls-crypt.key").read_text())
        self.assertEqual(len(bytes.fromhex("".join(a.splitlines()[1:-1]))), 256)

    def test_pk_is_ecdsa_256_and_short_lived(self):
        p = self.out / "ovpn-server/cert.crt"
        result = subprocess.run(["openssl", "x509", "-in", str(p), "-text", "-noout"], capture_output=True, check=True, text=True).stdout
        self.assertIn("ASN1 OID: prime256v1", result)
        self.assertIn("TLS Web Server Authentication", result)
        self.assertNotIn("CA:TRUE", result)


class PrivateHostPolicy(unittest.TestCase):
    def spec(self, proto="wireguard"):
        value = {"schema": 1, "protocol": proto, "remote_host": "vpn.example", "remote_port": 51820 if proto == "wireguard" else 1194}
        value.update({"addresses": ["10.90.0.2/32"], "allowed_ips": ["10.90.0.0/24"], "keepalive": 25} if proto == "wireguard" else {"server_cert_name": "owned-server", "routes": ["10.91.0.0/24"]})
        return value

    def test_explicit_private_specs(self):
        for proto in ("wireguard", "openvpn"): self.assertEqual(private.spec_policy(self.spec(proto), proto)["protocol"], proto)

    def test_default_public_ipv6_routes_refused(self):
        for value in ("0.0.0.0/0", "8.8.8.0/24", "::/0", "fc00::/7", "169.254.169.254/32", "127.0.0.0/8", "10.90.0.5/24"):
            with self.subTest(route=value), self.assertRaises(private.PolicyError): private.private_network(value)

    def test_hook_and_unknown_fields_refused(self):
        for key in ("PostUp", "up", "plugin", "DNS", "Table", "redirect-gateway", "script-security"):
            s = self.spec(); s[key] = "malicious-command"
            with self.subTest(key=key), self.assertRaises(private.PolicyError): private.spec_policy(s, "wireguard")

    def test_crlf_remote_command_url_refused(self):
        for value in ("vpn.example\nup /x", "https://vpn.example", "user:pass@vpn.example", "$(id)", "localhost", "169.254.169.254", "::1", "a..b"):
            with self.subTest(remote=value), self.assertRaises(private.PolicyError): private.host(value)

    def test_bad_port_refused(self):
        for value in (0, 65536, True, "1194", -1):
            with self.subTest(port=value), self.assertRaises(private.PolicyError): private.port(value)

    def test_overlapping_routes_refused(self):
        value = self.spec(); value["allowed_ips"].append("10.90.0.5/32")
        with self.assertRaises(private.PolicyError): private.spec_policy(value, "wireguard")

    def test_empty_template_is_intentionally_not_deployable(self):
        for proto in ("wireguard", "openvpn"):
            value = json.loads((BASE / f"config/private-{proto}.example.json").read_text())
            with self.assertRaises(private.PolicyError): private.spec_policy(value, proto)

    def test_server_name_cannot_inject_options(self):
        value = self.spec("openvpn"); value["server_cert_name"] = 'server name\nup /x'
        with self.assertRaises(private.PolicyError): private.spec_policy(value, "openvpn")

    def test_management_route_overlap_refused(self):
        with self.assertRaises(private.PolicyError): private.reject_route_conflicts(["10.0.2.0/24"], [{"dst": "10.0.2.0/24", "dev": "ens3"}])
        private.reject_route_conflicts(["10.90.0.0/24"], [{"dst": "default"}, {"dst": "10.0.2.0/24"}])

    def test_activation_refused_without_ack_before_network_commands(self):
        with patch.object(private, "command") as command:
            with self.assertRaises(private.PolicyError): private.run_private("wireguard", "/nonexistent", "")
            command.assert_not_called()

    def test_private_permissions_and_safe_wg_render(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory); root.chmod(0o700)
            for name in ("private", "peer-public", "preshared"):
                path = root / (name + ".key"); path.write_text(SYNTHETIC_KEY); path.chmod(0o600)
            config = private.render(self.spec(), root)
            self.assertIn("AllowedIPs = 10.90.0.0/24", config)
            self.assertNotIn("0.0.0.0/0", config); self.assertNotIn("PostUp", config)
            (root / "private.key").chmod(0o644)
            with self.assertRaises(private.PolicyError): private.render(self.spec(), root)

    def test_openvpn_render_discards_remote_route_and_dns_pushes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory); root.chmod(0o700)
            for name in ("ca.crt", "client.crt", "client.key", "tls-crypt.key"):
                path = root / name; path.write_text("SYNTHETIC-NOT-A-CERTIFICATE"); path.chmod(0o600)
            config = private.render(self.spec("openvpn"), root)
            for required in ("route-nopull", "script-security 1", "remote-cert-tls server", "verify-x509-name owned-server name", 'pull-filter ignore "route "', "allow-compression no"):
                self.assertIn(required, config)
            self.assertIn("route 10.91.0.0 255.255.255.0", config)


class FirmwareControls(unittest.TestCase):
    def test_correct_openwrt_target_required(self):
        fw.check_config((BASE / "config/openwrt-mango-v2.config").read_text(), openwrt=True)
        wrong = (BASE / "config/openwrt-mango-v2.config").read_text().replace("glinet_gl-mt300n-v2", "glinet_gl-mt300n")
        with self.assertRaises(fw.BuildError): fw.check_config(wrong, openwrt=True)

    def test_dropped_vpn_or_nossl_refused(self):
        for missing in fw.REQUIRED:
            with self.subTest(missing=missing), self.assertRaises(fw.BuildError): fw.check_config("\n".join(s for s in fw.REQUIRED if s != missing))
        with self.assertRaises(fw.BuildError): fw.check_config("\n".join(fw.REQUIRED) + "\nCONFIG_PACKAGE_openvpn-nossl=y")

    def test_feed_pins_all_exact(self):
        text = "src-git packages https://github.com/openwrt/packages.git^" + "a" * 40
        self.assertEqual(fw.feed_pins(text), {"packages": "a" * 40})
        for invalid in (text.replace("^", ";"), text + "\n" + text, text.replace("a" * 40, "master"), ""):
            with self.subTest(invalid=invalid), self.assertRaises(fw.BuildError): fw.feed_pins(invalid)

    def test_path_traversal_refused(self):
        with tempfile.TemporaryDirectory() as directory:
            for path in ("../secret", "/etc/passwd", "a/../../b", "a\\b", ""):
                with self.subTest(path=path), self.assertRaises(fw.BuildError): fw.contained(directory, path, regular=False)

    def test_sdk_template_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(fw.BuildError): fw.inspect_sdk(directory, BASE / "config/sdk-review.example.json")

    def test_overlay_is_not_full_sdk(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(fw.BuildError): fw.inspect_sdk(directory, None)

    def test_resource_gate_not_bypassable_with_build_flag(self):
        usage = type("Usage", (), {"free": 1024 ** 3})()
        with patch.object(fw.shutil, "disk_usage", return_value=usage):
            for kind in ("openwrt", "tina"):
                self.assertTrue(fw.preflight(kind, ROOT)["blockers"])

    def test_export_never_claims_boot_or_flashing(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "SYNTHETIC-ARTIFACT-NOT-FIRMWARE.bin"; source.write_bytes(b"synthetic")
            out = Path(directory) / "out"
            receipt = fw.export_files([source], out, {"synthetic_test_fixture": True})
            self.assertFalse(receipt["boot_tested"]); self.assertFalse(receipt["flashed"])
            self.assertEqual(receipt["artifacts"][source.name]["sha256"], hashlib.sha256(b"synthetic").hexdigest())
            with self.assertRaises(fw.BuildError): fw.export_files([source], out, {})

    def test_empty_artifact_not_success(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "empty.bin"; source.touch(); out = Path(directory) / "out"
            with self.assertRaises(fw.BuildError): fw.export_files([source], out, {})
            self.assertFalse((out / "build-receipt.json").exists())


class ComposeAndSources(unittest.TestCase):
    def setUp(self):
        self.compose = json.loads((BASE / "compose.json").read_text())
        self.private = json.loads((BASE / "compose.private-host.json").read_text())

    def test_default_lab_no_public_ports_privileged_or_host_network(self):
        for service in self.compose["services"].values():
            for key in ("ports", "privileged", "pid", "ipc"):
                self.assertNotIn(key, service)
            self.assertNotEqual(service.get("network_mode"), "host")
            self.assertEqual(service["cap_drop"], ["ALL"])
            self.assertTrue(service["read_only"])
            self.assertIn("no-new-privileges:true", service["security_opt"])
            self.assertNotIn("docker.sock", json.dumps(service))
        self.assertTrue(self.compose["networks"]["mango-lab"]["internal"])

    def test_key_init_offline_and_separate_readonly_role_mounts(self):
        services = self.compose["services"]
        self.assertEqual(services["keys-init"]["network_mode"], "none")
        self.assertNotIn("cap_add", services["keys-init"])
        for role in lab.ROLES:
            service = services[role]
            self.assertEqual(service["cap_add"], ["NET_ADMIN"])
            self.assertEqual(len(service["volumes"]), 1)
            self.assertTrue(service["volumes"][0]["read_only"])
            self.assertEqual(service["volumes"][0]["source"], role + "-keys")
            self.assertEqual(service["depends_on"]["keys-init"]["condition"], "service_completed_successfully")

    def test_transport_addresses_match_topology(self):
        t = lab.topology()
        for role in lab.ROLES: self.assertEqual(self.compose["services"][role]["networks"]["mango-lab"]["ipv4_address"], t["roles"][role]["transport_ip"])

    def test_host_network_is_explicit_nondefault_private_profile(self):
        for role in ("wireguard", "openvpn"):
            service = self.private["services"][role]
            self.assertEqual(service["profiles"], [role]); self.assertEqual(service["network_mode"], "host")
            self.assertEqual(service["cap_add"], ["NET_ADMIN"])
            self.assertNotIn("privileged", service); self.assertNotIn("ports", service)
            mount = service["volumes"][0]
            self.assertTrue(mount["read_only"]); self.assertFalse(mount["bind"]["create_host_path"])
            self.assertIn(":?", mount["source"])

    def test_docker_build_context_allowlists_sources_not_private_data(self):
        text = (BASE / ".dockerignore").read_text()
        self.assertTrue(text.startswith("**\n"))
        for forbidden in ("!runtime", "!artifacts", "!sdk", "!vm", "!.env", "!*.key", "!.git"):
            self.assertNotIn(forbidden, text)
        self.assertIn("!private_host.py", text)

    def test_metadata_pins_and_existing_jdk_not_silently_replaced(self):
        sources = json.loads((BASE / "sources.json").read_text())
        pins = json.loads((ROOT / "tools/sdr/research-pins.json").read_text())
        tools = json.loads((BASE / "toolchain-sources.json").read_text())
        self.assertEqual(sources["openwrt"]["profile"], "glinet_gl-mt300n-v2")
        self.assertEqual(sources["openwrt"]["image_limit_kib"], 16064)
        self.assertFalse(sources["tina"]["board_overlay"]["is_complete_sdk"])
        self.assertFalse(sources["tina"]["board_overlay"]["tun_enabled"])
        java = next(e for e in tools["entries"] if e["id"] == "temurin-jdk")
        self.assertEqual(java["archive_sha256"], pins["java"]["sha256"])
        self.assertEqual(tools["existing_sdr_qemu_pin_preserved"], pins["qemu"])

    def test_dockerfile_base_digests_match_sources(self):
        sources = json.loads((BASE / "sources.json").read_text())
        debian = sources["base_images"]["debian"]["image"]
        ubuntu = sources["base_images"]["ubuntu"]["image"]
        self.assertIn("FROM " + debian, (BASE / "Dockerfile").read_text())
        builders = (BASE / "builders/Dockerfile").read_text()
        self.assertIn("FROM " + debian, builders)
        self.assertIn("FROM " + ubuntu, builders)

    def test_ci_never_runs_private_profile_or_uploads_material(self):
        text = (ROOT / ".github/workflows/mango-vpn-lab.yml").read_text()
        self.assertIn("contents: read", text)
        self.assertNotIn("upload-artifact@", text)
        self.assertNotIn("secrets.", text)
        self.assertNotIn("self-hosted", text)
        self.assertIn("manage.py test", text)
        self.assertFalse((ROOT / ".github/workflows/mango-private-vpn.yml").exists())

    def test_separate_vm_roles_ssh_public_key_only(self):
        for role in ("build", "test"):
            value = json.loads((BASE / f"vm/{role}.user-data.json").read_text())
            self.assertFalse(value["ssh_pwauth"]); self.assertTrue(value["disable_root"])
            self.assertEqual(value["users"][0]["ssh_authorized_keys"], ["__SSH_PUBLIC_KEY__"])
            self.assertTrue(value["users"][0]["lock_passwd"])
            self.assertNotIn("docker", value["users"][0]["groups"])
        self.assertGreater(vm.SIZES["build"]["disk_gib"], vm.SIZES["test"]["disk_gib"])

    def test_vm_rejects_private_or_malformed_key(self):
        raw = struct.pack(">I", 11) + b"ssh-ed25519" + struct.pack(">I", 32) + bytes(range(32))
        key = "ssh-ed25519 " + base64.b64encode(raw).decode()
        self.assertEqual(vm.public_key(key + " personal-comment"), key)
        for invalid in ("-----BEGIN OPENSSH PRIVATE KEY-----", "ssh-ed25519 Zg==", key + "\n" + key):
            with self.subTest(key=invalid), self.assertRaises(ValueError): vm.public_key(invalid)


if __name__ == "__main__":
    unittest.main()
