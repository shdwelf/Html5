#!/usr/bin/env bash
# Additional network icon gate; does not alter any original native phase/deadline.
set -euo pipefail
mkdir -p app/build
exec > >(tee app/build/android-webview-network-icons.log) 2>&1
output=app/build/outputs/androidTest-results/connected/debug/flavors/network
receipt=app/build/instrumentation-reports/network-icons
rm -rf "$output" "$receipt"
code=0
timeout --kill-after=10s 90s ./gradlew --no-daemon --max-workers=1 \
  '-Dorg.gradle.jvmargs=-Xmx1024m -Dfile.encoding=UTF-8' --stacktrace \
  :app:connectedNetworkDebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=org.arena.html5launcher.NetworkIconSmokeTest \
  -Pandroid.testInstrumentationRunnerArguments.timeout_msec=45000 || code=$?
# Keep actual failing XML too; copying a report cannot turn a nonzero run green.
if [[ -d "$output" ]]; then
  mkdir -p "$receipt"
  cp -R "$output/." "$receipt/"
fi
printf 'Network icon Gradle exit=%s\n' "$code"
if [[ "$code" != 0 ]]; then exit "$code"; fi
python3 - <<'PY'
from pathlib import Path
import xml.etree.ElementTree as ET
expected = 'org.arena.html5launcher.NetworkIconSmokeTest.everyAliasedIconServesOriginalPngAtItsOriginalAppOrigin'
cases = []
for path in Path('app/build/instrumentation-reports/network-icons').rglob('*.xml'):
    for case in ET.parse(path).getroot().iter('testcase'):
        if any(case.find(tag) is not None for tag in ('failure', 'error', 'skipped')):
            raise SystemExit('Network icon native test failed/skipped')
        cases.append(case.get('classname', '') + '.' + case.get('name', ''))
if cases != [expected]:
    raise SystemExit('Require the actual network PNG alias native result, no missing/duplicate case')
print('Network PNG aliases: actual Android streams, original URLs and decoding passed.')
PY
