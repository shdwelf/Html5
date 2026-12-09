# Mango VPN lab

Private, source-pinned tooling around two settled hardware targets and one
isolated VPN functional lab. **Nothing in this directory is router firmware, a
bootable board image, an emulator for those boards, or a deployed VPN.**

- OpenWrt target: **GL.iNet Mango GL-MT300N-V2** (`ramips/mt76x8`,
  profile `glinet_gl-mt300n-v2`, 16064 KiB image limit).
- Tina target: **MangoPi MQ Pro / Allwinner D1** (`d1-h_mq_pro-tina`), gated on
  a complete, reviewed full SDK that is **not yet available** (see below).
- VPN lab: two private WireGuard/OpenVPN point-to-point tunnels inside one
  internal Docker network, with real key/PKI generation, nonce payload probes
  and down/up negative controls.

## Layout

| Path | Role |
| --- | --- |
| `Dockerfile`, `lab.py`, `topology.json`, `compose.json` | Isolated four-endpoint lab (internal network only, no published ports) |
| `manage.py` | Local driver for the isolated lab only (`doctor`, `build`, `up`, `test`, `down`, `reset-keys`) |
| `compose.private-host.json`, `private_host.py` | **Opt-in** host-network split-tunnel profiles; see `PRIVATE-WORKFLOW.md` |
| `builders/Dockerfile`, `builders/firmware.py` | x86 build-host images and the full-source firmware build adapter (preflight by default) |
| `config/openwrt-mango-v2.config`, `config/tina-vpn.config` | Requested build settings, not firmware proof |
| `config/*.example.json` | Deliberately incomplete templates; never commit real keys/endpoints |
| `vm/prepare.py`, `vm/launch.py`, `vm/*.user-data.json` | Separate x86-64 build/test VM role definitions (no image bundled, no VM booted) |
| `sources.json` | Pinned upstream evidence: OpenWrt commit/feeds/files, base-image metadata, Tina findings, native WireGuard tools |
| `toolchain-sources.json` | QEMU / Moby Engine / Docker CLI / Compose source-reference commits organized with the existing Temurin JDK and Ghidra locks |
| `private-review.workflow.yml.example` | Template for an owner-controlled runner; **not installed** under `.github/workflows/` |
| `../../tests/test_mango_vpn_lab.py` | 51 offline controls (schema, policy, real local PKI, key hygiene, negative routes) |

## Isolated lab (default, safe)

Requires Docker with Compose and `/dev/net/tun`. Run on a dedicated test VM,
not a production host:

```sh
python3 tools/mango-vpn-lab/manage.py doctor   # capability report, no changes
python3 tools/mango-vpn-lab/manage.py build
python3 tools/mango-vpn-lab/manage.py up
python3 tools/mango-vpn-lab/manage.py test     # nonce probes + outage controls
python3 tools/mango-vpn-lab/manage.py down
python3 tools/mango-vpn-lab/manage.py reset-keys --yes-delete-lab-keys
```

Properties enforced by code and by `tests/test_mango_vpn_lab.py`:

- Keys are generated at run time into four role-specific Docker volumes; the
  OpenVPN CA private key and CSRs exist only in a temporary directory and are
  never exported to an endpoint. All key material is mode 0600 in 0700 dirs.
- Restart with existing volumes **reuses** verified material; tampered,
  partial, mixed-generation or foreign material is refused, never silently
  regenerated.
- WireGuard `AllowedIPs` are /32 host routes; OpenVPN uses mutual TLS (ECDSA
  P-256, 7-day lab certs), `tls-crypt`, `route-nopull`, no compression, no
  `redirect-gateway`, no DNS pushes, no script hooks. IPv6 is disabled.
- No published ports, no `privileged`, no Docker socket, `cap_drop: ALL` plus
  only `NET_ADMIN` on endpoints, read-only root filesystems, internal-only
  network. There is no Internet gateway and no kill switch to test.
- A green run proves **only**: key/PKI generation, interface startup, a
  nonce-bound payload through each tunnel with source IP bound to the tunnel
  address, and that traffic fails when the tunnel is down. It does not prove
  router firmware, peer acceptance by any external server, or production
  security.

`.github/workflows/mango-vpn-lab.yml` runs the same controls plus a real
Docker build/up/test on the hosted runner. It never touches the host-network
profile, uploads no artifacts, and uses no secrets.

## Firmware builders (preflight only until gated)

```sh
python3 tools/mango-vpn-lab/builders/firmware.py openwrt --preflight-only
python3 tools/mango-vpn-lab/builders/firmware.py tina --sdk /path/to/sdk --review config/sdk-review.example.json
```

- **OpenWrt** is pinned to `openwrt/openwrt@64900e75` (v25.12.6) with exact
  feed commits and verified DTS/image-recipe hashes in `sources.json`.
  `firmware.py` refuses wrong board profiles, dropped VPN settings,
  `openvpn-nossl`, unpinned feeds, symlinked output paths, and empty
  artifacts. A real build additionally requires a non-root user, ≥35 GiB free
  and explicit `--build --approve-source-execution`.
- **Tina (MQ Pro)** fails closed: the known board overlay
  (`sterling-teng/Tina_d1x_mangopi-sbc@c089cb16`) is *not* a full SDK, its
  Linux 5.4 config has **TUN disabled**, and every located package set ships
  **OpenVPN 2.3.10 over HTTP/MD5**. The broad candidate
  `Percentnineteen/tina-linux_sdk@2c9de567` contains build/kernel/bootloader
  trees but only Nezha/Nezha-min D1 targets in the reviewed directories — no
  MQ Pro port, no verified toolchain bundle. `uncommon-ljl/Tina-Linux@a5d809f2`
  only declares unresolved HTTP prebuilt/toolchain dependencies. Until a
  complete, licensed, hash-reviewed SDK exists, **no Tina firmware is built
  and the overlay must not be substituted for the SDK.**

Resource gates (35 GiB OpenWrt / 80 GiB Tina) are deliberate implementation
defaults, not measured successful-build requirements. This host currently has
~3.9 GiB free, so no build is attempted here.

## VM roles

`vm/prepare.py` builds persistent x86-64 QCOW2 disks + cloud-init seeds from a
**locally supplied, hash-verified** official Ubuntu 24.04 cloud image and one
OpenSSH **public** key (Ed25519; private keys and malformed input are
rejected). `vm/launch.py` starts QEMU with loopback-only SSH forwarding; the
test VM gets `restrict=on` (no guest Internet) unless `--setup-egress` is
explicitly passed. No image is downloaded here, no VM has been booted, and
QEMU is not installed on this host. These VMs are build/test hosts — they do
not emulate the MT7628, D1 or HackRF boards.

## Toolchain catalogue (QEMU / Docker / Temurin / Ghidra)

`toolchain-sources.json` records upstream source-reference commits at the
2026-11-17 review cutoff: `qemu/qemu@6883fb50`, `moby/moby@65a5c54c` (Engine),
`docker/cli@8bbd4387`, `docker/compose@aee88dcd`, alongside the existing
pinned Temurin JDK 21.0.13+9 and Ghidra 12.1.4 locks from
`tools/sdr/research-pins.json`. These are **organized references, not
installed binaries**, and generic QEMU is not an MQ Pro/MT7628/HackRF board
model. The separate audited SDR QEMU v10.1.0 pin is preserved unchanged.

Native evidence this tranche: the pinned `wireguard-tools@49ce333d` source was
fetched from the tagged commit, safely unpacked (169 members, one unneeded
symlink skipped) and **compiled**; `wg --version` reports
`wireguard-tools v1.0.20260223`. Receipt:
`.cache/mango-vpn-lab/native-wg/source-receipt.json` (local, ignored). This is
a CLI build control only — not a tunnel, firmware or VM test.

## Hardware-schematic lead outcome

The new `schlang/MQ-Pro@d3396c35` tree (156 entries, fully listed) contains
**no board schematic or BOM**: `1.Hardware/` holds only a 0-byte
"wait to update" placeholder; the rest is product images, D1 **SoC-level**
Chinese documentation PDFs, flashing tools and a firmware readme. SoC manuals
are not board schematics, so this lead does **not** unblock MQ Pro schematics.
`boosterl/awesome-mango-pi-mq-pro@afbc80af` is a single README link list. Both
evaluations are recorded in `sources.json`. The catalogue-wide sourcing gate
(356 entries / 29 groups) remains open, so no remaining schematic is marked
complete.

## What this directory deliberately does not do

No secrets, SDK binaries, firmware images, VM disks, private recordings or
provider configs are committed (see `.gitignore`/`.dockerignore`). No public
listener, default-route/"Internet privacy" VPN, IPv6 tunnel, DNS management or
kill switch is implemented. Operator review flags are accident-prevention
gates, not independent security certification.
