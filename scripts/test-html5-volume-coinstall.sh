#!/usr/bin/env bash
# Public source apps only. Run inside apps/html5-offline-launcher on CI emulator.
# This adds a gate; it does not replace/relax any of the five existing phases.
set -euo pipefail
mkdir -p app/build
exec > >(tee app/build/android-webview-volume-coinstall.log) 2>&1
output=app/build/outputs/androidTest-results/connected/debug/flavors/volume2
receipt=app/build/instrumentation-reports/volume2-catalog
# Clear before any install can fail; stale XML is not this gate's result.
rm -rf "$output" "$receipt"
for profile in public volume2; do
  apk="app/build/outputs/apk/$profile/debug/app-$profile-debug.apk"
  test -s "$apk"
  printf 'Co-install: installing %s APK on the CI emulator\n' "$profile"
  timeout --kill-after=5s 45s adb install -r --no-streaming "$apk"
done
for package in org.arena.html5launcher org.arena.html5launcher.volume2; do
  path="$(timeout --kill-after=2s 10s adb shell pm path "$package")"
  [[ "$path" == package:* ]]
  printf 'Independently installed package: %s\n' "$package"
done
# No microphone runtime-permission rule or game/recovery fixtures are run here.
code=0
timeout --kill-after=10s 3m ./gradlew --no-daemon --max-workers=1 \
  '-Dorg.gradle.jvmargs=-Xmx1024m -Dfile.encoding=UTF-8' --stacktrace \
  :app:connectedVolume2DebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=org.arena.html5launcher.VolumeCatalogSmokeTest \
  -Pandroid.testInstrumentationRunnerArguments.timeout_msec=120000 || code=$?
if [[ -d "$output" ]]; then
  mkdir -p "$receipt"
  cp -R "$output/." "$receipt/"
fi
printf 'Volume 2 catalog Gradle exit=%s\n' "$code"
if [[ "$code" != 0 ]]; then exit "$code"; fi
python3 - <<'PY'
from pathlib import Path
import xml.etree.ElementTree as ET
cases = {}
for path in Path('app/build/instrumentation-reports/volume2-catalog').rglob('*.xml'):
    for case in ET.parse(path).getroot().iter('testcase'):
        name = case.get('classname', '') + '.' + case.get('name', '')
        if any(case.find(tag) is not None for tag in ('failure', 'error', 'skipped')):
            raise SystemExit('Volume 2 native test failed/skipped')
        if name in cases:
            raise SystemExit('Duplicate Volume 2 native test result')
        cases[name] = True
expected = {'org.arena.html5launcher.VolumeCatalogSmokeTest.' + name for name in (
    'independentPackageContainsOnlyOfflineVolumeTwo', 'volumeCatalogSearchAndPackagedMapEntrypointOpen')}
if set(cases) != expected:
    raise SystemExit('Require both actual Volume 2 native test results, no missing/duplicate identities')
print('Both apps co-installed; Volume 2 native catalog: 2 passed, zero failed/skipped.')
PY
