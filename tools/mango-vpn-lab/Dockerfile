# syntax=docker/dockerfile:1
# Private VPN FUNCTIONAL LAB only. This is not MIPS/RISC-V firmware or a VM.
# Index digest read from docker-library/repo-info; see sources.json.
FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0
LABEL org.opencontainers.image.title="Mango isolated WireGuard and OpenVPN lab" \
      org.opencontainers.image.description="Two private tunnel tests; no public listener, default-route VPN, router firmware or production security claim"
ENV DEBIAN_FRONTEND=noninteractive PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    WG_QUICK_USERSPACE_IMPLEMENTATION=wireguard-go
# Signed distribution packages, not curl-to-shell installers. Package versions
# are intentionally security-updatable, not claimed bit-for-bit reproducible.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      bash ca-certificates iproute2 openssl openvpn python3 wireguard-go wireguard-tools \
 && rm -rf /var/lib/apt/lists/* \
 && install -d -m 0700 /keys /out /out/wg-server /out/wg-client /out/ovpn-server /out/ovpn-client
COPY lab.py private_host.py topology.json /opt/mango/
WORKDIR /opt/mango
# Compose drops ALL capabilities and adds only NET_ADMIN to tunnel endpoints.
# No SYS_MODULE, Docker socket, host networking, host ports, or baked-in keys.
ENTRYPOINT ["python3", "/opt/mango/lab.py"]
CMD ["versions"]
