# gpub reader (Android)

Offline Android app containing the self-contained **Gempub (`.gpub`) reader**
(`tools/gpub-reader/`) and a native **EPUB → Gempub converter**. The reader view
packages one trusted asset — `gpub-reader.html`, generated deterministically by
`tools/gpub-reader/build-gpub-reader.mjs` with a hash-pinned
Content-Security-Policy — and renders it in a locked-down WebView.

## Posture

- **No manifest permissions.** No INTERNET, broad storage, location,
  microphone, or account access. `usesCleartextTraffic=false`,
  `allowBackup=false`.
- **All WebView navigation is blocked** (both `shouldOverrideUrlLoading`
  variants); the reader page routes internally by hash links.
- **No JavaScript bridges** (`addJavascriptInterface`), no DOM storage, and no
  content-provider or cross-file URL access in the WebView.
- The reader opens individual `.gpub` books or ZIP bundles containing `.gpub`
  books through the **Storage Access Framework** file chooser
  (`ACTION_GET_CONTENT`, local-only), delivered as read-only bytes to the page.
  ZIP bundles are validated locally and present a book chooser; reading state
  is not persisted.
- The converter is a separate native activity. It reads an EPUB and optional
  metadata sidecar selected through the system file picker, converts locally,
  and writes only when the user picks an export destination. It does not execute
  EPUB content or use a network connection.
- The converter stages selected inputs and its `.gpub` output temporarily in
  app cache. It attempts cleanup on replacement/destruction; OS process
  termination may bypass cleanup. This is not secure erasure. A cloud-backed
  provider may sync a selected document independently.
- Reading order follows the Gempub index link order; the reader renders images
  already present in Gempub archive members.

## EPUB → Gempub conversion

Tap **Convert EPUB to .gpub** above the reader, choose an `.epub`, then convert.
The converter checks for a root `metadata.txt` inside the EPUB. You may also
choose a separate `metadata.txt` sidecar; its fields override matching embedded
fields. If neither is present, title, author, language, license, and version
come from the EPUB OPF. The metadata editor accepts Gempub `key: value` lines
(title, author, language, license, version, and extension keys); editor values
override the sidecar, embedded, and OPF values. This lets you author metadata
when the source has no metadata file. The produced `.gpub` always includes its
required `metadata.txt`, along with `book/index.gmi`, converted chapter gemtext,
and an OPF cover when available and within the reader's member-size bound.
Choose standard ZIP **Deflate** (default), **Store** (uncompressed), or **LZMA**
(method 14) output. The offline reader accepts all three. LZMA can improve
text-heavy compression, but some third-party readers do not support it; Deflate
or Store remain the compatibility options. The output can be saved to a local or
cloud-backed destination using Android's save picker. The app bundles the
public-domain 7-Zip LZMA SDK Java encoder and an MIT-licensed browser decoder;
see `THIRD_PARTY_NOTICES.md`.

The command-line converter supports the same metadata resolution:

```bash
python3 tools/epub2gpub.py book.epub --out book.gpub
python3 tools/epub2gpub.py book.epub --metadata metadata.txt --out book.gpub
python3 tools/epub2gpub.py book.epub --compression store --out book-stored.gpub
python3 tools/epub2gpub.py book.epub --compression lzma --out book-lzma.gpub
```

An embedded archive-root `metadata.txt` is discovered automatically. External
sidecar keys override embedded values; OPF fields fill any missing metadata.
When no input metadata file exists, OPF data is used and a fresh `metadata.txt`
is still generated in the output Gempub.

## Building

The APK is built in CI (`.github/workflows/gpub-reader-apk.yml`): reader and
Python converter suites run, Android EPUB-converter tests validate embedded,
external, absent, and unsafe metadata cases plus ZIP-LZMA method-14 round trips,
Android source controls run, then
the reader asset is generated, `assembleDebug` + `lintDebug` run, and the
100 MB APK ceiling and SHA-256 provenance are enforced. The debug APK is
uploaded as a workflow artifact for review/sideloading.

Local equivalent (needs an Android SDK and JDK 17):

```bash
node tools/gpub-reader/build-gpub-reader.mjs
mkdir -p apps/gpub-reader-android/app/build/generated/gpub-assets
cp build/gpub-reader/gpub-reader.html apps/gpub-reader-android/app/build/generated/gpub-assets/
cd apps/gpub-reader-android
./gradlew testDebugUnitTest assembleDebug lintDebug
```

## Reading a book

1. Install the debug APK (sideload; it is CI-signed with the debug key for
   review, not a release identity).
2. Copy `.gpub` files or a ZIP bundle of `.gpub` books to the device (for
   example over USB or a file provider).
3. Tap **Open a .gpub or ZIP bundle** and select the file. For a bundle, choose
   one listed title; then read its TOC, chapters, cover, and included images
   offline.
