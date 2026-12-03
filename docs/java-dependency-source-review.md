# Java dependency review: Temurin, Oracle OpenJDK, Zulu, JRE and SDK managers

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
| Oracle / “Oracle opensdk” | [Oracle OpenJDK archive](https://jdk.java.net/archive/) and the official [oracle-actions/setup-java snapshot](https://github.com/oracle-actions/setup-java/tree/3d80f9ff211bfa4c166224792719dab41379dbf1) | Qualified interpretation as Oracle’s **OpenJDK Java SDK**, not an identified independent OpenSDK project. Archived GPL Java 21 compatibility lane tested separately below; does not replace Temurin. |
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
not a claimed local install. It does not validate Zulu or identify an unrelated OpenSDK project,
and does not establish Fusion startup, firmware execution or a working VM.
The separate Oracle OpenJDK compatibility trial below does not relabel that
Temurin evidence or change the default.
See [SDR source review](sdr-workbench-source-review.md),
[continued VM-source backlog](virtualization-backlog-source-review.md) and
[Open GEE lab](../tools/earthenterprise/README.md) for their independent gates.


## Oracle OpenJDK compatibility trial — actual execution, isolated and optional

The request “Oracle opensdk” is interpreted **explicitly and provisionally** as
Oracle's **OpenJDK Java SDK**. No distinct official product/repository called
Oracle OpenSDK was established. The official action snapshot above is
`3d80f9ff211bfa4c166224792719dab41379dbf1`, dated 2026-11-17, rather than a later
discovery snapshot. It distinguishes Oracle JDK and Oracle OpenJDK.

Selected pin: [`tools/java-dependencies/oracle-openjdk.json`](../tools/java-dependencies/oracle-openjdk.json).

- **Oracle OpenJDK 21.0.2+13**, Linux x64 **full JDK**; runtime vendor Oracle Corporation.
- [Fixed official GPL archive](https://download.java.net/java/GA/jdk21.0.2/f2283984656d49d69e91c558476027ac/13/GPL/openjdk-21.0.2_linux-x64_bin.tar.gz),
  actually measured **203,616,881 bytes**, SHA-256
  `a2def047a73941e01a73739f92755f86b895811afb1f91243db214cff5bdac3f`.
- License: **GPL-2.0-only WITH Classpath-exception-2.0**. This is **not** a
  substitute for accepting a different Oracle JDK product's license.
- Source tag [`jdk-21.0.2-ga`](https://github.com/openjdk/jdk21u/commit/375769c6986866210a0f36aad580e3ac8e9eb068)
  resolves to `375769c6986866210a0f36aad580e3ac8e9eb068`; that identifies source,
  not a reproduced binary build.
- **Archived, unmaintained, compatibility-only. Not a security upgrade or a
  production recommendation.** The [official archive](https://jdk.java.net/archive/)
  warns old builds do not receive current security fixes. Oracle JDK 21.0.13+
  has different OTN terms per the [Oracle JDK FAQ](https://www.oracle.com/java/technologies/javase/jdk-faqs.html);
  no restricted Oracle JDK, credentials or license terms were silently substituted.

Actual [run **47083668278**](https://github.com/shdwelf/Html5/actions/runs/47083668278),
head **`061c086828681c81deb048200bd3de28dedf9db1`**, passed all three ordered
jobs: adversarial controls → **Oracle 144174147368** → DSL static backlog.
The original completed job's host-verified `oracle-openjdk-compatibility/1`
receipt was recovered in full from numbered Checks annotations and matched to
that exact head/run. The small [retained Oracle receipt](research/oracle-47083668278-receipt.json)
and [independent provenance index](research/oracle-dsl-47083668278-evidence.json)
keep that result reproducible to inspect without the private download-error logs.
Returned CI timestamps were checked for relative order only; they are later
than the source-review cutoff, not an attestation of the user's current date.
It reports:

- Actual original Java compilation → JAR packaging → runtime control,
  `21.0.2+13-58`, Oracle Corporation, amd64 / 64-bit and AES-GCM API available.
- **Real Ghidra 12.1.4** import/disassembly/decompilation of the repository's
  **original 49-byte CC0 synthetic DOS MZ**, SHA-256
  `35ff0d98f100f951e95b5a4961426f1d7bec7e97504efa28198d6bbd74ae4fcb`:
  **8 instructions, 2 functions, 1 completed sampled decompilation**.
  JSON completion metadata is checked against the separate native `.c` output;
  it is not the different HackRF script's embedded-code schema.
- Host-inspected Docker: **network none, user 1001:1001, read-only root and four
  read-only input binds, one writable report bind, no capabilities, no
  privileged mode, no host PID namespace or published ports**, with bounded
  CPU/memory/PIDs. Acquisition finishes before the old JDK executes offline.
- `defaultTemurinReplaced`, `productionRecommended`, `firmwareExecuted`,
  `newFusionInstallation` and `vmBootTested` all **false**.

The first attempt [47083012235](https://github.com/shdwelf/Html5/actions/runs/47083012235)
failed at archive-layout validation **before Java execution** and correctly
skipped DSL. The shared validator still requires an explicit archive root for
Temurin by default; Oracle alone opts into an implicit root directory while
retaining exact-root membership, required tools, traversal/link/type and
expanded-size bounds. The failed attempt is not counted as acceptance.

The original report artifact **15706354014**, 17,429 compressed bytes, has
GitHub-reported digest
`sha256:86b9e78f19899029fc654eabc5c0849cd2f7e92a18e4f8c86c49604d9eb5b575`.
Full artifact download was unavailable in this sandbox, so that outer ZIP digest
was **not independently rehashed locally**. The complete original-job receipt
and source/job identities were recovered; raw staging/inspection/native report
inputs were retained in the CI artifact. SHA-256 from the upstream archive
sidecar is an integrity pin, not an independent signature or safety audit.

Reproduce on a disposable Linux x64 CI host with Docker and official archive
access; the driver requires fresh destinations and original CI identity:

```sh
bash tools/java-dependencies/run-lab.sh "$RUNNER_TEMP/oracle-sdk-lab"
python3 -m unittest discover -s tests -p test_oracle_java_lab.py -v
```

The ordered workflow is
[`.github/workflows/oracle-java-vm-backlog.yml`](../.github/workflows/oracle-java-vm-backlog.yml).
It never installs this archived JDK as the workstation/browser default and
never tests phone firmware. The independent Temurin static-analysis workflow
also succeeded at this code head in
[47083667781](https://github.com/shdwelf/Html5/actions/runs/47083667781).
