# syntax=docker/dockerfile:1
# ARCHIVAL LAB BUILD CANDIDATE, NOT A BOOTABLE VM OR TESTED SERVER.
# Sources pinned below; CentOS 7 / Python 2 and archived EPEL are EOL.
# Do not publish this environment, disable signature checking, or call this a
# successful build until the complete build/tests/install/import have run.
ARG CENTOS_BASE=centos:7.9.2009
FROM ${CENTOS_BASE} AS build
LABEL org.opencontainers.image.title="Open GEE CentOS 7 archival build candidate" \
      org.opencontainers.image.source="https://github.com/google/earthenterprise" \
      org.opencontainers.image.revision="893f6b470673e2bad4cacdd8eec5ad1f179b6249"
SHELL ["/bin/bash", "-o", "pipefail", "-c"]
# Keep signed RPM verification; only replace retired mirror discovery URLs.
RUN sed -ri 's|^mirrorlist=|#mirrorlist=|; s|^#baseurl=http://mirror.centos.org/centos/\$releasever|baseurl=https://vault.centos.org/7.9.2009|' /etc/yum.repos.d/CentOS-*.repo \
 && yum -y install epel-release \
 && sed -ri 's|^metalink=|#metalink=|; s|^#baseurl=http://download.fedoraproject.org/pub/epel/7/\$basearch|baseurl=https://archives.fedoraproject.org/pub/archive/epel/7/\$basearch|' /etc/yum.repos.d/epel.repo
# Based on the pinned earth_enterprise/BUILD_RHEL_CentOS.md. No curl|bash,
# --skip-broken, insecure TLS, --nogpgcheck, FIPS changes or secret build args.
RUN yum -y install \
 ant bzip2 doxygen gcc-c++ patch python python-argparse python-defusedxml \
 python-setuptools tar git git-lfs bison-devel boost-devel cmake daemonize \
 freeglut-devel gdbm-devel geos-devel giflib-devel glib2-devel GitPython \
 gtk2-devel libcap-devel libicu-devel libmng-devel libpng-devel libtiff-devel \
 libX11-devel libXcursor-devel libXft-devel libXinerama-devel libxml2-devel \
 libXmu-devel libXrandr-devel ogdi-devel openjpeg-devel openjpeg2-devel \
 openssl-devel perl-Alien-Packages perl-Perl4-CoreLibs proj-devel python-devel \
 rpm-build rpmrebuild rsync scons xerces-c xerces-c-devel xorg-x11-server-devel \
 yaml-cpp-devel zlib-devel gtest-devel python-imaging \
 && yum clean all
WORKDIR /opt/earthenterprise
RUN git init \
 && git remote add origin https://github.com/google/earthenterprise.git \
 && GIT_LFS_SKIP_SMUDGE=1 git fetch --depth=1 origin 893f6b470673e2bad4cacdd8eec5ad1f179b6249 \
 && GIT_LFS_SKIP_SMUDGE=1 git checkout --detach FETCH_HEAD \
 && test "$(git rev-parse HEAD)" = 893f6b470673e2bad4cacdd8eec5ad1f179b6249 \
 && git lfs install --local && git lfs pull && git lfs fsck
WORKDIR /opt/earthenterprise/earth_enterprise
# These are real upstream targets, but have NOT been run in this sandbox.
RUN python2.7 /usr/bin/scons -j2 release=1 build \
 && (cd src/NATIVE-REL-x86_64/bin/tests && ./RunAllTests.pl) \
 && python2.7 /usr/bin/scons -j2 release=1 stage_install \
 && test -d /tmp/fusion_os_install \
 && test -f src/installer/install_fusion.sh \
 && test -f src/installer/install_server.sh
# A systemd guest must install/run Fusion and Server separately after staging.
# The build context contains no data, encryption passwords, keyfiles or disks.
CMD ["/bin/bash"]
