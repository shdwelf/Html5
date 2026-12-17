# gpub reader (Android)

Offline Android shell for the self-contained **Gempub (`.gpub`) reader**
(`tools/gpub-reader/`). The APK packages exactly one trusted asset —
`gpub-reader.html`, generated deterministically by
`tools/gpub-reader/build-gpub-reader.mjs` with a hash-pinned
Content-Security-Policy — and renders it in a locked-down WebView.

## Posture

- **No manifest permissions.** No INTERNET, storage, location, microphone, or
  account access. `usesCleartextTraffic=false`, `allowBackup=false`.
- **All WebView navigation is blocked** (both `shouldOverrideUrlLoading`
  variants); the single page routes internally by hash links.
- **No JavaScript bridges** (`addJavascriptInterface`), no DOM storage, no
  content-provider or cross-file URL access.
- Books come in only through the **Storage Access Framework** file chooser
  (`ACTION_GET_CONTENT`, local-only), delivered to the page as read-only
  bytes. Nothing is uploaded, cached, or persisted — state is lost on close.
- Reading order follows the Gempub index link order; photo books render their
  images inline from archive members (blob URLs, `img-src blob: data:`).

## Building

The APK is built in CI (`.github/workflows/gpub-reader-apk.yml`):
control suites run first (reader node tests, converter tests, Android source
controls), then the reader asset is generated, `assembleDebug` + `lintDebug`
run, and the 100 MB APK ceiling and SHA-256 provenance are enforced. The debug
APK is uploaded as a workflow artifact for review/sideloading.

Local equivalent (needs an Android SDK):

```bash
node tools/gpub-reader/build-gpub-reader.mjs
mkdir -p app/build/generated/gpub-assets
cp ../../build/gpub-reader/gpub-reader.html app/build/generated/gpub-assets/
gradle assembleDebug lintDebug
```

The shell has no dependencies beyond the Android platform (no AndroidX), so the
APK stays tiny; books are opened from device storage at runtime.

## Using it

1. Install the debug APK (sideload; it is CI-signed with the debug key for
   review, not a release identity).
2. Copy your `.gpub` files to the device (they are data files — any file
   manager, USB, or a Drive download works).
3. Open the app, tap **Open a .gpub file**, pick a book. TOC, chapter
   navigation, covers, and photo-book pages all work offline.
