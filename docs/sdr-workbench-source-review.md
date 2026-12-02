# Signal Lab — source review, acceptance boundaries and remaining work

## Result and acceptance matrix

The deliverable is a working HTML5 receive-only workbench, not merely a search report. Run `npm run serve:sdr` after the locked dependencies are installed; use the port-4258 live preview. Build and configuration instructions: [`tools/sdr/README.md`](../tools/sdr/README.md).

| Request / boundary | Implemented or established | Not established |
|---|---|---|
| HTML5 SDR application | Original local I/Q scenes/import, complex FFT/waterfall, AM monitor, bounded capture/replay, actual CS8/SigMF downloads | Calibrated RF performance, full GNU Radio feature parity |
| KiwiSDR data source | Source-checked IQ protocol client, same-origin owner-allowlisted relay, actual end-to-end **synthetic Kiwi WebSocket fixture** tests | A permitted public receiver is not preconfigured or independently connected |
| “Virtual HackRF” | Explicit receive-only software sample adapter with HackRF-style signed 8-bit interleaved file layout | libhackrf ABI/USB-device emulation, physical-rate compatibility, RF transmit, firmware execution |
| WebSDR instead of a chipset | A source providing genuine complex I/Q can supply a software stream | Demodulated WebSDR audio cannot reconstruct discarded RF quadrature/bandwidth |
| HackRF ROM → QEMU | Official MCU firmware architecture/memory-map audit and pinned QEMU source inventory | No functioning HackRF QEMU board, booted VM or fake `.bin`→QCOW2 “conversion” |
| Ghidra / encryption investigation | **Actual successful CI static analysis**: 11,212 instructions, 357 functions, 12 completed decompilations including reset; pinned official firmware and Ghidra | No firmware execution, recovered keys, radio-protocol decryption, emulated hardware or proof of crypto absence. The new exact JDK pin still needs its own actual run |
| Encryption | Working browser AES-256-GCM authenticated capture vault; real browser→Node roundtrip, bad-password and tamper controls | Ghidra does not encrypt firmware. Firmware encryption/secure boot is a separate, unspecified objective |
| Backlog | GEE installation monitored independently; VM-source provenance corrections continued | Do not skip install → successful evidence → PR → merge. Persistent GEE/DSL/Antsle/Buscador VM acceptance is not replaced by this app |

Evidence is deliberately separated: 17 SDR Node tests, 19 launcher/volume regression tests, six real Chromium scenarios, and **synthetic/adversarial** firmware/JDK/readback controls. Actual native and browser CI outcomes are recorded below; synthetic controls are not native or RF evidence. Browser files and screenshots live under ignored `.cache/sdr-workbench/browser/`; no public RF recording, firmware, SDK or VM image is committed.

## Source selection and reproducible pins

The manifest [`research-pins.json`](../tools/sdr/research-pins.json) records exact bytes/SHA-256 for 17 reviewed files. References are version/commit pinned, not default-branch snapshots mislabeled “latest.” GitHub release SHA-256 is an integrity gate from the upstream release channel, not an independent vendor-signature audit.

- **Official HackRF `v2026.01.3`**, resolved commit [`1cfe7dfe98d333450217d50e3f3a1ad0702e000f`](https://github.com/greatscottgadgets/hackrf/tree/1cfe7dfe98d333450217d50e3f3a1ad0702e000f), release [`hackrf-2026.01.3.tar.xz`](https://github.com/greatscottgadgets/hackrf/releases/tag/v2026.01.3), 25,945,024 bytes, SHA-256 `d2b76a1115d9b4df648c29efb2f3c8e80009b7cf9a8adf37abbfdba72101b086`. Selected member: `firmware-bin/hackrf_one_usb.bin`. The local redirected download failed under the sandbox network policy, but CI run **46942437322** subsequently completed the actual checksum-gated download and static analysis. The selected binary hash is `1d5f36c702677bc47086403c8e8c8a650d47d892a3c791e2dc9a7fa2bab1d72b`.
- **kiwiclient**, commit [`4eb733e6b6147f7fbeb97ced64cdac029b202d18`](https://github.com/jks-prv/kiwiclient/tree/4eb733e6b6147f7fbeb97ced64cdac029b202d18), especially [`kiwi/client.py`](https://github.com/jks-prv/kiwiclient/blob/4eb733e6b6147f7fbeb97ced64cdac029b202d18/kiwi/client.py) and [`kiwirecorder.py`](https://github.com/jks-prv/kiwiclient/blob/4eb733e6b6147f7fbeb97ced64cdac029b202d18/kiwirecorder.py). Protocol facts were reimplemented in original JavaScript, not a bundled Python client. The app does not pretend that all modes/API versions are supported.
- **HackRF's actual libopencm3 submodule**, [`mossmann/libopencm3@cfc2f3451486f6f05cc5e05ff6b5308269980fe3`](https://github.com/mossmann/libopencm3/tree/cfc2f3451486f6f05cc5e05ff6b5308269980fe3). The source submodule is `mossmann`, not a guessed Great Scott Gadgets repository. Its ROM-to-RAM linker and `vector_chipset.c` establish the hardware shadow remap used by this firmware build.
- **QEMU `v10.1.0`**, commit [`f8b2f64e2336a28bf0d50b6ef8a7d8c013e9bcf3`](https://github.com/qemu/qemu/tree/f8b2f64e2336a28bf0d50b6ef8a7d8c013e9bcf3). The complete non-truncated tree contained 11,315 entries; no filename matched `hackrf`/`lpc43`. Reviewed [`hw/arm/meson.build`](https://github.com/qemu/qemu/blob/f8b2f64e2336a28bf0d50b6ef8a7d8c013e9bcf3/hw/arm/meson.build), ARM default configuration and [`mps2.c`](https://github.com/qemu/qemu/blob/f8b2f64e2336a28bf0d50b6ef8a7d8c013e9bcf3/hw/arm/mps2.c). The Cortex-M4 `mps2-an386` is a different board, not an LPC4320 substitute. This is a scoped source audit, not a proof about all later/custom emulators. CI separately records the actual installed QEMU version/machine list; it does not claim that distro binary was built from this pin.
- **Official Ghidra 12.1.4**, [`Ghidra_12.1.4_build`](https://github.com/NationalSecurityAgency/ghidra/releases/tag/Ghidra_12.1.4_build), 569,649,598 bytes, SHA-256 `ddac49f903da9d5bac833e5cc79395098b9c33cfd3279be5f31bd00387d2d4db`. Its own ARM language definition confirms `ARM:LE:32:Cortex` and default compiler ID. Native Java/Ghidra are not installed locally; the isolated Actions job actually ran this Ghidra build with JDK 21. [Java dependency review](java-dependency-source-review.md) now selects a fixed full Temurin JDK archive instead of a rolling major-version selector; its new acceptance is separate.

### Ordinary Kiwi IQ packet

Byte offsets include the three-byte tag:

| Offset | Field | Encoding |
|---|---|---|
| 0 | `SND` | 3 ASCII bytes |
| 3 | flags | `0x08` stereo, `0x10` compressed, `0x02` ADC overflow; camping `0x80` unsupported |
| 4 | sequence | uint32 little-endian, rollover-aware gap tracking |
| 8 | S-meter | uint16 big-endian; receiver-reported `0.1 × value − 127` dBm |
| 10 | GPS solution status + reserved | two bytes |
| 12 | GPS seconds | uint32 little-endian |
| 16 | GPS nanoseconds | uint32 little-endian |
| 20 | I, Q, I, Q… | int16 **big-endian**, normalized by 32768 |

The parser rejects truncated pairs, compressed/mono data, camping and oversize frames. `MSG` handling negotiates the **advertised** sample rate, fixed `mod=iq` passband and no compression. The public auth path never attempts admin/password/time-limit bypasses or receiver redirects. Unsupported frequency-offset receivers fail rather than assigning misleading frequency metadata. AGC is enabled as in the reference client's default receive setup; normalized samples are not raw ADC voltage measurements.

A Kiwi's tunable HF coverage is not the instantaneous bandwidth of its individual IQ channel. Sample representation compatibility does not create a 2–20 MS/s HackRF stream, and resampling cannot restore spectrum that the remote receiver did not deliver. See [official HackRF One specifications](https://hackrf.readthedocs.io/en/latest/hackrf_one.html), the pinned host `hackrf_transfer.c`, and the [WebSDR FAQ](https://www.websdr.org/faq.html). The latter describes browser audio/external decoders, not a universal documented raw-IQ endpoint. No undocumented WebSDR audio scraping is used.

## What the firmware source actually establishes

`firmware/hackrf-common.cmake` selects **LPC4320** for HackRF One, separately compiles Cortex-M4 and Cortex-M0 code, and combines images through linker scripts. This is an MCU application and peripheral stack, not an x86/ARM Linux disk. The public update binary is also not the manufacturer's internal mask-ROM dump.

Important linker regions:

| Region | Address / size | Static-analysis significance |
|---|---|---|
| `rom` shadow `.text` VMA | `0x00000000`, 1 MiB span | Correct raw **static** import base, validated against reset vector |
| `ram_local1` | `0x10000000`, 96 KiB | M4 code copy destination; hardware remapping preserves shadow addresses |
| `ram_local2` | `0x10080000`, 32 KiB | Data/BSS/stack region; linker stack top reserves 32 bytes |
| `ram_sleep` | `0x10088000`, 8 KiB | Separate region, not a generic PC memory map |
| `rom_flash` linker copy alias | `0x80000000`, 1 MiB | Source-defined copy address, not a guessed Ghidra load base |
| M0/shared/USB | `0x20000000` / `0x20007000` / `0x20008000` | Different core/shared state and streaming buffers |

The pinned libopencm3 `pre_main` copies `.text` then writes `CREG_M4MEMMAP` to change the shadow to RAM. HackRF `main` copies the embedded M0 image before disabling SPIFI, initializes clocks, power, mixer and pins, wakes M0, and loads/verifies CPLD state. `sgpio_m0.s` and USB handlers are material parts of streaming behavior. A CPU model alone does not supply any of those device semantics.

A real QEMU implementation would require at least the LPC43xx core/memory/remap model, M4/M0 communication, interrupt/clock/timer/DMA/SGPIO behavior, USB control/bulk/vendor requests, flash boot/update paths, and a defined RF/CPLD/sample injection model. USB passthrough to a **physical** HackRF is a different task. A user-space libhackrf-compatible receive shim could be another route, but it is not implemented by naming a JS class `VirtualHackRF`. No ISO/QCOW2 wrapping is offered as a substitute.

## Ghidra and encryption: separate questions

The workflow [`hackrf-static-analysis.yml`](../.github/workflows/hackrf-static-analysis.yml) uses only the official checksum-gated image. It seeds Thumb entries from valid vectors, performs real headless disassembly/decompilation and verifies the reset handler and input hash independently. Raw printable crypto strings, a small set of known constants and byte entropy are reported as **indicators**; their presence can be incidental data and their absence cannot establish absence of cryptography. The static flat M4 view also contains embedded non-M4/data bytes and does not reconstruct every relocation/alias or analyze the embedded M0 as an independently mapped program.

The actual successful report establishes that specific static-analysis procedure, not safe firmware, broken encryption, recoverable keys, secure-boot compatibility, a working VM or RF performance. The separate Web Crypto capture-vault implementation has genuine authenticated encryption tests. Metadata is authenticated but visible; CS8/SigMF exports are plaintext. The user's phrase “Ghidra encryption it” remains technically ambiguous; no unrequested firmware security format or secret key is invented.

## Actual CI readback and browser follow-up

- [46942437322](https://github.com/shdwelf/Html5/actions/runs/46942437322), head `2f51ebefd194d779e121615d1923665b67bea001`: **native job 143680560470 succeeded**, while the independent browser job failed. Native receipt recovered through diagnostic-only [46944269932](https://github.com/shdwelf/Html5/actions/runs/46944269932) and [46945675394](https://github.com/shdwelf/Html5/actions/runs/46945675394): Ghidra **12.1.4**, **11,212 instructions**, **357 functions**, **12 completed decompilations**, actual reset address **`0x80d0`**. The reset decompiler output includes initialized-data copy and zero-initialization loops; a bounded excerpt was inspected, not all functions manually audited.
- The same report found **0** printable crypto-string matches and **0** matches for the two specifically tested constant patterns. Whole-image byte entropy was **6.4934 bits/byte**. These narrow negative indicator results do not prove an absence of cryptography, safe firmware, recoverable keys or an encryption break.
- The native job reported Temurin **21.0.13.1+2** under its then-rolling Java 21 selector and actual distro **QEMU 8.2.2**. Neither the audited QEMU source tree nor the installed machine inventory reported a named HackRF/LPC43 match. **No firmware execution, QEMU boot, USB emulation or radio decryption occurred.**
- The earlier browser artifact contained three successful download-kind records, but its legacy receipt had no explicit outcome and its job failed. The historical failure's exact cause could not be recovered from job logs; download presence and Node-action deprecation warnings are not a diagnosis or a pass.
- The harness now creates fresh per-invocation/per-context download directories, requires a new file per export, records all six scenario outcomes and retains TAP/error details even on failure. This prevents old downloads or an unconditional receipt from masquerading as current acceptance.
- [46945670109](https://github.com/shdwelf/Html5/actions/runs/46945670109), head `d7fb798493d2d3bab7812bcd81b91e8e63305dcf`: **browser job 143693143926 succeeded**. Its actual Chromium TAP reports **7 tests passed / 0 failed** (six scenarios plus the parent), and `signal-lab-browser-evidence/2` explicitly reports all six passed with no harness error. It includes local CS16→CS8/SigMF/offline/AM, authenticated capture-vault roundtrip and the **local synthetic** Kiwi relay fixture, not a public receiver.

The fixed JDK archive pin and compiler/JAR/runtime evidence gates were added after those observations. Until their targeted run passes, the older native success must not be relabeled as verification of that newly selected archive. CI artifacts retain public/synthetic reports for seven days; no firmware, SDK or private capture is committed.

## Archive.org and SearXNG: discovery was filtered, not counted as payload proof

- [Archive title query](https://archive.org/advancedsearch.php?q=%28title%3A%22HackRF%22+OR+title%3A%22KiwiSDR%22%29&fl%5B%5D=identifier&fl%5B%5D=title&rows=12&page=1&output=json): 95 matching item records at query time; **not 95 usable SDR endpoints or verified IQ captures**. Only the first page was initially inspected.
- [Full `sdr-with-hackrf-2` metadata](https://archive.org/metadata/sdr-with-hackrf-2): Michael Ossmann's 2014 lesson is a video item, with an 83,168,493-byte MP4, Ogg video/thumbnails and metadata. It is useful learning material, **not an IQ stream or firmware image**. No video payload was downloaded or represented as sampled RF.
- [Full `archlinux_pkg_hackrf` metadata](https://archive.org/metadata/archlinux_pkg_hackrf): old Arch package archives and signature files, not raw RF captures. Some archive classifier labels even call package bytes AAC and produce audio derivatives; format labels alone are not reliable payload identification. No package/signature was downloaded or verified; upstream's fixed official firmware release was selected instead.
- [searx.space](https://searx.space/) is an instance directory, not itself the metasearch query endpoint. [BareSearch's SDR query](https://baresearch.org/search?q=HackRF+KiwiSDR+IQ+QEMU+firmware&categories=general&language=en) returned no results in the research pass. [LibreSearch's QEMU query](https://libresearch.space/search?q=%22HackRF%22+%22QEMU%22&categories=general&language=en) returned mostly opaque `http://go/v1` destinations and loose matches; these were not followed. [Utilibre's protocol query](https://search.utilibre.org/search?q=KiwiSDR+kiwiclient+IQ+protocol+github&categories=general&language=en) surfaced receiver directories/maps, useful for discovery but not compatibility/permission evidence.
- [Kiwi public directory](https://kiwisdr.com/public/), [Linkfanel map](https://rx.linkfanel.net/) and [Skywave receiver directory](https://rx.skywavelinux.com/) are leads, not an authorization grant. No arbitrary receiver enumeration/slot consumption, AllOrigins/CORS proxy, access-limit bypass or hidden egress mechanism was used.

## Backlog continuation and unchanged gates

- GEE/Fusion actual disposable retry [46935281171](https://github.com/shdwelf/Html5/actions/runs/46935281171), head `3c4ab079175ca0279a21e9d161e6372ae5c4123d`, **failed runtime readiness**, not another compiler error. Its logs show successful native build/tests/installers; daemon tails show startup notices but do not establish continued life. The pinned root-only `gefusion` status check compares `/proc/PID/exe` to `command -v`. Sleep-only [46945670109](https://github.com/shdwelf/Html5/actions/runs/46945670109) demonstrated that the original capabilities prevented root from reading a live non-root executable link and that only `SYS_PTRACE` fixed that comparison. The next actual lab run retains every original status/RPC/HTTP/restart gate and adds daemon-identity snapshots; the exact capability contract is checked, with no network/ports/host mounts/host PID namespace/privileged mode or `SYS_ADMIN`. Actual retry **46946704958** was dispatched at head `f1a2c7ba` and is not yet accepted here. Keep **install → verified successful evidence → PR → merge**; the small probe and diagnostic-only successes are not installations.
- Antsle: current [antMan 4.2 instructions](https://antman4.antsle.com/) require **Ubuntu Server 24.04**, not 26.04. Historical edgeLinux CentOS/Gentoo documentation and the old public antsleOS repo do not establish a current antMan installer image. No destructive installer executed or credentials submitted.
- DSL: the [current DSL download page](https://www.damnsmalllinux.org/2024-download.html) and [Archive metadata](https://archive.org/metadata/dsl-2024) identify the 32-bit antiX-based 2024 RC7 artifacts, distinct from old 50 MB DSL. Metadata/MD5 agreement does not authenticate a downloaded image; no ISO, installed disk or boot-tested QCOW2 is claimed. Converting raw ISO sectors to QCOW2 would not install DSL or establish an independently bootable hard disk.
- Buscador: historical MD5 references remain useful identification leads but cannot prove publisher authenticity; an OVA's internal unsigned manifest is not an independent trust anchor. The historical research document's overclaims were corrected. No OVA acquired, mounted or booted, and current-source alternatives require their own provenance and startup evidence.
- Persistent encrypted/boot-tested GEE QCOW2, real GUI, USGS/MrSID import, database build/publish/readback and measured database sizes remain separate unfulfilled acceptance. This SDR work does not close them.
