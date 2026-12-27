# Signal Lab: receive-only HTML5 SDR workbench

## Run it

```sh
npm ci --ignore-scripts
npm run build:sdr
npm run serve:sdr
```

Open the port-4258 preview. The dedicated server binds `0.0.0.0`, accepts preview hosts for ordinary app assets, serves **only eight named public app files**, and has no directory listing or repository-file route. No upstream receiver is contacted at startup. No CDN, tracking, microphone permission, database, browser storage or cloud upload is used. Captures and passphrases are volatile; a browser/OS can still swap or retain memory.

The original app is `apps/sdr-workbench/`; the exact generated static copy is `public/network-apps/sdr-workbench/`. It is in the **opt-in network catalog**, not the approved 40/68 offline Android volumes. The offline inventory now has 108 approved public apps; Signal Lab remains excluded from those volumes. Static and Android copies have demo/local-file/capture features, **not an embedded backend**. They explicitly report that live input is unavailable.

## Working features and hard limits

- Three deterministic, original synthetic I/Q scenes; no fixture is called a public broadcast.
- Raw signed CS8, signed CS16LE and normalized CF32LE **interleaved I, Q** imports. Enter the actual original rate and center frequency; raw bytes do not contain them. Files: ≤16 MB and ≤2,000,000 complex samples.
- Hann-windowed, coherent-gain-corrected, frequency-shifted complex FFT; 512/1024/2048 bins; waterfall; relative dBFS. **Not calibrated dBm or receiver performance measurements.**
- Local offset-tuned AM envelope monitor, explicit audio opt-in, low playback gain, startup fade/limiter. Linear audio-only resampling is a monitor convenience, not a precision demodulator or new RF bandwidth. No FM/SSB decoder is advertised.
- Bounded 262,144-complex-sample memory ring and six snapshots maximum. A long file can be replayed, but **Save buffer** exports only the ring's latest samples, not necessarily the whole input file. Pausing the display does not stop a connected receiver.
- Original `VirtualHackRF` software API: `startRx`, `ingest`, `read`, `stopRx`, `getDeviceInfo`. `startTx` throws. This is an **I/Q file adapter**, not `libhackrf` ABI, USB-device emulation, RF hardware, firmware execution or a QEMU machine.
- CS8 `.sigmf-data` plus matching `.sigmf-meta`, retaining the actual source rate and supplied center. Quantization clipping is disclosed. A 12 kS/s source stays 12 kS/s; it does not satisfy HackRF hardware's 2–20 MS/s rate constraints. Re-exporting float/16-bit data as 8-bit is lossy.

## Authorized live KiwiSDR

Configure only a receiver you own or have permission to automate. Do not occupy public receiver slots merely to test this UI. The sandbox's network allowlist is unchanged; this relay **does not provide an egress/CORS bypass**. No public receiver is preconfigured or independently accepted by the synthetic tests.

```sh
# Example structure ONLY: replace the reserved example hostname yourself.
SDR_RECEIVERS='[{"id":"owned-hf","label":"My permitted HF receiver","url":"wss://owned-receiver.example/"}]' \
PORT=4258 npm run serve:sdr
```

This implementation accepts **publicly routable** targets only. LAN/private/loopback/link-local/metadata/documentation addresses, mapped IPv4, credentials in URLs and redirects are denied. DNS answers are validated and pinned to the connection to prevent rebinding. An owned LAN receiver can instead be recorded with its authorized local tooling and imported as a file; private-network proxying is intentionally not exposed here.

The browser uses relative `/api/sdr/config` and same-origin `/api/sdr/kiwi` WebSockets, never browser-facing `localhost`. The owner allowlist lives on the server, not in a client-supplied target URL. Upgrade requires a first-party Origin, random process-lifetime token, fixed subprotocol and explicit permission checkbox. With a reverse proxy that rewrites Host, set **one exact** `SDR_PUBLIC_ORIGIN=https://your-preview-host` (no trailing slash); do not use `*` or trust arbitrary forwarded headers. Terminate TLS at the trusted proxy. Public deployments should additionally require owner authentication and rate-limit untrusted clients; the built-in consent checkbox is not legal verification or end-user identity.

At most two relay sessions globally and one per configured receiver; 20-second negotiation timeout; five-minute maximum receive session; bounded messages (64 KiB upstream, 1 KiB browser), 200 packets/second, backpressure cutoff. Browser commands are never relayed. The protocol client sends a fixed public-auth/IQ/AGC/keepalive sequence. It refuses password-required/busy receivers rather than bypassing access limits.

The pinned kiwiclient audit establishes the ordinary `/<timestamp>/SND` framing: 3-byte tag, 7-byte flags/LE sequence/BE RSSI header, 10-byte IQ GPS header, then signed 16-bit **big-endian** complex components. Only uncompressed IQ with the stereo flag is accepted; compressed/mono audio, camping/little-endian mode, frequency-offset receivers and midstream rate changes fail closed. The advertised sample rate—not an assumed hardware rate—must arrive before I/Q is accepted. This is a deliberately limited adapter, not certification of every KiwiSDR version or a universal WebSDR API. Receiver-reported RSSI is labeled separately from local dBFS.

## Local capture encryption

Web Crypto AES-256-GCM, fresh random 16-byte salt and 12-byte nonce per export, PBKDF2-HMAC-SHA-256 with 250,000 iterations, 128-bit authentication tag. Use a unique, strong **12–256-character** passphrase; this is not an audited password manager and weak phrases remain vulnerable to offline guessing. The app clears the input after use and never persists it. Lost passphrases are unrecoverable.

`.sdriq` envelope: ASCII `SDRIQ01\n`, little-endian 32-bit header length, bounded JSON header (≤4096 bytes), ciphertext plus tag. The exact header bytes are authenticated as additional data. **Sample bytes are encrypted; frequency, source and format metadata remain visible in that authenticated header.** Maximum plaintext: 4,000,000 bytes. Unsupported KDF/cipher/iteration/header/length values fail before costly work; tampering or a wrong passphrase fails authentication. CS8/SigMF downloads are plaintext. Decryption is explicit local-file selection only.

This feature encrypts **captures**, not firmware, over-the-air protocols or a Ghidra database. Ghidra itself does not encrypt anything. No encryption key extraction or radio decryption is claimed. A compromised host/browser can replace the JavaScript; use a trusted local checkout for sensitive data.

## Reproducible firmware research

`research-pins.json` identifies the official HackRF `v2026.01.3` release and its resolved commit, 17 source-file hashes, the exact Ghidra build, a fixed full Temurin JDK archive and a fixed QEMU source revision. No guessed or “hacked ROM” is selected. Official public HackRF firmware is not NXP's manufacturer mask ROM.

`hackrf-static-analysis.yml` runs on this branch's reviewed firmware-tool changes or explicit dispatch. It:

1. Runs **synthetic/adversarial verifier controls**, never counted as native analysis.
2. Downloads the fixed official archive, checks exact bytes and SHA-256, and reads one regular `firmware-bin/hackrf_one_usb.bin` member without extracting paths/links.
3. Verifies all pinned source files and the complete pinned QEMU filename inventory. Captures the runner's **actual installed** `qemu-system-arm --version` and `-machine help`; this binary's version is recorded, not misrepresented as a build of the audited source pin.
4. Downloads the exact full **Temurin 21.0.13+9 JDK**, checks size/SHA-256 and bounded archive paths/types/links, and proves an original Java 21 compile → JAR → runtime roundtrip. JRE-only, missing compiler, wrong build/vendor or 32-bit runtime cannot substitute. See [`java-dependency-source-review.md`](../../docs/java-dependency-source-review.md) for Zulu/OpenJDK/SDK-manager distinctions.
5. Downloads and checksum-gates official Ghidra 12.1.4, then performs real static raw import as `ARM:LE:32:Cortex`, base **0**, Thumb vector seeding, disassembly and bounded decompilation. The source's ROM-to-RAM linker and `CREG_M4MEMMAP` remap justify the shadow VMA; physical SRAM/SPI addresses are not guessed import bases.
6. Independently rechecks the JDK evidence and the original archive, selected binary, source inputs, architecture, version, reset-vector target, ≥100 instructions and successful reset-handler decompilation before writing `hackrf-static-analysis/1`. Report creation alone or headless exit zero is not sufficient.

Until these workflow files reach the default branch, invoke them through the already-registered carrier: `gh workflow run document-workshop-review.yml --ref arena/74f27a74-html5 -f sdr_workbench_lab=true`. This explicitly runs both branch-local reusable SDR workflows; it is not a GEE installation retry. Add `-f sdr_lab_target=browser` or `-f sdr_lab_target=firmware` for a targeted check. `-f sdr_previous_run=46942437322` instead performs only bounded readback of that known prior run, not another analysis.

Reports and logs are CI artifacts for seven days, not committed SDKs/firmware or public RF captures. **Native CI 46942437322 succeeded**: 11,212 instructions, 357 functions and 12 completed decompilations including reset. That older run used a rolling JDK 21 selector. **Follow-up 46947359281 also succeeded with the exact Temurin 21.0.13+9 archive, compiler/JAR/runtime gate and real Ghidra analysis**; its independent browser job passed all six scenarios (7/7 TAP tests). Diagnostic-only 46947919236 recovered the original reports and version fields. The local environment still lacks Java/Ghidra/QEMU and cannot retrieve GitHub's redirected release-asset host. Staged workflows, successful diagnostic readback and local synthetic controls are not new native acceptance. See the source-review dossier for exact run/job identities and limitations.

The raw flat M4 view intentionally does not reconstruct every RAM section, embedded M0 image, CPLD data region or dynamic memory alias. Crypto string/constant/entropy indicators are leads, not proof of encryption, algorithm use/absence or recoverable keys. No firmware is executed. See `docs/sdr-workbench-source-review.md` for conclusions and unfinished backlog.

## Checks

```sh
npm run check:sdr
npm run test:sdr
node --test tests/html5-offline-launcher.test.mjs tests/html5-offline-volumes.test.mjs
```

Browser evidence (ignored): `.cache/sdr-workbench/browser/receipt.json`, per-invocation `run-*/` screenshots/downloads, and CI `chromium.tap` plus `controls.log`. CI prepares the existing ignored/locked desktop companions before its 55 complete catalog regression tests, rather than depending on an already-prepared checkout. Latest browser/catalog acceptance: [46957121409](https://github.com/shdwelf/Html5/actions/runs/46957121409), with all six scenarios / 7 TAP tests and 26 Python controls passed. The malformed-import test awaits the new parse outcome, not a stale error CSS class. A `/2` receipt records explicit running/passed/failed state and six scenario outcomes; file/receipt presence alone is not success. Those tests exercise actual Chromium DSP, offline file import, AM playback, real downloads, AES-GCM roundtrip/tamper refusal, memory limits and a **local synthetic Kiwi WebSocket fixture**. They do not establish a public receiver connection, USB compatibility, RF performance, Ghidra completion, or a functioning HackRF QEMU VM.
