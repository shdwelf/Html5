# VM backlog continuation: source selection is not an installed guest

Source-review cutoff: **2026-11-17**. A follow-up disposable CI run has now
actually acquired and statically inspected the exact DSL RC7 LZ4 ISO, **without
mounting, extracting its root filesystem or executing guest bytes**. No DSL
hard-disk installation, independently bootable QCOW2, Buscador/Trace Labs image
or Antsle installation is delivered. Keep multi-GB images out of Git.

The actual Open GEE/Fusion disposable installation is tracked separately in
[`tools/earthenterprise/README.md`](../tools/earthenterprise/README.md). The
required **install → verified evidence → PR → merge** order is unchanged.
A successful SDR/Ghidra job, read-only diagnostic or VM-source search does not
satisfy that installation gate. Fresh actual
[46960779603](https://github.com/shdwelf/Html5/actions/runs/46960779603) has now
passed the full disposable Fusion/Server installation and restart receipt;
that does **not** turn static acquisition evidence into any of the unbooted
VM acceptance gates below.

## 1. Antsle / edgeLinux / antMan: distinguish generations

- Current vendor instructions, [antMan 4.2](https://antman4.antsle.com/) (all
  three returned sections read), install **on Ubuntu Server 24.04**, explicitly
  **not 26.04**. They describe x86-64 VT-x/AMD-V and allow a VM with nested
  virtualization. This is an Ubuntu installation followed by antMan, not proof
  of a current downloadable edgeLinux ISO.
- The public [antsle/antsleOS source](https://github.com/antsle/antsleOS/tree/c25d5f407a7921c72ceff479db7ce78159941481)
  describes a **Gentoo** flavor and its last observed push was in February
  2018. That source cannot establish the contents, dependencies or licensing
  of today's antMan 4 installer. The API's `NOASSERTION` license result is not
  an affirmative license grant.
- The modern instructions use a root-shell download/execute bootstrap and
  require selecting/erasing antlet disks, followed by antHill account
  activation. Even their advertised dry run executes a downloaded shell
  script. **Neither mode was executed**, no account was created and no token
  or credentials were requested from the user.
- The vendor warns that antMan signs in as root, templates have default
  passwords, and new antlets can receive SSH/RDP port forwards. A future lab
  must use unique local credentials, private management access and disposable
  virtual disks only; vendor defaults are not deployment recommendations.

**Next gate:** obtain and review the actual immutable installer bytes and
license/dependency chain, choose an explicitly disposable Ubuntu 24.04 x64
virtual host with nested virtualization and isolated disks, then test install,
reboot, UI and an antlet. No physical disk, host bridge or public root UI is
authorized by merely researching this page.

## 2. DSL 2024 RC7: the VM-oriented ISO is different from the CD image

The [publisher download page](https://www.damnsmalllinux.org/2024-download.html)
links both RC7 images and describes the **lower-compression LZ4** image as
intended for VMs/UNetbootin. Both are 32-bit-compatible, unlike the x64
Open GEE/antMan targets. The page's banner still names an earlier June date;
that banner should not be used to invent an RC7 release timestamp.

[Complete Archive.org item metadata](https://archive.org/metadata/dsl-2024)
was read in both returned parts. It is a contributed software archive, not
an independent publisher-signature service. Its inventory agrees with the
publisher's filename and MD5 references:

| Candidate | Archive-reported bytes | Identification MD5 only |
|---|---:|---|
| `dsl-2024.rc7.iso` | 717,934,592 | `cd8afa1de6e60af50605a1a4af21da64` |
| `dsl-2024.rc7.lz4.iso` | 1,223,892,992 | `d6babbc62c47952d838bf140c488720f` |

The [publisher LZ4 sidecar](https://www.damnsmalllinux.org/download/dsl-2024.rc7.lz4.iso.md5.txt)
was fetched and matched that metadata. The initial source review did not
acquire the ISO; the **actual follow-up below now does**. MD5 and archive SHA-1
are identification/integrity aids, not collision-resistant independent
publisher authentication. The newly measured SHA-256 establishes a local chain
of custody, not a retroactive vendor signature.

[DistroWatch's DSL profile](https://distrowatch.com/table.php?distribution=damnsmall)
was checked through its facts/summary section: it distinguishes the revived
Debian/antiX-based distribution from the historical 50 MB Knoppix lineage.
Its historical screenshots/architecture labels and directory listing do not
verify the exact payload or its bootability.

### Actual acquisition/static gate completed, installation not completed

[Run **47083668278**](https://github.com/shdwelf/Html5/actions/runs/47083668278),
head **`061c086828681c81deb048200bd3de28dedf9db1`**, acquired the fixed
[publisher LZ4 ISO](https://www.damnsmalllinux.org/download/dsl-2024.rc7.lz4.iso)
only **after** the original Oracle compatibility job succeeded. DSL job
**144174699568** succeeded; its complete `dsl-rc7-static-acquisition/1` receipt
was recovered from numbered original-job Checks annotations and bound to the
same head/run, including original job-order timestamps. Small retained
[DSL receipt](research/dsl-47083668278-receipt.json) and
[provenance index](research/oracle-dsl-47083668278-evidence.json) are versioned;
private download diagnostics and large binary artifacts are not. The returned
CI timestamps establish relative order only, not the local calendar date.

- Measured **1,223,892,992 bytes**, reviewed MD5 and Archive.org SHA-1 matched.
- Newly measured SHA-256:
  **`8fe990d9d530c503dea38005c51e5cc8e233e35c0bd85ab721ee203c28126669`**.
- **37** bounded Rock Ridge inventory entries. `/antiX/vmlinuz` is
  **5,859,488 bytes**, with an x86 Linux boot header, protocol `0x20f`,
  `xloadFlags: 4` and no 64-bit-kernel declaration. This is **static header
  evidence**, not a running guest's architecture/version measurement.
- `/antiX/linuxfs`: **1,206,448,128-byte** ISO member; SquashFS **4.0**, LZ4
  compressor **5**, 131,072-byte blocks and **1,206,444,706** used filesystem
  bytes. Root filesystem contents were **not expanded or inspected**.
- `/boot/isolinux/isolinux.cfg`: **1,917 bytes**, SHA-256
  `3e7ea94b42ed49836b22fa0a4488897ce04416503aa1a113aff3b0a12022084d`,
  with static kernel/initrd references. References are not executed commands.
- The downloaded ISO was deleted before report delivery. All mount,
  guest-execution, installation, disk-without-ISO boot and QCOW2-delivery flags
  are **false**. `publisherSignatureVerified` remains **false**.

Original metadata-only artifact **15707167882**, 2,812 compressed bytes,
GitHub-reported digest
`sha256:16852de94db6a22258fb9fe141874e5ca4cec0429160749d5509f8a271425a8e`.
The outer artifact ZIP was not downloaded/rehashed in this sandbox; no ISO was
retained or committed. A synthetic local ISO test is not counted as that actual
publisher acquisition.

Source pin: [`dsl-rc7.json`](../tools/vm-backlog/dsl-rc7.json). Reader:
[`inspect-dsl.py`](../tools/vm-backlog/inspect-dsl.py), using a hash-pinned
`pycdlib` wheel, bounded paths/depth/member count and direct extent prefixes,
without mount/chroot/QEMU or filesystem decompression. The historical receipt's
`initrdPaths` includes **both** `initrd.gz` and its
`.md5` sidecar. A follow-up reader hardening excludes sidecars and requires a
nonempty regular ISO extent (not a directory/symlink). That code change is not
retroactively attributed to the original run. Regression tests use original
synthetic media; compressed initrd contents are still **not** decompressed or
boot-tested.

**Next gate:** inspect the installer/root-filesystem dependencies in an isolated
lab, then actually install a bootloader/root filesystem into a fresh virtual
disk. Shut down, **detach the ISO**, boot that disk independently,
verify guest architecture/version/root filesystem and persist/reboot a small
original test file. Record logical/allocated disk bytes and evidence. Merely
running `qemu-img convert` on the ISO would wrap live-media sectors; it would
not prove a hard-disk installation or the requested usable QCOW2.

## 3. Buscador alternative: current Trace Labs VM, not the old Kali live recipe

The historical [Buscador dossier](../buscador-deep-dive.md) remains unverified
image research. Its old MD5s and an OVA's own unsigned member manifest cannot
authenticate a replacement download.

A concrete alternative was source-checked from the Trace Labs GitHub account:

- Current [tracelabs/tlosint-vm at `ca8b473e…`](https://github.com/tracelabs/tlosint-vm/tree/ca8b473ed0b45023bd953f009f1621e340033f79),
  commit dated 2026-11-10. Its README explicitly says **Debian 13** and
  distinguishes **minimal GitHub releases** from **full tool-populated
  appliances on the vendor's separate download host**.
- The older [tracelabs/tlosint-live at `2a4b76c5…`](https://github.com/tracelabs/tlosint-live/tree/2a4b76c5db560a7b396e4d2ab28069dc9f9ba199)
  is a **Kali live-build** recipe with older multi-part releases. Do not label
  it as the current Debian VM or combine its checksums with newer images.
- Official [VM release `2026.10`](https://github.com/tracelabs/tlosint-vm/releases/tag/2026.10),
  published 2026-10-12, lists these **minimal** Linux x64 candidates:

| GitHub asset | Bytes from release API | Release-channel SHA-256 (not downloaded) |
|---|---:|---|
| `tl-osint-2026.10-vbox-amd64.ova` | 1,833,278,464 | `731d89dd2cf256ad70c880ab21659f08ea2e2c83045dd284ae8cdb0f5051548f` |
| `tl-osint-2026.10-vmware-amd64.ova` | 1,889,062,912 | `94a15f66582e755d015a0ca5dc4a195ed94a861170373d9bca0ad8320c1cdb7f` |

The full-build hashes in the pinned README are **different** and refer to
separate filenames on `vm-downloads.tracelabs.org`. They must not be applied
to these minimal GitHub assets. The README also links an **ARM64** QCOW2 for
Apple silicon; its existence does not make it an amd64 replacement or a
boot-tested local image.

### Narrow recipe/installer audit (no execution)

Exact files fetched at `ca8b473ed0b45023bd953f009f1621e340033f79`:

| Source | Bytes | SHA-256 of reviewed file |
|---|---:|---|
| `tlosint.yaml` | 4,893 | `381b8d80ac5bd10b39f9053deb21912b5bb66561125ed34e5f9c42dd754b094b` |
| `build-in-container.sh` | 1,363 | `6ae1047192d18d670369464a196d7096991d32e4c15f6f0eebdfbae8f795f51c` |
| `scripts/tlosint-tools.sh` | 51,637 | `853768d8273bd9b28c61bdb92f5a9cd7d1492312aa94adcafef924eb6ea81e3b` |
| `docs/TOOLING_POLICY.md` | 2,216 | `88ec6b59b2870a427b6f187237c6d45a1f58cd80d5a819380726db53fb2e5616` |

The recipe contains real debootstrap/package/kernel/bootloader steps, not an
ISO-sector format conversion. However, its container wrapper requests
**privileged mode, host networking, KVM access and host bind mounts**; it was
not run in this checkout or substituted for the constrained GEE lab.

The optional tool installer installs/updates packages and fetches additional
Git/pipx/Go/remote-shell dependencies, including moving branches/`latest` and
third-party repository keys. Hashing this one script does **not** pin or audit
that transitive supply chain. No optional collection tool was executed and
no live person/account/receiver was investigated. The maintainer's tooling
policy is evidence of their stated review process, not an independent audit
of every bundled dependency.

**Next gate:** choose minimal vs full and the actual architecture, verify the
specific outer archive, inspect bounded OVA paths/OVF disks/format/backing files
inside a disposable analysis VM, then independently boot with networking and
host sharing disabled. Rotate documented defaults before any networking.
An archive hash alone does not establish a useful, up-to-date, fully populated
OSINT workstation. Trace Labs is an alternative, not an authenticated
reconstruction of Buscador 2.0.

## 4. Requested search resources and unchanged boundaries

- [BareSearch DSL/QCOW2 query](https://baresearch.org/search?q=%22DSL+2024%22+%22qcow2%22&categories=general&language=en)
  returned no results in this pass; this is not a proof that no VM exists.
- [LibreSearch Buscador/Trace Labs query](https://libresearch.space/search?q=%22Buscador%22+%22Trace+Labs%22+%22VM%22&categories=general&language=en)
  also returned no results.
- [Utilibre's Trace Labs/GitHub query](https://search.utilibre.org/search?q=%22Trace+Labs%22+%22GitHub%22+%22OSINT%22&categories=general&language=en)
  returned mostly noisy results plus the Trace Labs site/account. Official
  repository enumeration and commit-pinned file/release metadata, not search
  snippets, supplied the concrete VM facts above.
- [searx.space](https://searx.space/) remains an instance directory, not itself
  an SDR stream, a VM download or permission to automate a third-party service.
- No AllOrigins/CORS proxy, hidden redirect or other mechanism was used to
  bypass the sandbox's egress restrictions. No multi-GB image or dataset was
  committed, no physical disks touched, and no guessed mirror adopted.

## 5. Architecture/dependency boundaries

| Work item | Actual target | What does not substitute |
|---|---|---|
| Ghidra static lab | Full Linux x64 JDK 21 + official Ghidra/native decompiler | JRE-only, browser JavaScript or an SDK manager |
| Open GEE disposable lab | Pinned Ubuntu 16.04 x64, older Qt/C++/Python native build and real services | A newer JDK, a successful source build alone or a persistent VM claim |
| antMan 4.2 | Ubuntu Server 24.04 x64 + virtualization + disposable storage | DSL 32-bit, 2018 Gentoo source or an unreviewed root bootstrap |
| DSL RC7 | Publisher's 32-bit-compatible live/installer media | An x64 GEE/antMan host or ISO-to-QCOW2 sector wrapping |
| HackRF firmware | LPC4320 M4/M0, remap/USB/SGPIO/CPLD/RF board semantics | Any x86 Linux disk, unrelated Cortex-M board or QEMU machine inventory |


## 6. Galaxy A03s daily-driver backlog and Octoplus source audit

The [dedicated Octoplus / A03s source audit](octoplus-a03s-source-review.md)
now separates the supplied 2022 Sprint **network**-unlock item from a different
historical U1 method, FRP support and actual bootloader/ROM acceptance. The
A035-specific GSI repacker is not an A037U1 source-build solution; a
README-only GitHub advertisement is not audited Octoplus implementation source.

The explicit read-only/offline phone and builder-resource preflight is
[`tools/mobile-backlog/preflight.py`](../tools/mobile-backlog/preflight.py).
Its successful tests/CI cannot approve a ROM build, unlock, flash or daily-driver
use. Existing sanitized screenshot evidence is retained, not reclassified as
an attached-device probe. Phone identifiers were not researched or committed.
No phone operation, paid license, firmware download or full ROM sync was run.


## 7. Bounded Archive.org refresh, separate from guest acceptance

The [metasearch / Archive.org follow-up](metasearch-archive-readiness-review.md)
read both returned DSL item-metadata chunks. RC7 LZ4 size/MD5/SHA-1 still match
the existing acquisition pin; no new ISO or VM image was downloaded. Narrow
edgeLinux/antsle/Buscador title results were unrelated; broader Buscador/OSINT
results were GitHub lists/mirrors and videos, not an authenticated VM. These
scoped searches are not evidence that no source can exist.

Actual DSL installation, detached-ISO independent disk boot and persistence
remain unperformed. The existing Oracle/DSL static controls and genuine
acquisition hashes are not promoted to usable-QCOW2 evidence by a metadata
refresh. Antsle/antMan, Buscador alternatives and persistent/encrypted GEE retain
their separate acceptance gates above.
