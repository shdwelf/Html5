# Android toolchain follow-up: GitHub OpenSDK search, then Temurin, then CI

This follows the requested order: investigate GitHub/OpenSDK options, try a maintained OpenJDK, continue Android validation, and merge only after the current pull-request head passes its checks.

## GitHub search and scope

Bounded GitHub searches for `opensdk`, `opensdk android`, Android SDK projects and tool mirrors were performed using `gh`. Several results are application/service integration SDKs; a matching name is not evidence that a project supplies Android platform 34, build-tools, an emulator or the Android Gradle Plugin. The attempted `WaxMoon/opensdk` README lookup returned 404, so no build capability was inferred from it.

The [thyrlian/AndroidSDK README](https://github.com/thyrlian/AndroidSDK) describes a Docker development-environment recipe around the Android SDK, not an independent drop-in replacement for Android platform/build-tools. Only its bounded README material was reviewed; no container was run. No unknown SDK mirror, root installer, altered framework JAR or permission/recipient bypass was introduced.

## Temurin OpenJDK actually tried

A cached **Eclipse Temurin OpenJDK 21.0.12.1+1** archive was checked against the pinned [official Adoptium GitHub release](https://github.com/adoptium/temurin21-binaries/releases/tag/jdk-21.0.12.1%2B1):

- Asset: `OpenJDK21U-jdk_x64_linux_hotspot_21.0.12.1_1.tar.gz`
- Size: **207,473,347 bytes**
- SHA-256: `ce79869e1307ed8ee1e2baa86a412b1eb5b75d10a01006d788a6f968bcfaee94`
- The actual archive bytes matched the release-asset digest reported by GitHub. This is an integrity comparison, not an independent signing-key audit.

A fresh extraction under ignored `.cache/app-backlog/toolchain/` was used to compile a synthetic Java program with **`javac --release 17`**, then execute it successfully with Temurin. The probe prints `Temurin JDK compile/run, Java 17 target: PASS`. Both `java` and `javac` are present: this is a full **JDK**, not just an OpenJRE. A JRE alone would not provide the compiler needed for this build. A Zulu download was unnecessary after Temurin worked; the older cached Zulu 8 applet toolchain was not substituted for this Android build.

The Java probe establishes local Java compilation/execution only. It is **not** an Android APK, instrumentation, emulator or exact-phone result. Upstream release metadata is not a certified acquisition timestamp.

## Remaining local toolchain boundary

The repository requires Android platform **34**, build-tools **34.0.0**, Android Gradle Plugin **8.5.2** and the SHA-256-pinned Gradle **8.7** wrapper distribution. No Android SDK or Gradle dependency cache is configured in this workspace.

A transfer from the [official Gradle 8.7 GitHub release](https://github.com/gradle/gradle-distributions/releases/tag/v8.7.0) was attempted with a redirect handler that enforces this workspace's allowed download hosts. It stopped **before following** a redirect to the unavailable `release-assets.githubusercontent.com` host. No Gradle ZIP was accepted. The wrapper's expected digest remains `544c35d6bd849ae8a5ed0bcea39ba677dc40f49df7d1835561582da2009b961d`; it was not removed, changed or bypassed.

Finding a working OpenJDK does not supply the missing Android SDK/Gradle artifacts. Local Java success must not be described as a local Android build failure or success: an Android compilation was not reached here.

## Continue through the normal Android CI, then merge

The existing `HTML5 Offline Library — Android debug APK` workflow already selects **Temurin 17**, installs the required genuine Android SDK components and builds public/network/private APKs plus both test APKs. Its freshness gate now binds all six restored runtimes byte-for-byte in public/network APKs, in addition to the existing critical apps. Gradle also tracks the exact reviewed public inventory as an input.

For the six-app batch, the complete-device gate requires **21 actual passing cases**, zero failures/skips and all five phase exits zero: eight public local-file cases, eight network local-file cases, three OpenPGP recovery cases, one audio-policy case and one DOS game-boot case. Each new local-file case exercises all six restored apps, including native topology exports and actual selected-file encrypted re-import for all three research tools. An old 19-case run cannot satisfy this gate.

Use the **current-head PR checks and its Android summary artifacts** for execution status, rather than converting this toolchain note or an older PR's success into a device result. A successful emulator run is still not a physical-device, live-provider or wallet-security certification. No live LAN scan, account login, secret export, school-record access or owner-data operation was part of this toolchain probe. Exact-recipient and ciphertext-only private-upload rules remain unchanged.

The downloaded JDK, synthetic class, upstream metadata and probe/download receipts stay ignored under `.cache/`; none is shipped in the public apps or committed as a large build artifact. This operational report is also excluded from public offline manual bundles.
