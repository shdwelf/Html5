# Java dependency review: Temurin, Zulu, OpenJDK, JRE and SDK managers

Review cutoff: **2026-11-17**. This is a dependency/provenance decision, not a
claim that every named runtime is installed or that a VM has booted.

## Decision

Use **one full 64-bit JDK 21** for the pinned Ghidra 12.1.4 static lab. Temurin
and Zulu are alternative OpenJDK distributions, not libraries that must be
installed together. A JRE-only package does not provide the `javac` compiler
required by the runner. The HTML5 SDR app itself is JavaScript and does not
require Java in the user's browser.

The release-specific [Ghidra GettingStarted requirements](https://github.com/NationalSecurityAgency/ghidra/blob/Ghidra_12.1.4_build/GhidraDocs/GettingStarted.md#software)
explicitly require Java 21 64-bit **Runtime and Development Kit**, and list
Adoptium Temurin among the free LTS providers. This is the controlling
requirement, rather than a similarly named repository or a generic Java search
result. Java does not replace Ghidra's native decompiler, QEMU board models or
Open GEE's older Qt/C++/Python dependencies.

## GitHub and vendor source checks

| User term | Reviewed official source | Role and result |
|---|---|---|
| “termurin” | [adoptium/temurin21-binaries](https://github.com/adoptium/temurin21-binaries), [adoptium/temurin-build](https://github.com/adoptium/temurin-build) | Interpreted as **Eclipse Temurin**. The former publishes JDK/JRE binary releases; the latter contains build scripts. The fixed Linux x64 **JDK** asset below is selected. |
| Zulu | [Azul vendor container instructions](https://docs.azul.com/core/install/linux-ca-docker), [AzulSystems/azul-zulu-images](https://github.com/AzulSystems/azul-zulu-images/tree/6d21ed444168e08093066501b66bb1fb5d9111b7) | Azul's own docs identify this actual GitHub source repository. Its separate [JDK](https://github.com/AzulSystems/azul-zulu-images/blob/6d21ed444168e08093066501b66bb1fb5d9111b7/21/jdk/debian/Dockerfile) and [JRE](https://github.com/AzulSystems/azul-zulu-images/blob/6d21ed444168e08093066501b66bb1fb5d9111b7/21/jre/debian/Dockerfile) recipes install different packages. Suitable alternative to evaluate as a full JDK; **not installed or proven by the Temurin result**. The guessed `AzulSystems/zulu-openjdk` repository was a 404, not an adopted dependency. |
| OpenJDK | [openjdk/jdk21u at 31ccbe42…](https://github.com/openjdk/jdk21u/tree/31ccbe42fb0dcfbfbaf5d8248f7d17bdd2a90324), especially its README/build instructions | Official Java 21 update source. The README distinguishes the update-development and rampdown repositories. Checking out source is not installing a JDK binary. No independent local source build claimed. |
| OpenJRE / JRE | [Pinned setup-java input definition](https://github.com/actions/setup-java/blob/b6effb05e454b25005698d916606bdc6ffcbf961/action.yml), Temurin release packages and the Zulu recipes above | `jdk` and `jre` are explicit different package choices. No separate trusted Java distribution was established merely from an `OpenJRE`-named GitHub search result. Do not install unrelated repositories with that name. |
| “opensdk” | Exact requested project not identified. [SDKMAN CLI at 5dbdea51…](https://github.com/sdkman/sdkman-cli/tree/5dbdea513a043658ab185ddf6de27a508a3486dc) was inspected only as a possible *category* of tool. | SDKMAN's README says it manages parallel SDK versions; it is not itself a JDK and is **not evidence that OpenSDK means SDKMAN**. No manager or unrelated OpenSDK package was installed. An owner/repository URL is needed to resolve the exact term. |

The exact [setup-java Zulu installer](https://github.com/actions/setup-java/blob/b6effb05e454b25005698d916606bdc6ffcbf961/src/distributions/zulu/installer.ts)
constructs requests to `api.azul.com/metadata/v1/zulu/packages/`, explicitly
selecting OS, architecture, JDK/JRE, release status and JavaFX/CRaC options.
Vendor metadata was checked with JavaFX and CRaC disabled. A metadata response
or mutable Docker tag is not a verified downloaded archive, a signed image or
a completed Zulu execution test. We did not run a vendor install script or a
`curl | bash` SDK-manager bootstrap.

## Exact selected JDK pin

Source: [official Temurin release `jdk-21.0.13+9`](https://github.com/adoptium/temurin21-binaries/releases/tag/jdk-21.0.13%2B9),
published `2026-10-22T08:58:06Z`.

- Distribution/package: Eclipse Temurin, **JDK**, HotSpot, Linux x64.
- Runtime build: `21.0.13+9`; Java version: `21.0.13`.
- Asset: `OpenJDK21U-jdk_x64_linux_hotspot_21.0.13_9.tar.gz`.
- GitHub asset ID: `665757550`; archive size: **207,858,352 bytes**.
- Release-channel SHA-256: `d7f5d5cf865a2902b70ff549b97586a7d3f234e016f041ab447ea740c7d66d1c`.
- Expected archive root: `jdk-21.0.13+9`; runtime vendor: `Eclipse Adoptium`.

The release-list API was **not chronological**: older entries appeared first.
We inspected tags/publication dates instead of treating the first item as
newest. The response also exposed `jdk-21.0.13.1+2` with a publication date of
2026-11-18, beyond this review cutoff; it was not chosen as the new pin. The
prior successful native job used a rolling `21` selector and reported
Temurin `21.0.13.1+2`; that observation remains part of that historical run,
not evidence that the newly pinned archive has been executed.

## Installation and evidence gates

Machine-readable pin: [`tools/sdr/research-pins.json`](../tools/sdr/research-pins.json).
Installer: [`tools/sdr/jdk.py`](../tools/sdr/jdk.py).

```sh
# On a Linux x64 host allowed to download the official release asset:
python3 tools/sdr/jdk.py \
  --destination .cache/sdr-toolchains/temurin-21.0.13+9 \
  --receipt .cache/sdr-toolchains/jdk-dependency.json
export JAVA_HOME="$PWD/.cache/sdr-toolchains/temurin-21.0.13+9"
```

The installer refuses to replace an existing JDK. It streams a bounded download,
requires the exact byte count **and** SHA-256 before extraction, bounds expanded
size/member count and validates paths/types/links, then uses a private temporary
directory. It checks executable `java`, `javac`, `jar` and `jlink`, compiles an
**original** Java 21 control, packages it into a JAR and executes that class.
The class reports the actual vendor, runtime build, architecture/64-bit model
and availability of the standard AES-GCM API. It does not decrypt radio traffic
or process private input. Temporary compile artifacts and the archive are not
committed.

Only successful actual execution writes `signal-lab-jdk/1`. The static-firmware
verifier separately requires matching pin, compiler/runtime and full-JDK
receipt fields; a JRE, wrong build, missing compile roundtrip or stale receipt
cannot substitute. Archive SHA-256 is an integrity pin obtained from the same
upstream release channel, **not an independent GPG-signature or reproducible-build
audit**. The asset's signature/sidecar being listed is not signature verification.

## Actual acceptance of the selected pin

[CI 46947359281](https://github.com/shdwelf/Html5/actions/runs/46947359281),
head `6527acf4cbe2ee1cfae53a140f642a82b69d0c14`, **succeeded**. Native job
**143699262364** passed the exact archive checksum/extraction, original
compiler/JAR/runtime control and subsequent real Ghidra import/decompilation/
independent verification. Its recovered receipt explicitly records
Temurin `21.0.13+9`, the SHA-256 above and
`compilerJarRuntimeRoundtrip: true`; actual `java -version` reports a 64-bit
Temurin `21.0.13+9-LTS` VM. The browser job in that run also passed.

Diagnostic-only [46947919236](https://github.com/shdwelf/Html5/actions/runs/46947919236)
read the original artifact back and exposed its bounded receipt, version and
reset-decompiler excerpt. It did not perform another installation/analysis.
Native artifact **15643356146** is 74,508 bytes, digest
`sha256:eacdf830e9366d302471883ff72de379d7a6a7a2f10551d34ed035a81a76547d`;
that is the report-artifact digest, **not** the JDK archive hash.

The sandbox still cannot access the redirected release-asset download host
and has no local Java executable; the actual acceptance above is remote CI,
not a claimed local install. It does not validate Zulu or resolve OpenSDK,
and does not establish Fusion startup, firmware execution or a working VM.
See [SDR source review](sdr-workbench-source-review.md),
[continued VM-source backlog](virtualization-backlog-source-review.md) and
[Open GEE lab](../tools/earthenterprise/README.md) for their independent gates.
