# Open GEE / isolated installation lab and guest boundary

## Selected target: disposable GitHub Actions lab

The selected next step is a **real Fusion and Server installation in a temporary,
network-isolated container**, not a persistent server or a bootable guest. The
installation **succeeded** in actual run
[46960779603](https://github.com/shdwelf/Html5/actions/runs/46960779603), head
`dfa4bf07eeb3199321c31191df0d06def0973394`. The full verified
`opengee-disposable-install/1` receipt was recovered and inspected before PR
creation. The required order remains **install → verified evidence → PR → merge**;
merge also requires the relevant review checks.

- `lab.Dockerfile` pins the official Ubuntu 16.04 image by digest and the same
  upstream source commit as the archival CentOS recipe. It fetches reachable
  history/tags for upstream version generation, verifies Git LFS objects, and
  uses upstream's native Qt4/C++11 build configuration.
- The unmodified upstream `RunAllTests.pl` runs as **non-root**, keeping its own
  original disabled-test list. The real XML and runner log are retained.
- `run-lab.sh` builds on an ordinary-network Docker host with at least 15 GiB
  free space. It then creates a container with **no external network, no ports,
  no host mounts, no host PID namespace and no privileged mode**. The exact
  additional capabilities are `DAC_READ_SEARCH` for asset-root setup and
  `SYS_PTRACE` for the upstream root-owned service-status script to read the
  non-root daemons' `/proc/PID/exe`. There is no `SYS_ADMIN` addition. The latter
  capability was selected only after the isolated comparison described below;
  it is not a recommendation to grant it to a public/persistent deployment.
- Inside that container, `lab-install.sh` runs both actual upstream installers,
  initializes an asset root, replaces the default Apache admin password with a
  disposable random stdin-only value, and requires live non-root Fusion manager
  RPC, HTTP readback, service stop/restart, and clean shutdown.
- `verify-lab.py` only emits `receipt.json` after all 19 ordered checks, native
  test evidence, matching image/source identities, installed ELF hashes,
  measured directory sizes, and Docker isolation settings pass. Synthetic local
  validator tests are **not** installation evidence.

Explicit manual invocation (on this branch, before opening the PR):

```sh
gh workflow run document-workshop-review.yml --ref arena/74f27a74-html5 \
  -f opengee_install_lab=true
# Or, on a disposable Docker lab host, not directly in the Debian sandbox:
bash tools/earthenterprise/run-lab.sh
```

The manual lab does not run on PR events or automatically on push. Its Actions
artifact contains non-secret logs, installed-binary hashes, initialized-tree
sizes and a verified receipt only; **no image, admin password/hash, private
source data, cloud credentials or encryption key**. Retention is seven days.
It does not import USGS data, build/publish a globe, exercise the GUI, boot a VM,
or deliver an encrypted QCOW2. Those acceptance boundaries remain separate.
The old retained-source inventory's `installed: false` remains the persistent
local/guest boundary, not a claim about a successful disposable CI run.

## Actual successful installation receipt

Original installation job **143748245941** and its parent workflow both
succeeded. The receipt identifies **Fusion / Server 5.3.9**, pinned upstream
`893f6b470673e2bad4cacdd8eec5ad1f179b6249`, the built/tested Docker image and
all seven installed native ELF hashes. All **19 ordered checks** passed,
including real HTTP readback, both live non-root manager RPCs, both service
readiness identity snapshots, stop/restart and final absence of all daemons.
The Fusion daemon PIDs changed from **16050 / 16053** on the first startup to
**16902 / 16905** after restart, with the exact expected executable identities.

The **unmodified upstream native runner** passed **725 reported cases / 88
suites / 0 failures**. Its original disabled executable
`parse-raster-project-xml-no-content_unittest` remains disclosed, as do **184
warning lines labelled “errors” by upstream XML**; those are not invented as
zero warnings or silently removed. Docker inspect confirms `network=none`,
private PID namespace, no host mounts, no ports and no privileged mode, with
only the two approved additional capabilities.

Actual initialized-tree measurements (bytes, **not built/published globe or
imported-source sizes**):

| Initialized path | Logical bytes | Allocated bytes |
|---|---:|---:|
| `/opt/google` | 578,308,409 | 597,102,592 |
| `/var/opt/google` | 967,071,386 | 967,233,536 |
| `/gevol/assets` | 22,191 | 36,864 |
| `/gevol/published_dbs` | 12,305 | 16,384 |

Evidence artifact **15652141231**, 321,212 bytes, SHA-256
`0d5063a869ced48af70ea4cd0e4dd5b5fa8f808d593198f8251256e5ccd1049b`.
The original workflow success and complete host-verification JSON were checked,
not inferred from a watcher exit, a diagnostic job or installer messages alone.
The receipt explicitly keeps persistent server, GUI, VM boot, encrypted guest,
USGS import and database build/publish acceptance **false / 0 / unknown**, as
appropriate. This temporary lab is not available as a running public server.

## Historical runtime failure diagnosis (not substitute acceptance)

Actual retry [46935281171](https://github.com/shdwelf/Html5/actions/runs/46935281171)
failed the first readiness deadline after native compilation/tests and the
installers succeeded in its logs. Both Fusion daemons emitted startup notices;
those notices alone did not show whether they later exited.

The pinned upstream [`gefusion`](https://github.com/google/earthenterprise/blob/893f6b470673e2bad4cacdd8eec5ad1f179b6249/earth_enterprise/src/fusion/autoingest/sysman/gefusion)
requires root and identifies a daemon only if its PID file exists and root's
`readlink /proc/PID/exe` exactly matches `command -v daemon`. In the original
container capability set, root need not be allowed to inspect another UID's
proc executable link, even when that process is alive.

The **harmless sleep-only** comparison in
[46945670109](https://github.com/shdwelf/Html5/actions/runs/46945670109) reproduced
this: the non-root process existed and its own UID resolved `/bin/sleep`, but
root `readlink` exited 1. Adding only `SYS_PTRACE` in the second comparison
container made that same root read exit 0 with `/bin/sleep`. Neither container
installed Fusion, mounted the host, exposed ports or had external networking.
This supports a concrete status-detection failure mechanism; it is not proof
that the old Fusion daemons stayed alive or that the next install will pass.

Subsequent actual installs retained **all 19 status/RPC/HTTP/stop/restart gates**
and added bounded known-daemon PID/proc identity snapshots at both readiness
points and before failure cleanup. The verifier requires both successful
readiness snapshots and the exact reviewed capability/isolation contract.
No environment, process memory, credentials or arbitrary configuration is
published. `runtime-pre-cleanup.json` is prioritized in failure annotations.

To reproduce only the small comparison (not another installation):

```sh
gh workflow run document-workshop-review.yml --ref arena/74f27a74-html5 \
  -f opengee_runtime_probe=true
```

### Actual retry after the proc-permission fix

[46946704958](https://github.com/shdwelf/Html5/actions/runs/46946704958), head
`f1a2c7bac8fd3a79d27b123ce19be11af1c3ccef`, **failed**, but passed the
first 11 ordered checks: both real installers, credential rotation, asset root,
installed users, service starts, **first readiness/HTTP and live non-root
manager RPC**, and the two stop commands. The recovered readiness snapshot
identified both actual daemon executable paths with live PIDs; the proc-read
fix therefore worked in the real Fusion run, not just the sleep control.

The 12th check, `first-stopped`, refused a still-running Apache process
immediately after the stop command. No restart or complete 19-check receipt
was accepted. The pinned [`gehttpd_init`](https://github.com/google/earthenterprise/blob/893f6b470673e2bad4cacdd8eec5ad1f179b6249/earth_enterprise/src/server/gehttpd_init)
invokes `apachectl stop` asynchronously and explicitly sleeps during its own
restart path. The lab now waits at most 30 one-second attempts for **all of
the same init-status and orphan-process absence checks** to pass at both stop
points. It does not ignore zombies, kill residual daemons to manufacture a
pass, skip restart/RPC, or change the first/second startup-readiness deadline.

Failure diagnostics now catch Python 2.7 `IOError` for removed PID files (which
is separate from `OSError` there), prioritize the actual ordered check results,
and retain Docker inspect/exit/OOM evidence before removing the known container.
These fixes and synthetic controls are not another successful installation.
Actual retry [46953548910](https://github.com/shdwelf/Html5/actions/runs/46953548910),
head `74c731c1f347671c072273ec2255315a89b1fc52`, passed **all 19 actual
installation/service checks** and the container exited 0. Both readiness and
non-root manager RPC cycles, stop/restart and final process absence passed;
the asynchronous-stop fix therefore succeeded without bypassing a gate.
However, **the host verifier failed and the original workflow remains failed**.

Read-only [46959597129](https://github.com/shdwelf/Html5/actions/runs/46959597129)
recovered the exact first rejection: `Unexpected added capabilities`. Actual
Docker inspect reported `CAP_DAC_READ_SEARCH` and `CAP_SYS_PTRACE`, with no
external network, host PID namespace, mounts, ports or privileged mode. These
are the same approved Linux capabilities with Docker's canonical `CAP_` prefix.
The verifier now normalizes that prefix exactly once and sorts the two names;
**extras, duplicates, missing permissions, lower-case and repeated-prefix
aliases still fail**. No Docker runtime flag or service check was relaxed.
Both normalized and actual Docker-reported spellings are recorded in receipts.
Twenty synthetic controls cover this distinction and all original gates.

`run-lab.sh` now retains `verification.log` even if the host verifier fails.
The explicit prior-diagnostics `--recheck` explains the first rejection using
known evidence files and bounded isolation fields only. It never writes a
receipt, changes an original job conclusion, dumps Docker environment values,
or runs another installer. A successful diagnostic is **not** the fresh
successful installation run still required before PR creation/merge.

[46960399196](https://github.com/shdwelf/Html5/actions/runs/46960399196) successfully
revalidated the prior evidence with this exact-name normalization, without
writing a receipt or changing that failed run. The subsequent fresh **actual**
installation [46960779603](https://github.com/shdwelf/Html5/actions/runs/46960779603),
head `dfa4bf07eeb3199321c31191df0d06def0973394`, **succeeded with its own
verified receipt**, as documented above. The earlier failed workflow is not
retroactively relabelled successful.

## Existing CentOS 7 archival build candidate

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
