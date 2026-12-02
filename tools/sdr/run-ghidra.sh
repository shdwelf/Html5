#!/usr/bin/env bash
# Only the checksum-gated official release prepared by firmware_lab.py.
set -euo pipefail
if [ "$#" -ne 1 ]; then echo 'Usage: GHIDRA_HOME=... JAVA_HOME=... tools/sdr/run-ghidra.sh prepared-lab-root' >&2; exit 2; fi
lab="$(realpath "$1")"
root="$(cd "$(dirname "$0")/../.." && pwd)"
: "${GHIDRA_HOME:?Set to checksum-verified official Ghidra 12.1.4}"
: "${JAVA_HOME:?JDK 21 required}"
"$JAVA_HOME/bin/javac" -version 2>&1 | grep -E '^javac 21\.'
grep -qx 'application.version=12.1.4' "$GHIDRA_HOME/Ghidra/application.properties"
test -x "$GHIDRA_HOME/support/analyzeHeadless"
test -f "$lab/reports/firmware-inventory.json"
test ! -e "$lab/reports/hackrf-one.ghidra.json"
python3 - "$lab" <<'PY'
import hashlib,json,pathlib,sys
root=pathlib.Path(sys.argv[1]);inv=json.loads((root/'reports/firmware-inventory.json').read_text());data=(root/'inputs/hackrf_one_usb.bin').read_bytes()
assert inv['release']['archiveChecksumVerified'] is True
assert hashlib.sha256(data).hexdigest()==inv['sha256'] and len(data)==inv['bytes']
PY
projects="$(mktemp -d /tmp/hackrf-static-XXXXXX)"
trap 'rm -rf -- "$projects"' EXIT
export PATH="$JAVA_HOME/bin:$PATH"
"$JAVA_HOME/bin/java" -version > "$lab/reports/java-version.txt" 2>&1
# Linker + libopencm3 pre_main source show .text VMA=0 and hardware shadow
# remapping. Do NOT load the raw image at physical SRAM or SPI-flash addresses.
# This flat static view does not model either remapping or the embedded M0.
timeout 18m "$GHIDRA_HOME/support/analyzeHeadless" "$projects" 'HackRFStatic' \
  -import "$lab/inputs/hackrf_one_usb.bin" -loader BinaryLoader \
  -loader-baseAddr 0x0 -processor ARM:LE:32:Cortex -cspec default \
  -analysisTimeoutPerFile 600 -max-cpu 2 \
  -scriptPath "$root/tools/ghidra_scripts" \
  -preScript HackRFFirmwarePrepare.java \
  -postScript HackRFFirmwareReport.java "$lab/reports" \
  -deleteProject > "$lab/reports/headless.log" 2>&1
# Headless may exit zero after a script error. Native report verification is
# mandatory and independent of process exit status.
test -s "$lab/reports/hackrf-one.ghidra.json"
python3 "$root/tools/sdr/firmware_lab.py" verify --root "$lab"
