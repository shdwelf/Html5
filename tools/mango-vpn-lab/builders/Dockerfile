# syntax=docker/dockerfile:1
# These are x86 Linux BUILD HOSTS. Neither image is router/Tina firmware or a VM.
FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS openwrt
ENV DEBIAN_FRONTEND=noninteractive PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends \
      bash bc binutils bison build-essential ca-certificates clang curl file flex \
      gawk gcc-multilib gettext git libncurses-dev libssl-dev patch perl \
      python3 python3-setuptools rsync swig time unzip wget xz-utils zlib1g-dev \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --uid 1000 builder \
 && install -d -o builder -g builder /work /out
COPY builders/firmware.py /opt/mango/firmware.py
COPY sources.json /opt/mango/sources.json
COPY config/ /opt/mango/config/
USER builder
WORKDIR /work
ENTRYPOINT ["python3", "/opt/mango/firmware.py"]
CMD ["openwrt", "--preflight-only"]

# Updated/maintained SDK prerequisite host. No proprietary SDK, vendor binaries,
# old Python2/OpenSSL1.0 stack or downloaded board overlay is bundled/executed.
# Legacy Tina host ABI requirements must be reviewed for the actual full SDK.
FROM ubuntu:22.04@sha256:b000e69a50ff940390233025e7a337fb8469b509e2334fa4d018ac30f3e18cdb AS tina
ENV DEBIAN_FRONTEND=noninteractive PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends \
      bash bc binutils bison build-essential ca-certificates cpio curl file flex \
      gawk gcc-multilib gettext git libncurses-dev libssl-dev patch perl \
      python3 python3-setuptools rsync swig time unzip wget xz-utils zlib1g-dev \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --uid 1000 builder \
 && install -d -o builder -g builder /work /out
COPY builders/firmware.py /opt/mango/firmware.py
COPY sources.json /opt/mango/sources.json
COPY config/ /opt/mango/config/
USER builder
WORKDIR /work
ENTRYPOINT ["python3", "/opt/mango/firmware.py"]
CMD ["tina", "--preflight-only"]
