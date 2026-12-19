# Xena Decoder for Android

An offline Android utility that accepts **Xena `.xena` files only** and unwraps
their `binary-object` XML/Base64 payload to the original bytes. It deliberately
rejects `.GL`, `.EXE`, and other raw inputs.

## Use

1. Install the CI-built `xena.apk` and open **Xena Decoder**.
2. Choose an individual `.xena` wrapper with the system picker. ZIP bundles (for
   example, a Drive archive containing many Xena wrappers) are not accepted as
   decoder input; open the archive separately and select a `.xena` member.
3. The app streams the Base64 payload into temporary app cache and shows the
   recovered name, byte count, and SHA-256.
4. Tap **Save decoded bytes…** and select an export destination.

This only unwraps the Xena container. Xena Base64 is not encryption or proof of
authenticity. The app never executes the recovered content.

## Privacy and safety

- No Android permissions, including INTERNET or broad storage access.
- Files are selected and exported only through the Storage Access Framework.
  A cloud-backed file provider may sync selected content independently.
- The app stages data temporarily in cache and attempts cleanup on replacement
  or destruction; OS process termination may bypass cleanup. This is not secure
erasure.
- XML DTDs/external entities are disabled. Input and output sizes are bounded.

## Build and test

The `Xena Decoder Android APK` workflow tests the streaming decoder, assembles
and lints the debug APK, enforces the 100,000,000-byte APK ceiling, and uploads
`xena.apk` with its SHA-256 receipt as a 30-day CI artifact.

```bash
cd apps/xena-decoder-android
./gradlew testDebugUnitTest assembleDebug lintDebug
mkdir -p ../../build
cp app/build/outputs/apk/debug/app-debug.apk ../../build/xena.apk
```
