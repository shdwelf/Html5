# Xena Decoder for Android

An offline Android utility for unwrapping Xena `binary-object` XML packages and
statically extracting protected GRASP 4.00d GL libraries from an EXE-bound
presentation or standalone `.GL` file.

## Use

1. Install the CI-built `app-debug.apk` and open **Xena Decoder**.
2. Choose a `.xena` wrapper, an EXE, or a `.GL` file with the system picker.
3. For a Xena wrapper, the app streams the Base64 `binary-object` payload to a
   temporary cache file and shows its name, byte count, and SHA-256. Tap
   **Save decoded bytes…** to choose an export destination.
4. If the decoded bytes contain a structurally valid GRASP library, tap
   **Extract GRASP library to ZIP**. The ZIP contains the recovered members and
   a `MANIFEST.json` with each SHA-256, library offset, key word, and cipher
   description. Tap **Save GRASP ZIP…** to export it.
5. If the source bytes match the pinned `SNEAKERS.EXE` digest, the app checks all
   224 extracted member hashes against the committed preservation manifest
   before it makes the ZIP available. Other inputs receive computed hashes but
   are not described as externally authenticated.

For the repository's pinned wrapper, expected values are MZ source SHA-256
`d5738c9a4050d69ca205a03229dad1616d681fbc9312859be3e629f4b3905961`, library
offset `121997` (`0x1dc8d`), key word `0xec70`, and 224 length-consistent
members. The decoder recreates the GRASPRT xorshift31-derived inverse byte table
and applies it to each member; it does not run DOS code or open the recovered
files.

## Privacy and safety

- The APK requests **no Android permissions** (including INTERNET and broad
  storage). A document is read or written only after the user chooses it in the
  system Storage Access Framework picker.
- Input and outputs are staged temporarily in the app's cache. The app attempts
  to remove them when replaced or destroyed; OS process termination may bypass
  cleanup. This is not secure erasure.
- A cloud-backed document provider may sync a file independently; choose an
  on-device destination for local-only export.
- XML DTDs and external entities are disabled. Input and decoded output have
  bounded sizes; decoded ZIP member names are checked against path traversal.
- Xena Base64 is a preservation wrapper, **not encryption or authenticity**.
  Only the exact pinned Sneakers EXE receives manifest-based member verification.

## Build and test

The `Xena Decoder Android APK` workflow runs the streaming Xena parser tests,
reconstructs and digest-checks the committed 224-member Sneakers sample,
assembles and lints the debug APK, enforces the repository's 100,000,000-byte
APK ceiling, renames the deliverable to `xena.apk`, and uploads it with a SHA-256
receipt as the 30-day `xena-decoder-debug-apk` CI artifact.

With Android SDK platform 34 and JDK 17 installed:

```bash
cd apps/xena-decoder-android
./gradlew testDebugUnitTest assembleDebug lintDebug
mkdir -p ../../build
cp app/build/outputs/apk/debug/app-debug.apk ../../build/xena.apk
```
