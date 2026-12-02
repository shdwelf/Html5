# syntax=docker/dockerfile:1
# DISPOSABLE, NETWORK-ISOLATED INSTALLATION LAB ONLY. Ubuntu 16.04 is EOL.
# This is not a maintained service image, bootable VM, or encrypted guest.
FROM ubuntu:16.04@sha256:1f1a2d56de1d604801a9671f301190704c25d604a416f59e03c04f5c6ffee0d6
LABEL org.opencontainers.image.title="Open GEE disposable installation lab" \
      org.opencontainers.image.source="https://github.com/google/earthenterprise" \
      org.opencontainers.image.revision="893f6b470673e2bad4cacdd8eec5ad1f179b6249"
SHELL ["/bin/bash", "-o", "pipefail", "-c"]
ENV DEBIAN_FRONTEND=noninteractive
# Bootstrap HTTPS transport using APT's signed Ubuntu archive metadata. Never
# disable signature, certificate, or repository-validity checks, including EOL.
RUN apt-get update \
 && apt-get install -y --no-install-recommends apt-transport-https ca-certificates \
 && sed -i 's|http://archive.ubuntu.com|https://archive.ubuntu.com|g; s|http://security.ubuntu.com|https://security.ubuntu.com|g' /etc/apt/sources.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends \
 alien autoconf automake bison++ bisonc++ cmake curl doxygen dpkg file flex \
 freeglut3-dev g++ gcc gettext git libboost-all-dev libc6 libc6-dev libcap-dev \
 libfreetype6 libfreetype6-dev libgdbm-dev libgeos-dev libgeos++-dev libgif-dev \
 libgtest-dev libjpeg-dev libjpeg8-dev libmng-dev libogdi3.2-dev \
 libperl4-corelibs-perl libpng12-0 libpng12-dev libpq-dev libproj-dev \
 libstdc++6 libtool libtiff-dev libgtk2.0-dev libglib2.0-dev libx11-dev \
 libxcursor-dev libxerces-c-dev libxft-dev libxinerama-dev libxml2-dev \
 libxml2-utils libxmu-dev libxrandr-dev libyaml-cpp-dev libpcre3 libpcre3-dev \
 libqt4-dev qt4-default libqt4-opengl-dev lsb-release openssl procps python-dev python-git \
 python-imaging python-setuptools python-psycopg2 python-lxml python-tornado \
 python2.7 python2.7-dev rsync scons shunit2 sudo swig x11-xserver-utils \
 xorg-dev zlib1g-dev \
 && rm -rf /var/lib/apt/lists/*
# Official static Git LFS release; the digest is published on its GitHub asset.
RUN curl -fL --retry 3 --connect-timeout 30 \
      https://github.com/git-lfs/git-lfs/releases/download/v3.8.1/git-lfs-linux-amd64-v3.8.1.tar.gz \
      -o /tmp/git-lfs.tar.gz \
 && echo 'e72cf723a4a660438862282e8aecf3885fc8123e88bfcad534cf6b941a354b75  /tmp/git-lfs.tar.gz' | sha256sum --check --strict \
 && tar -xzf /tmp/git-lfs.tar.gz -C /tmp \
 && install -m 0755 /tmp/git-lfs-3.8.1/git-lfs /usr/local/bin/git-lfs \
 && rm -rf /tmp/git-lfs.tar.gz /tmp/git-lfs-3.8.1
# Keep reachable history/tags: the unmodified version generator uses git describe.
WORKDIR /opt/earthenterprise
RUN git init \
 && git remote add origin https://github.com/google/earthenterprise.git \
 && GIT_LFS_SKIP_SMUDGE=1 git fetch --tags origin 893f6b470673e2bad4cacdd8eec5ad1f179b6249 \
 && GIT_LFS_SKIP_SMUDGE=1 git checkout --detach FETCH_HEAD \
 && test "$(git rev-parse HEAD)" = 893f6b470673e2bad4cacdd8eec5ad1f179b6249 \
 && git lfs install --local && git lfs pull && git lfs fsck
WORKDIR /opt/earthenterprise/earth_enterprise
# Use the upstream Travis native-Qt/C++11 configuration, not a modern port.
RUN python2.7 /usr/bin/scons -j2 release=1 qt4_native=1 cpp_standard=gnu++11 build \
 && python2.7 /usr/bin/scons -j2 release=1 qt4_native=1 cpp_standard=gnu++11 stage_install \
 && test -d /tmp/fusion_os_install
# Permission tests must NOT run as root. Retain the unmodified upstream runner,
# its original disabled-test list, actual XML, and failure-preserving exit code.
RUN useradd -m gee-test \
 && chown -R gee-test:gee-test /opt/earthenterprise
USER gee-test
WORKDIR /opt/earthenterprise/earth_enterprise/src/NATIVE-REL-x86_64/bin/tests
RUN test -s ../../gee_version.txt && test -x ./RunAllTests.pl \
 && timeout 1800 ./RunAllTests.pl 2>&1 | tee runner.log \
 && test -s Output.xml && printf '0\n' > runner-exit.txt
USER root
COPY lab-install.sh /lab/install-check.sh
COPY runtime-diagnostics.py /lab/runtime-diagnostics.py
ENV OPEN_GEE_DISPOSABLE_LAB=1
WORKDIR /lab
# Installers run only after docker starts with the fixed hostname, no network,
# DAC_READ_SEARCH (asset root) and SYS_PTRACE (root proc-exe status check).
# Neither privileged mode nor host mounts/ports are permitted.
ENTRYPOINT ["/bin/bash", "/lab/install-check.sh"]
