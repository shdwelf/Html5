# FOUR CORNERS Calculator Port · standalone HTML5 app

The browser app in this directory is a staged copy of the existing calculator-port interface, driven by `js/four-corners-core.js`, which is generated from the integer-only C core in `four-corners-calc/core/` by the repository's `calc/tools/c2js.py` converter. The UI, generated core, CSS, TI device profiles, icon and local Webxdc shim are all served from this app directory; it does not fetch remote assets.

Build and run all checks from the repository root:

```sh
npm run build:four-corners-calculator
npm run test:four-corners-calculator
```

The test command runs the 47 host-core checks, C-versus-generated-JavaScript differential comparisons (80 lines for each of TI-83, TI-89 and TI-92), calculator-container self-tests, exact staged-asset checks and a real Chromium smoke test. The browser test exercises the rendered LCD, device selection, screen selection and pause/resume controls.

This package is a workspace app, not an additional reviewed public catalog or offline-volume entry. Its relief remains the source app's curated IDW field, not a DEM; the display is a browser rendering of calculator frames, not a real device or emulator certification. Device toolchains remain separate and are not claimed as installed or run.
