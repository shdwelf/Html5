# Private host-network VPN workflow

This is the **separate, opt-in** companion to the isolated lab. It runs one
WireGuard *or* OpenVPN client container with `network_mode: host` on a
**dedicated Linux VM** you own, to reach explicit private (RFC1918) subnets
through your own VPN server. It is production-*oriented* plumbing with strict
guards — it is **not** a finished, audited production deployment.

## Hard scope (enforced in `private_host.py`, tested offline)

- IPv4 **split tunnel only**: 1–16 explicit RFC1918 routes. Default routes
  (`0.0.0.0/0`, `::/0`), IPv6, public/mapped/documentation prefixes,
  loopback, link-local and metadata addresses are refused.
- No arbitrary provider `.conf`/`.ovpn`, no script hooks (`up`/`down`/
  `plugin`/`script-security`), no DNS management, no kill switch, no NAT, no
  Internet-gateway claim.
- Remote must be a plain hostname or IPv4 literal — no URLs, credentials,
  CRLF or shell syntax. OpenVPN requires an exact server certificate name and
  uses `route-nopull` plus `pull-filter ignore` for pushed routes/DNS.
- Activation requires **both** the CLI flag and environment variable
  `MANGO_HOST_NETWORK_ACK=dedicated-vm-split-tunnel`, the Compose
  host-network container marker, root-in-container with `NET_ADMIN`, and
  `/dev/net/tun`. The acknowledgement is an accident-prevention gate, **not**
  a security review.
- Before any change it refuses: an existing `mango0` interface, and any
  overlap between requested tunnel routes and the VM's existing
  host/management routes.
- Config is rendered **in memory**, written once to ephemeral `/run`
  (mode 0600), and removed on shutdown. Secrets are never logged, printed or
  uploaded.

## Setup on the dedicated test VM

1. Create a private config directory **outside Git**, owned by the invoking
   user, mode 0700, e.g. `/etc/mango-private-vpn/wireguard/`.
2. Copy the matching template and fill every field (templates fail closed
   while empty):
   - `config/private-wireguard.example.json` → `tunnel.json`, plus
     `private.key`, `peer-public.key`, `preshared.key` (each base64 32-byte
     keys, mode 0600).
   - `config/private-openvpn.example.json` → `tunnel.json`, plus `ca.crt`,
     `client.crt`, `client.key`, `tls-crypt.key` (mode 0600).
3. Build the lab image (same image serves both modes):
   `python3 tools/mango-vpn-lab/manage.py build`
4. Validate **without** touching the network:
   ```sh
   sudo env PRIVATE_VPN_CONFIG_DIR=/etc/mango-private-vpn/wireguard \
     MANGO_HOST_NETWORK_ACK=dedicated-vm-split-tunnel \
     docker compose -f compose.private-host.json --profile wireguard \
     run --rm --no-deps wireguard check --protocol wireguard
   ```
   A `schema_valid` result means only that files parse and permissions are
   right — it is not a handshake or route test.
5. Run (foreground, Ctrl-C to stop and tear down):
   ```sh
   sudo env PRIVATE_VPN_CONFIG_DIR=/etc/mango-private-vpn/wireguard \
     MANGO_HOST_NETWORK_ACK=dedicated-vm-split-tunnel \
     docker compose -f compose.private-host.json --profile wireguard \
     run --rm wireguard
   ```
   The printed state is `started-not-peer-accepted`. Confirm actual peer
   acceptance yourself (server-side handshake/logs, reachability of an
   intended RFC1918 address) before treating the tunnel as up.

## Optional owner-controlled CI review

`private-review.workflow.yml.example` shows a **manual-only** workflow for a
self-hosted runner you control, protected by a required reviewers environment
and an explicit dispatch acknowledgement. It runs the same offline `check`
(step 4) and nothing else. It is deliberately **not** installed under
`.github/workflows/`; copying it there is your explicit decision after runner
isolation review. No repository secrets, artifacts or logs are used.

## What "production" still requires before you rely on it

- A real, authorized VPN server/peer and your own key ceremony.
- Your decisions on DNS, IPv6, default-route/egress policy and kill-switch
  behavior — none are implemented here.
- Independent security review of the rendered configuration and host
  hardening; monitoring, log handling and key rotation procedures.
- Measured evidence on the actual VM: handshake, route table before/after,
  leak tests you design, reboot persistence behavior.
- Separate firmware work for the physical routers remains blocked as
  documented in `README.md` (full Tina SDK unavailable; OpenWrt not yet
  compiled on this resource-limited host).
