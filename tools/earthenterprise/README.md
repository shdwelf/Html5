# Open GEE / encrypted guest: current boundary

`Dockerfile` is the requested **CentOS 7 archival build runbook as executable build instructions**. It pins archived Google Earth Enterprise commit `893f6b470673e2bad4cacdd8eec5ad1f179b6249`, uses the upstream RHEL/CentOS dependency list, Python 2.7/SCons, build, unit-test and `stage_install` targets. It preserves TLS and RPM signature checks. It has **not been built here**; archived repositories, Git LFS, base-image identity and legacy compiler/library compatibility remain unverified. An immutable base-image digest and package snapshot would be needed for a reproducible binary build. This is not a hardened deployment or a maintained CentOS release.

```sh
# On an isolated, ordinary-network lab machine with Docker/Podman and storage:
docker build --progress=plain -t opengee-archival-candidate tools/earthenterprise
```

The resulting build container, **if that succeeds**, still is not a bootable virtual machine. Upstream installers are in `earth_enterprise/src/installer/`; inspect `install_fusion.sh -h` and `install_server.sh -h` in a complete compatible guest, and use the same staging location. No unattended flags, service configuration, modern distro support or installed Fusion database are asserted by this recipe. RHEL requires legitimate repository/subscription access; no subscription bypass is provided.

## Encrypted QCOW2 request — not delivered

The current sandbox has no Docker/Podman, QEMU/qemu-img, libvirt or guest installer. No encrypted bootable installed Open GEE QCOW2 is available. A freshly created encrypted disk would be empty, not a substitute. Keep multi-GB guest disks and build trees in external artifact storage, not Git.

For a later **real acceptance run**:

1. Verify a legal compatible guest installer and its upstream checksums; isolate this EOL OS from the internet. Install a bootloader and root filesystem into a private working disk. Complete Fusion/Server installation and an offline boot test before adding encryption around a shutdown image.
2. Copy only the reviewed USGS data and its CRS/NoData/rights/hash inventory into the guest. Create Fusion terrain/imagery/vector resources, build a real database, and record resource IDs, command logs, source counts, wall time and allocated/logical bytes for source, asset/version trees, database and publish output separately.
3. Publish only inside the isolated guest/lab; independently load and render the built globe/map. No Google global basemap or imagery license is included with Open GEE.
4. Use authenticated local secret handling appropriate to the installed QEMU version (or guest LUKS). Enter passwords only via a local private prompt/FD, never a shell argument, chat, Docker ARG, repository or CI log. Validate correct-key boot, wrong-key refusal, power-off integrity and reboot. Encryption is not a replacement for guest updates, backups or a recovery-key plan.
5. Retain checksummed ciphertext plus **non-secret** boot/import/build/publish evidence externally. Do not claim acceptance until those actual tests pass.

## Honest sizes

Run `node tools/usgs-storage-inventory.mjs` for a deterministic, hash-recorded inventory of the retained Dalton source evidence. Not every retained file is USGS: the City trail geometry and acquisition/verification receipts are separate. This inventory **does not** estimate a nationwide download, derive Fusion database size from TIFF size, or invent a 0-byte database.

- Fusion-imported source bytes: **0** (no import executed).
- Fusion asset database bytes: **unknown / null** (not measured).
- Published database bytes: **unknown / null**.
- Installed/booted/encrypted guest: **not present**.

Sources: [pinned CentOS build guide](https://github.com/google/earthenterprise/blob/893f6b470673e2bad4cacdd8eec5ad1f179b6249/earth_enterprise/BUILD_RHEL_CentOS.md), [build targets](https://github.com/google/earthenterprise/blob/893f6b470673e2bad4cacdd8eec5ad1f179b6249/earth_enterprise/BUILD.md), [separate Fusion/Server installation](https://github.com/google/earthenterprise/wiki/Install-Fusion-or-Earth-Server).
