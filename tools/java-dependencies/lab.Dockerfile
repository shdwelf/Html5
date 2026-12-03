FROM ubuntu:24.04
# This is an ephemeral test harness, not a redistributed Oracle JDK image.
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    python3 bash coreutils libfontconfig1 libfreetype6 libstdc++6 zlib1g \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /src
