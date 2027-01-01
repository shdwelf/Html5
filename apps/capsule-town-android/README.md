# Capsule Town Android Client

Android client for [Capsule Town](https://capsule.town), a Gemini hosting and browsing network.

## Features

- **Gemini Client**: Native TLS connection to Gemini capsules with TOFU (Trust On First Use) certificate pinning.
- **Capsule Packaging**: Create, validate, and package capsules into `.tar.gz` with `.capsuleignore` filtering.
- **Deployment**: Background publishing via WorkManager and the Capsule Town REST API.
- **Gemtext Rendering**: Fast, native Compose rendering of Gemtext documents.
- **Offline First**: Offline storage for pins, settings, and local capsule workspaces.

## Build and Test

```sh
./gradlew testDebugUnitTest
./gradlew assembleDebug
```
