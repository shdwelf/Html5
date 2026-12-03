#!/usr/bin/env bash
# CI emulator only. Preserve every independent gate and its original deadline.
# A failed icon/co-install gate must stay red, but cannot suppress the five
# original WebView phases or erase the evidence needed to diagnose that failure.
set -uo pipefail
mkdir -p app/build || exit 1
log=app/build/android-webview-orchestration.log
: > "$log"
: > app/build/android-webview-setup-logcat.log
adb logcat -v threadtime -T 1 > app/build/android-webview-setup-logcat.log 2>&1 &
logcat_pid=$!
finish() {
  kill "$logcat_pid" 2>/dev/null || true
  wait "$logcat_pid" 2>/dev/null || true
}
trap finish EXIT

status=0
run_gate() {
  local label="$1" script="$2" code=0
  printf '=== smoke %s ===\n' "$label" | tee -a "$log"
  bash "../../scripts/$script" || code=$?
  printf '=== smoke %s exit=%s ===\n' "$label" "$code" | tee -a "$log"
  if [[ "$code" != 0 ]]; then status=1; fi
}
run_gate network-icons test-html5-network-icons.sh
run_gate volume-coinstall test-html5-volume-coinstall.sh
run_gate webview test-html5-android-webview.sh
exit "$status"
