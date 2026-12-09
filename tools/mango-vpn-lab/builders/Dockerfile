# syntax=docker/dockerfile:1
# These are x86 Linux BUILD HOSTS. Neither image is router/Tina firmware or a VM.
FROM debian:trixie-slim@sha256:a72b4433de1cf7d6bae0c4cee74d0547f58601a643b3375f070c51600d63b6b2 AS openwrt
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
FROM ubuntu:22.04@sha256:9abcaffc92a5279fff3a6a41635c0800ea33e528425fb389658806476e7defde AS tina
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
