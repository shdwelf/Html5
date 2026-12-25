# Xena Decoder for Android

An offline Android utility that accepts individual Xena `.xena` wrappers or a
ZIP bundle containing `.xena` members, then unwraps the selected
`binary-object` XML/Base64 payload to its original bytes. It deliberately
rejects raw `.GL`, `.EXE`, and other non-Xena inputs.

## Use

1. Install the CI-built `xena.apk` and open **Xena Decoder**.
2. Choose either an individual `.xena` wrapper or a ZIP bundle with the system
   picker. For a bundle, the app validates and indexes the `.xena` members,
   offers a searchable list with paths, byte sizes, and Store/Deflate methods,
   then decodes only the wrapper you select. Other member types (including raw
   `.GL` and `.EXE`) are not offered as Xena inputs.
3. Store (ZIP method 0) and Deflate (method 8) bundles are supported. ZIP
   archives with encryption or other compression methods are rejected. The app
   does not support ACE archives or apply Luby Transform parity.
4. The selected Xena payload is streamed through temporary app-cache files;
   the app shows the recovered name, byte count, and SHA-256.
5. Tap **Save decoded bytes…** and select an export destination.

This only unwraps the Xena container. Xena Base64 is not encryption or proof of
authenticity. The app never executes recovered content.

## Privacy and safety

- No Android permissions, including INTERNET or broad storage access.
- Files are selected and exported only through the Storage Access Framework.
  A cloud-backed file provider may sync selected content independently.
- ZIP members are streamed to temporary app cache and never extracted to shared
  storage. Cache cleanup is attempted on replacement or destruction; OS process
  termination may bypass cleanup. This is not secure erasure.
- XML DTDs/external entities are disabled. ZIP paths are validated, duplicate
  and case-colliding names are rejected, and archive/member/count/aggregate
  expanded-size limits are enforced. The Java ZIP reader validates CRCs.

## Build and test

The `Xena Decoder Android APK` workflow tests the Xena parser and ZIP bundle
reader, assembles and lints the debug APK, enforces the 100,000,000-byte APK
ceiling, and uploads `xena.apk` with its SHA-256 receipt as a 30-day CI artifact.

```bash
cd apps/xena-decoder-android
./gradlew testDebugUnitTest assembleDebug lintDebug
mkdir -p ../../build
cp app/build/outputs/apk/debug/app-debug.apk ../../build/xena.apk
```
