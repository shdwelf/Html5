# RetroBox Modem and Lantronix XPort Pro: architecture comparison and BBS port assessment

- **Research snapshot:** 2026-11-17
- **Public project reviewed:** [`AdaTicker/retroboxmodem-project`](https://github.com/AdaTicker/retroboxmodem-project), shallow-cloned at commit `f31f52056dde093a1ab2c5677215b7932a0c0481` (2026-09-25).
- **Scope:** What the public RetroBox overview actually documents, how that differs from an XPort Pro, and a bounded assessment of putting a small BBS on the XPort Pro's Linux/ColdFire models.

## Executive summary

These devices intersect at retro-computing serial/network connectivity, but are not like-for-like platforms:

- **RetroBox Modem** is a Raspberry Pi-based Wi-Fi modem product/prototype. Its public overview focuses on presenting a Hayes-style modem experience—AT/ATD commands, network connections to existing BBSs, modem audio, status LEDs, and an OLED. It says BBS hosting/Auto Answer is planned and under development, not a released BBS implementation.
- **Lantronix XPort Pro** is a compact wired-Ethernet serial device server. Linux variants use a DSTni-FX ColdFire processor and MMU-less µClinux. Its documented Modem Emulation and serial-to-network functions can bridge a serial caller to another host; it is not a Raspberry Pi, Wi-Fi modem product, or a drop-in Linux application computer.
- **No RetroBox firmware port is possible from the public repository reviewed.** The repository contains project documentation and images, no implementation source. It explicitly says firmware is private/not yet public and declares no firmware license. This report does not infer or claim to have inspected that firmware.
- **A small BBS is technically plausible as a separate XPort Pro application, but an existing Python BBS cannot simply be copied over.** The local candidate, `tools/bbs/telnetbbs.py`, is a Python 3 demonstration server with a small feature set, but it depends on a Python runtime, threads, dynamic objects, and JSON persistence. A realistic XPort target would be a fresh, deliberately small C implementation with equivalent session behavior, sized and tested against one exact Linux XPort Pro model/firmware/toolchain.
- **Recommended first deployment:** leave the BBS on a normal Linux host and use the XPort as the serial/Ethernet modem bridge. Only pursue on-device hosting if the requirement is specifically to serve the BBS from the XPort itself.

The selected target is now `tools/bbs/telnetbbs.py`. A bounded native C prototype has been started at `tools/bbs/telnetbbs-c.c`; it builds on this host and its raw-TCP/Telnet and persistence tests pass. No ColdFire cross-compiler or m68k emulator is installed in this workspace, so this is **not yet a ColdFire/uClinux port**. It has not been cross-compiled, flashed, or tested on XPort hardware.

## 1. What the public RetroBox repository contains—and does not

The reviewed tree at the commit above contains `README.md`, `REPOSITORY_NOTICE.md`, and four project image assets. The README describes a working physical prototype built around a Raspberry Pi platform and lists its interface and intended behavior. The repository notice says the firmware source, deployment configuration, credentials, and private data are intentionally absent; it says firmware licensing has not been declared because source has not been released.

The README's feature/status table is important to interpret accurately:

| Publicly described area | Status stated in README |
| --- | --- |
| Physical device | Working prototype |
| AT command flow | In active development |
| BBS connections over Wi-Fi | Working / being expanded and tested |
| OLED and front-panel LEDs | Working prototype |
| Modem connection audio | In active development |
| Auto Answer / hosting a BBS | Planned for launch version, under development |
| Firmware source | Coming later; not public in this repository |

The README describes familiar `AT`/`ATD`, `OK`, `CONNECT`, `NO CARRIER`, escape-to-command `+++`, and `ATO` behavior as design goals. Those descriptions are useful for understanding the product concept, but are not a source-level protocol specification, a complete command reference, or evidence that every listed command is finished. In particular, the public repository does not disclose enough implementation detail to compare its internal modem state machine, networking stack, BBS engine, memory use, or build system with an XPort application.

### Modem/transport versus BBS server

These are separate layers:

1. **Modem/transport** accepts a serial terminal's commands and conveys a call over a network (or bridges serial bytes to a network connection). It can provide dialing responses, status and a modem-like caller experience.
2. **BBS server/application** accepts a caller session and implements login, menus, messages, files, users, and related services.

RetroBox's public story is primarily layer 1. Hosting a Linux-compatible BBS on the device is described as future/in-development scope, not as an available BBS engine. The XPort Pro's modem-emulation/serial bridging likewise is transport functionality; it does not make a BBS server appear on the module.

## 2. Comparison: the products and deployment roles

| Dimension | RetroBox Modem (public overview) | XPort Pro (Linux variant) | Consequence |
| --- | --- | --- | --- |
| Product role | Retro-facing Wi-Fi modem experience | Embedded serial device server / application-capable module | They solve related but different jobs. |
| Compute platform | Raspberry Pi platform in the prototype; exact model/software image not identified in the overview | Lantronix DSTni-FX, 32-bit ColdFire, approximately 166 MHz; MMU-less µClinux on Linux SKUs | Do not assume RetroBox binaries or Pi packages can run on ColdFire. |
| Network interface | Wi-Fi is central to the described product | Wired Ethernet on the XPort Pro; it is not the RetroBox Wi-Fi design | A separate access point/router can provide network connectivity, not a built-in Wi-Fi modem feature. |
| Serial/modem workflow | AT/ATD terminal experience, modem responses/audio, status UI | Hayes-style Modem Emulation and serial-to-network tunnels documented by Lantronix | Both can sit at the serial/network boundary, but their implementations and feature sets are not interchangeable. |
| Caller-side presentation | OLED, LEDs, modem sounds are product features | Embedded module with serial pins, LEDs, management services; no comparable RetroBox-style presentation documented | RetroBox hardware/UI assets do not port as a BBS server requirement. |
| BBS hosting | Auto Answer/BBS hosting planned and under development per README | Not a built-in BBS; a separate process would be required for on-device hosting | Choose an actual BBS engine independently of the modem/bridge. |
| Application environment | Private firmware implementation; details not available in reviewed repository | Vendor Linux/µClinux on Linux part numbers, with tight resources and vendor boot/flash layout | Cross-build for a specific supported target; do not assume arbitrary OS replacement. |
| Source/license visibility | Firmware source not public; no firmware license declared in overview | Vendor SDK/runtime and firmware are separate from any new application | No RetroBox source-to-source conversion or license conclusion is supported. |

The XPort Pro has multiple variants. The part number must be read from the actual module before planning a binary: Linux XPort Pro models use µClinux, while Evolution OS variants are not Linux targets. The Linux models documented in the existing hardware research use 8 or 16 MiB SDRAM and 16 MiB flash. The deep-dive records a vendor partition map with a 4 MiB writable JFFS2 area alongside the existing ROMFS and dual kernel banks. Those are product/SDK figures, not a measurement of a particular unit's current free space.

### Two valid topologies

**A. Use the XPort as the modem bridge (recommended baseline)**

`vintage terminal / computer → serial port → XPort Modem Emulation → Ethernet → BBS host`

The XPort issues the TCP connection and passes raw serial bytes, as described in the local deployment note. The BBS stays on a supported host, so no ColdFire port, application partition sizing, or XPort process supervision is required. This is the closest functional analogy to RetroBox's published caller-to-remote-BBS use case, although RetroBox uses Wi-Fi and product-specific presentation features.

**B. Host a small BBS process on the XPort (separate project)**

`TCP caller → XPort Ethernet → BBS listener running as an application on µClinux`

This is a server application, not a conversion of the modem transport. A separate serial-attached caller topology may be possible depending on how the device's configured serial/tunnel mode is used, but the serial port and its device-server service must not be assumed available to a second process at the same time. Confirm the exact device configuration and vendor-supported application launch/deployment mechanism first.

## 3. Candidate BBS software and conversion boundary

The concrete local candidate is [`tools/bbs/telnetbbs.py`](../tools/bbs/telnetbbs.py), not RetroBox firmware. Existing documentation says it has been exercised on a desktop host through both direct Telnet negotiation and a raw serial-like TCP stream. It provides a single-node demonstration with CP437/ANSI output, basic login/account creation, a small menu, one-line messages, a file listing, user/system information, and JSON-backed state.

It is explicitly not a production BBS: file transfer, FidoNet, doors, and multi-node operation are not implemented. The current implementation uses Python 3, `socketserver.ThreadingTCPServer`, Python lists/dictionaries, threads/locks, JSON persistence and Python's runtime. Those are not present just because the XPort has µClinux. The no-MMU environment, small writable flash partition, vendor toolchain/runtime, process supervision, and hardware's actual memory/firmware revision all need to be addressed.

### Conversion assessment

| Approach | Assessment |
| --- | --- |
| Copy `telnetbbs.py` to the XPort | **No.** No Python runtime is established for the target, and the script's runtime/dependencies cannot be assumed available or small enough. |
| Mechanically transpile Python to C | **Not recommended.** The useful task is to preserve a bounded wire/session contract, not to translate Python object semantics. |
| Port Synchronet or Mystic unchanged | **No.** Existing local analyses find Synchronet's size, process/runtime assumptions, and scripting engine unsuitable; Mystic is DOS software and requires an incompatible DOS execution layer. See the referenced fit analysis. |
| Reimplement the small local demo in C | **Plausible, subject to an exact target and tests.** A single C process, small fixed limits, basic TCP/Telnet handling and compact persistence are aligned with the platform's constraints. This would be a new implementation of the local demo's limited behavior, not a RetroBox port or a production BBS port. |
| Keep the BBS on a Linux host and use the XPort as bridge | **Lowest-risk and recommended first.** It uses the XPort's documented role and avoids the uncertain ColdFire build/deployment path. |

### Selected bounded first port (user selected the local demo)

**Target:** reimplement the existing local demo's narrow session contract in C for a specifically identified **Linux µClinux XPort Pro**. Do not use private RetroBox firmware as a target or source. Do not add Synchronet compatibility.

**In scope for a prototype:** one process; bounded number of simultaneous callers (initially one is acceptable); TCP listener; small Telnet negotiation subset matching the existing raw/Telnet behavior; CP437/ANSI byte output; handle/password login; menu; user listing; a basic message list/post path; system status; clean disconnect; bounded persistent data in an application-writable directory. Keep protocol/session logic separable from persistence so native tests can exercise it.

**Out of scope:** recreating RetroBox hardware, Wi-Fi, OLED, LED or audio behavior; Auto Answer on RetroBox; production-grade user/file areas; file transfers, doors, FidoNet, web UI, multiple nodes, scripting, shell-outs, `fork()`, dynamic plugin systems, custom kernel/bootloader, replacement of vendor firmware, and public Internet exposure of plaintext Telnet.

**Implementation guardrails:**

- Use one blocking session at a time for the first prototype; do not require threads, `fork`, or process spawning. The current C prototype is deliberately single-caller and blocks subsequent accepts until the caller exits or times out.
- Put explicit ceilings on clients, line length, users, messages, and file sizes. Reject or safely truncate oversized input; do not trust network-provided lengths. The first prototype caps users at 64, messages at 256, handles at 24 bytes, and message fields at fixed small lengths.
- Use a simple, documented, bounded on-disk format rather than pulling in a large general-purpose runtime. Test interrupted writes and restart recovery. Do not silently claim the existing Python JSON state is wire/storage compatible. The C prototype uses a separate versioned TSV file and refuses unknown/corrupt state rather than overwriting it.
- Review password storage before porting. The Python demo currently uses unsalted SHA-256; that is not suitable for a real exposed BBS. The C prototype instead requires the system `libcrypt` API and creates salted `$5$` hashes at 10,000 rounds; this dependency and cost must be verified on the actual uClinux toolchain/CPU. This is prototype authentication, not a security certification or a claim that it can be exposed safely. Keep Telnet plaintext confined to a trusted LAN or protected tunnel.
- Avoid flash wear: batch/atomically replace state where practical, cap write frequency, and measure JFFS2 behavior on actual hardware.
- Do not erase or replace bootloader/kernel banks. Use only an application path and launch mechanism documented/supported for the exact firmware; if the vendor environment does not permit that safely, stop and keep the BBS off-device.

## 4. Evidence gates and acceptance criteria

### Gate 0 — identify and preserve the target

Record the full part number, OS/firmware revision, SDRAM configuration, exact vendor SDK/toolchain provenance, boot/partition information, and the supported application install/startup path. Obtain a recoverable backup and recovery procedure before deployment. This research did not inspect or modify hardware. If the module is Evolution OS rather than Linux, this µClinux plan does not apply.

### Gate 1 — build and size

Cross-compile a minimal C socket program and the BBS prototype with the matching ColdFire/uClinux toolchain; inspect architecture, ABI, libc dependencies and executable format. Measure binary size, peak resident memory under the target runtime (where measurable), and free writable space on the actual device. A host-native build is useful for tests but is not evidence of a ColdFire port. Set a conservative flash budget below the nominal writable partition, preserving room for logs, configuration, and updates.

### Gate 2 — protocol and persistence tests

Run repeatable host-side socket tests for both raw mode and Telnet negotiation, login, invalid/oversized lines, disconnects, restart persistence and malformed stored state. Run the same basic cases on the XPort. Confirm terminal encoding and line endings with at least one real serial terminal and one Telnet client. Confirm that one stalled caller cannot prevent recovery or exceed the resource budget.

### Gate 3 — deployment and recovery

Verify startup after reboot, log/error handling, bounded storage growth, graceful shutdown/restart, and recovery from a failed application launch. The acceptance test must show that the vendor bootloader and firmware remain intact and that the original device-server functions can be restored.

**Prototype success means** a measured, tested C application runs on the exact Linux XPort Pro variant within stated flash/RAM ceilings and serves the limited test menu reliably. It does not mean a mature BBS, a RetroBox feature port, or a public-facing secure service.

## 5. Recommendation

For the user's likely BBS-over-serial goal, first deploy a BBS on a normal host and use the XPort Pro's documented Modem Emulation/serial-to-network path. The existing local Python demo already documents the raw-stream behavior that this topology needs.

The user has now selected `telnetbbs.py` as the on-device prototype target, and the native C reimplementation is underway. The next blocking items are to identify the exact Linux XPort Pro part/firmware and obtain or validate its matching ColdFire/uClinux cross-toolchain plus supported application install/startup mechanism. Until those gates are cleared, this is a host-verified prototype—not a processor port. Synchronet, Mystic, and private RetroBox firmware remain out of scope as direct-conversion targets.

## 6. Implementation status (2026-11-17)

The user selected the local Python demonstration BBS as the first port target. A **native-host C prototype** now exists at [`tools/bbs/telnetbbs-c.c`](../tools/bbs/telnetbbs-c.c), with an integration test at [`tests/telnetbbs-c.test.mjs`](../tests/telnetbbs-c.test.mjs). It implements a single caller at a time, basic Telnet option negotiation while remaining quiet on a raw TCP session, ANSI/ASCII-compatible screens, first-login account creation, salted password hashes through `libcrypt`, a bounded one-line message base, file/user/system views, and versioned TSV persistence.

Verified on this host:

```sh
cc -std=c99 -Wall -Wextra -Werror -O2 tools/bbs/telnetbbs-c.c -lcrypt -o /tmp/telnetbbs-c
node --test tests/telnetbbs-c.test.mjs
```

Result: **2 tests pass** (Telnet negotiation, raw TCP without unsolicited IAC, account/password behavior, restart persistence, and refusal to overwrite malformed state). This verifies only the host build and test harness. There is no ColdFire cross-compiler or m68k emulator available here; the target ABI, `libcrypt` availability, binary size, runtime memory, and deployment/startup path remain unverified. No hardware was flashed or modified.

The C prototype intentionally stores data in `state.tsv` under its selected `--data` directory. It does not read or migrate `telnetbbs.py`'s JSON state or its unsalted SHA-256 credentials. Do not point both programs at the same directory. Passwords and session data travel in cleartext under Telnet; use only a trusted/private network or a protected tunnel.

## Sources and related workspace notes

### Reviewed public project

- [`AdaTicker/retroboxmodem-project` README](https://github.com/AdaTicker/retroboxmodem-project/blob/f31f52056dde093a1ab2c5677215b7932a0c0481/README.md) — product concept, prototype platform, stated feature maturity, BBS/Auto Answer status, and firmware-source status.
- [`REPOSITORY_NOTICE.md`](https://github.com/AdaTicker/retroboxmodem-project/blob/f31f52056dde093a1ab2c5677215b7932a0c0481/REPOSITORY_NOTICE.md) — overview-only repository, private firmware not included, no firmware license declared yet.
- [Repository tree at reviewed commit](https://github.com/AdaTicker/retroboxmodem-project/tree/f31f52056dde093a1ab2c5677215b7932a0c0481) — README, notice and image assets; no source tree.

### Existing local hardware and BBS analyses

- [`docs/lantronix-uclinux-deep-dive-2026-10-08.md`](lantronix-uclinux-deep-dive-2026-10-08.md) — XPort Pro model distinction, ColdFire/µClinux environment, resource and flash-layout research, with its own source list.
- [`docs/xport-bbs-deployment.md`](xport-bbs-deployment.md) — local Python demo's observed raw/Telnet transport paths and XPort Modem Emulation deployment notes.
- [`docs/xport-pro-synchronet-fit.md`](xport-pro-synchronet-fit.md) — why Synchronet does not fit/run unchanged on the target.
- [`docs/bbs-abandonware-coldfire-port.md`](bbs-abandonware-coldfire-port.md) and [`docs/java-bbs-coldfire-survey.md`](java-bbs-coldfire-survey.md) — prior ColdFire/BBS feasibility notes.
- [`tools/bbs/telnetbbs.py`](../tools/bbs/telnetbbs.py) — the local candidate described above; it remains a Python host prototype, not a ColdFire port.
