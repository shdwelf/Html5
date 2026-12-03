# Octopus / Octoplus 971: source audit for a Galaxy A03s daily driver

**Decision: this is a historical carrier/network-unlock lead, not a verified
bootloader-unlock or custom-ROM solution for SM-A037U1.** No phone was connected,
unlocked, reset, flashed or otherwise modified. No installer, firmware or crack was downloaded or run. No account was created,
license activated or paid operation purchased. Serial,
IMEI, phone number and account details are deliberately absent from this audit.

Review cutoff: **2026-11-17** for dated GitHub snapshots. Vendor web pages are
live observations, not archived snapshots. Dynamic news/download sidebars even
include entries dated after that cutoff; those are **not** adopted as available
releases at the cutoff. The historical release body, not its current sidebar,
is the evidence for item 971.

Machine-readable findings: [`octoplus-971.json`](../tools/mobile-backlog/octoplus-971.json).
Related phone/source pins: [`a03s-sources.json`](../tools/mobile-backlog/a03s-sources.json).

## 1. What the exact supplied page establishes

Both returned portions of
[the original item 971](https://octopusbox.com/eng/news/details/971) were read.
The actual release body is **Octoplus Samsung Tool v4.0.8**, dated
**2022-10-20 18:52:39** as displayed; no timezone is provided there.

| Claim in the release body | Scope and limit |
|---|---|
| New **Sprint Direct Unlock** method | Carrier/network restriction, not a statement that Samsung's bootloader will accept unsigned recovery/boot/system images. |
| Explicit models: **SM-A037U**, SM-A125U, SM-A215U, SM-A326U | **SM-A037U1 is not explicitly listed in this release.** U and U1 must not be silently equated. |
| Method works without root | An advertised prerequisite, not proof of no writes, no data loss, no Knox effect or a safe recovery path. |
| “latest security patches” | A claim made in **October 2022**, not a promise for later firmware or an unknown device's current binary/security level. |
| Operation uses credits | A paid server operation, not free/open-source code or a ROM compilation recipe. |
| Download link | Leads to a changing software index, not a fixed 4.0.8 file with a reviewed SHA-256 or verified Authenticode signer. |

No mechanism can be inferred just from the marketing title. “Restoring
bootloader” in a third-party service log would also not establish a permanently
unlocked bootloader. A successful tool message is not a substitute for actual
post-reboot SIM acceptance, working calls/IMS or signed-boot state verification.

## 2. The important correction: a different release *does* name U1

It would be wrong to conclude that Octoplus has never mentioned this model.
The official [v4.0.6 announcement](https://octoplusbox.com/en/news/octoplus-samsung-tool-software-v-4-0-6-is-out/),
dated **2022-08-11**, explicitly names **SM-A037U1** for **Direct Unlock**:

| Historical U1 carrier-code group | Vendor's historical claim |
|---|---|
| CCT, ATT, CHA, BAA | Permanent network unlock |
| TMB, TMK, APP, VZW, DSH, AIO, BST | A code is required again after each power-on |

These are **two different release/method scopes**. The older U1 mention must
not be grafted onto 971's Sprint-only model list, or generalized to every U1,
carrier ID, firmware revision or current server state. Carrier codes are source
facts, **not** an inferred identification of this phone's carrier.

A later official [v4.2.7 release](https://octoplusbox.com/en/news/octoplus-samsung-tool-software-v-4-2-7-is-out/),
dated **2023-12-14**, also lists SM-A037U1, but for **Reset FRP via Download
Mode**. Its release-wide note says **most devices** can be serviced through the
2023-05-31 security level. That is neither current-build U1 proof nor a universal
patch boundary for the different network-unlock method. No FRP/account
operation is needed merely because an owner wants a different OS on an already
usable phone.

### Keep the locks and operating modes separate

| Term | What it concerns | What it does not establish |
|---|---|---|
| SIM/network unlock | Whether a different carrier's SIM/network is accepted | Bootloader unlock, a ROM port or carrier IMS/VoLTE support |
| Bootloader unlock | Whether the boot chain permits non-approved images | SIM unlock, data preservation or a usable daily-driver ROM |
| FRP reset | Google account protection after reset | Either of the above; not a custom-ROM prerequisite for an accessible owned phone |
| Knox Guard / enterprise management | Separate administrative/financial/device-management state | Something to date-spoof around or reset as part of routine ROM research |
| Samsung Download Mode | Samsung's servicing interface | MediaTek Boot ROM (BROM), or generic Fastboot support |

For a legitimate carrier-lock issue, check the carrier's normal eligibility
and support route first. Do not use FRP, identifier-repair or management-removal
features to solve a different problem. We did not perform any of those actions.

## 3. Licensing, hardware, platform and supply-chain checks

The official [credits page](https://octoplusbox.com/en/products/credits/) says
credits are **not a standalone solution**: a box, dongle **or** applicable
license is required. It would therefore also be wrong to say that every
Octoplus operation always requires buying a physical box.

The official [Samsung digital-license page](https://octoplusbox.com/en/products/samsung-1-year-digital-license/)
describes a PC-bound timed license, internet access, HWID-switch limitations,
and additional credits for server operations. Its exact-model warning says
not every servicing feature works for every listed hardware/software version.
No current cost or refund guarantee for this phone was established. Historical
credit counts and a per-credit price do not establish an all-inclusive quote.

**Conflicting/dated vendor wording matters:** that product FAQ still describes
unlimited box usage, while the later official
[v5.0.0 / 2025-08-06 notice](https://octopusbox.com/eng/news/details/1059)
introduces annual activation renewal after two years for users moving to
v5.0.0+. Do not promise “buy once, unlimited forever”; confirm the applicable
version/activation terms with official support before spending anything.

The [official download index](https://octopusbox.com/eng/download/software)
exposes Windows `.exe` installers. A native Debian build/source package, a
Linux USB/dongle support statement and successful Wine/VM operation were **not
established**. Some displayed entries have `0 Bytes`, and some are dated after
the review cutoff. Listing metadata is not a verified payload/signature.
No executable link was followed, and this review cannot attest installer safety.

Ephemeral public CI is a poor place to bind a paid hardware-ID license or send
phone/account data. A cloud runner also does not acquire a USB connection to
the user's phone by compiling a workflow. No Octoplus activation or servicing
workflow has been added.

## 4. GitHub deep dive: actual files, not project names

GitHub was searched for `octoplus samsung` repositories and for code containing
both `SM-A037U1` and `seccfg`. Those API searches returned **zero indexed hits**
in this pass. A broader `octoplus` repository query reported 55 indexed hits;
only the first 30 metadata entries were inspected, including unrelated projects
and download advertisements, not a complete file audit. A separate exact-model
MTKClient issue query failed; no issue body or device log was collected.
Index results are **not proof that source does not exist**.
Search-engine results also led to candidate profiles, which were checked
separately rather than accepted as official based on their names.

| Source checked | Observed evidence | Decision |
|---|---|---|
| [`Octoplus-Samsung-Tool-A/.github` at `f84e4000…`](https://github.com/Octoplus-Samsung-Tool-A/.github/tree/f84e40007013127bc301781cb3c3aea23b9b5735) | Recursive tree has **only two files**: `README.md` (9 bytes), `profile/README.md` (479 bytes). No implementation, build files or license file. Profile text advertises software and links to a third-party download host. | Not source for the tool; no vendor relationship, binary safety, open-source permission or U1 compatibility established. **Download links were not followed.** |
| `Octoplus-App/.github`, `Octoplus-Box-App/.github` | GitHub API **404**; direct retrieval of the first profile also failed. Search snippets claim broad features/licensing, but no live repository content was authenticated. | Unverified, not adopted. A 404 does not prove deletion, malware or vendor ownership. |
| [`bkerler/mtkclient` at `5c0cc4ca…`](https://github.com/bkerler/mtkclient/tree/5c0cc4cadcd434043216ca2a4531b49126249fca) | Genuine source was read: README, installation/usage docs and chip configuration. MT6765 chip configuration is present. | A **different independent project**, not Octoplus source or proof of a guaranteed Samsung U1 unlock on an unknown firmware. No code installed/executed or USB session attempted. |
| [`gxrxv1/Custom-Rom-Builder-For-Samsung-Galaxy-A03` at `92a19e5d…`](https://github.com/gxrxv1/Custom-Rom-Builder-For-Samsung-Galaxy-A03/tree/92a19e5dbd580de3daaeb6dc903fbec1b9bde0d5) | The supplied `antyrix/...` API URL resolves here. Only a README and workflow: downloads a prebuilt GSI plus **A035F-specific** vendor/product/system_ext images and packs `super.tar`. | **Not an A037U1 LineageOS source builder or compatible device tree.** Not executed or copied as a flashing recipe. |

The accessible Octoplus-named README asks readers to follow an external
software-download link; we declined. MTKClient's README asks for debug/full
console logs when reporting problems; no device logs or identifiers were
collected or sent. None of the advertising candidates is called proven malware
here: the supported finding is **unverified provenance / no audited implementation**.
No official Octoplus implementation source or public SDK was established from
the vendor pages and repositories reviewed.

### Exact reviewed text hashes

| File at the pinned source above | SHA-256 |
|---|---|
| Octoplus-named `README.md` | `305768a33f04b1dce98f939794f0c2007cdb9e2b9c9a8b0d81e2c0d641b26b87` |
| Octoplus-named `profile/README.md` | `481e3102b7837739fe8ad6da4148c7bcc22add744daedad21f9501937bd78d4f` |
| MTKClient `README-USAGE.md` | `f575e2106446916c171b59d4ec7dcb625f332295938ca9cb84908249599ceb65` |
| MTKClient `mtkclient/config/brom_config.py` | `a8d94deac4fb3d485e7ed9fcc17aa9fca14f19307c1dea5daf429cf7a1e1de63` |
| A03 builder `.github/workflows/builder.yml` | `637e66d0946e8b5903fd50a3934f89292b22f12a485b0dd7e2defcdea20583bd` |

These identify **reviewed source text**, not the Octoplus executable,
a firmware archive, device unlock success or an independent upstream signature.

## 5. Daily-driver decision and executable safe preflight

**Keep the matching stock system for now; do not unlock/flash this phone based
on item 971.** This preserves the current configuration while researching,
not a claim that old stock is still fully security-supported. Samsung's
[official XAA model update page](https://doc.samsungmobile.com/SM-A037U1/XAA/doc.html)
shows an Android 13 reference build `A037U1UESBDYI1`, patch **2025-07-01**. That
is a model/region reference, **not** a current connected-device measurement or
an update promise. The repository's earlier [sanitized screenshot review](android-a037u1-rooting-review.md)
already records the same build/patch and the `/DS` Settings label as **visual
evidence**, not a bootloader/carrier-state probe. Those screenshots should not
be requested again as though they were never supplied. Check official update availability and plan a supported replacement
if security support has ended rather than risking the only working phone.

The community [model map at `ab0ecfe0…`](https://github.com/KHwang9883/MobileModels/blob/ab0ecfe0c3bbb07193b34332982113c26d042191/brands/samsung_global_en.md)
distinguishes **`a03su` for U/U1/W/S134DL** from **`a03s` for F/G/M** and
**`a03` for A035**. `a03su` is a **candidate**, still to be read from this phone;
model-name similarity, a `/DS` label or a ROM filename cannot confirm it.

The [official LineageOS index](https://wiki.lineageos.org/devices/) warns that
near-identical models are not interchangeable. Its pinned wiki tree at
[`97c0feef…`](https://github.com/LineageOS/lineage_wiki/tree/97c0feef8838934f170c2d5b22d1d939a47192db/_data/devices)
has no `a03`/`a037`-named metadata among 776 device metadata files. No exact-U1
official support or complete immutable community source chain was established.
The [shared unofficial A03s thread](https://xdaforums.com/t/shared-rom-unofficial-15-lineageos-22-for-galaxy-a03s.4797704/)
labels the ROM beta and **VoLTE testing ongoing**; shared F/M reports are not
U1/carrier acceptance. The [Nura MT6765 page](https://wiki.nura.eco/wiki/MediaTek_Helio_P35_(MT6765))
reports limitations beyond GPU, including modem, camera and audio in its
mainline component table. It is not an A037U1 port or an Android vendor-driver
compatibility report. No Linux daily-driver image is selected.

The [`preflight.py`](../tools/mobile-backlog/preflight.py) tool defaults to
**offline, no device access**:

```sh
python3 tools/mobile-backlog/preflight.py
# Optional, only on your own Debian machine with one already authorized,
# booted device. Fixed allowlisted getprop queries; no reboot/root/flash/logcat.
python3 tools/mobile-backlog/preflight.py --read-only-adb \
  --measure-host "$HOME" --report "$HOME/a03s-preflight-private.json"
python3 -m unittest discover -s tests -p test_mobile_a03s_preflight.py -v
```

Do not post the full `adb devices`, `getprop`, `logcat`, bugreport, servicing
logs or photos with barcodes. The preflight rejects unexpected keys, long
numeric identifiers, invalid values, duplicate/over-nested JSON and stale output.
New report files are owner-only (`0600`), independent of the caller’s umask.
Even apparently unlocked properties and a large host **cannot** turn it into
an approval to build/unlock/flash. Its CI workflow has no device, paid service,
ROM download, firmware writes, dummy device trees or source sync; a passing
job establishes **preflight-control success only**.

### Recorded user approvals versus technical readiness

The user's follow-up request sets **build, unlock and flash approval labels to
`true`** in [`user-approvals.json`](../tools/mobile-backlog/user-approvals.json).
The preflight exposes these as `userApprovals`, with
`userApprovalScope: approval-status-only` and `executionRequested: false`.

These are the user's approvals, **not new device evidence**. The existing
`sourceBuildApproved`, `unlockApproved` and `flashApproved` fields remain
technical gates and stay false; `status` remains `blocked-research-only`.
No compatibility/recovery finding, historical receipt or execution result has
been changed, and no build, unlock, wipe or flash is requested or run by this
status edit.

The local **10–19 GB free** report is insufficient for a full ROM source build;
the exact available value still needs measuring. [AOSP's published workstation
guidance](https://source.android.com/docs/setup/start/requirements) is **400 GB
free disk and 64 GB RAM**, not proof that every older Lineage recipe has that
identical minimum. Do not declare 20 GB RAM “definitely fine” without a tested
recipe. [Standard public GitHub Linux runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
are documented as **16 GB RAM / 14 GB SSD allowance**; deleting tools does not
establish a sufficient source-build budget. This preflight measures its own CI
host, **not** the user's Debian machine.

## 6. Continued backlog — acceptance gates, not an unlock recipe

- [x] Read item 971's actual release body and distinguish it from live sidebars.
- [x] Locate the separate official U1 network-unlock and FRP announcements.
- [x] Audit the accessible GitHub advertisement's complete tree and text hashes.
- [x] Reject the A035 GSI repacker as A037U1 source-build/compatibility evidence.
- [x] Add offline/explicit read-only fact and resource preflight with privacy controls.
- [ ] Reuse the existing sanitized screenshot evidence; privately confirm current
      `ro.product.device`, whether the build changed, bootloader/binary state, CSC
      and carrier. **No IMEI/serial or repeat full screenshots required.**
- [ ] For SIM portability, obtain carrier eligibility/current method confirmation
      for that exact firmware and a clear cost/data-loss/refund policy before
      considering a legitimate paid servicing provider. No payment authorized.
- [ ] Establish a documented exact-variant unlock **and restoration** route,
      verified backups/restore and immutable ROM/recovery/source provenance.
      No date-spoof, KG/FRP bypass, test-point or “relock to recover” workaround
      is adopted.
- [ ] Use a spare matching device, not the only daily driver, for any future
      explicitly approved experiment. Require ordinary incoming/outgoing calls,
      SMS/MMS, carrier IMS/VoLTE, microphone/earpiece, both cameras/video,
      data/Wi-Fi, charging, suspend, reboot and restore acceptance. Do not place
      test calls to emergency services; use carrier-approved verification.
- [ ] Only then consider a pinned, properly budgeted ROM build. A ZIP, GSI,
      `super.tar`, successful CI job or network unlock alone does not pass any
      daily-driver gate.

The separate [Oracle Java compatibility](java-dependency-source-review.md)
and [DSL/VM backlog](virtualization-backlog-source-review.md) retain their own
actual-run evidence and limitations; neither establishes phone support.


## 7. Additional source-listing and Archive.org follow-up

The [metasearch / Archive.org readiness review](metasearch-archive-readiness-review.md)
records a stronger **first-party Samsung source-listing lead** whose filename
explicitly includes **A037U1UESBDYI1**, plus a contributed matching-build stock
ZIP metadata record. Neither archive has been downloaded, license/content or
Samsung signatures inspected, rollback compatibility established or recovery
performed. The inspected family-name device/recovery candidates explicitly
target **SM-A037F**; they do not establish U1 support.

The preflight exposes these as `sourceReadiness` **listing/metadata-only** facts;
all technical approval, complete-source-chain and restoration gates remain
false. User approval labels remain a separate record. No current phone facts,
ROM build, unlock, flash or daily-driver acceptance was produced by these searches.
