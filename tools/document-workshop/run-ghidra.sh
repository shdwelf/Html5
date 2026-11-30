#!/usr/bin/env bash
# Static import of ONE authorized local executable, never an archive or URL.
set -euo pipefail
if [ "$#" -ne 4 ] || [ "$1" != '--authorized-local-file' ]; then
  echo 'Usage: GHIDRA_HOME=/path/to/pinned/ghidra JAVA_HOME=/path/to/jdk21 bash tools/document-workshop/run-ghidra.sh --authorized-local-file input.exe expected-sha256 reports-directory' >&2
  exit 2
fi
input="$(realpath "$2")"
expected="$3"
output="$(realpath -m "$4")"
[[ "$expected" =~ ^[a-f0-9]{64}$ ]]
test -f "$input"
test "$(stat -c %s "$input")" -le 8388608
# Licensing and possession must have been checked by the caller; the flag is
# an explicit acknowledgement, NOT a claim that a public URL grants rights.
printf '%s  %s\n' "$expected" "$input" | sha256sum --check --strict
: "${GHIDRA_HOME:?Set GHIDRA_HOME to an integrity-verified official Ghidra 12.1.4 installation}"
: "${JAVA_HOME:?A JDK is required, not just a JRE}"
test -x "$JAVA_HOME/bin/java"
test -x "$JAVA_HOME/bin/javac"
"$JAVA_HOME/bin/javac" -version 2>&1 | grep -E '^javac 21\.'
grep -qx 'application.version=12.1.4' "$GHIDRA_HOME/Ghidra/application.properties"
test -x "$GHIDRA_HOME/support/analyzeHeadless"
export PATH="$JAVA_HOME/bin:$PATH"
root="$(cd "$(dirname "$0")/../.." && pwd)"
mkdir -p "$output"
if [ -n "$(find "$output" -maxdepth 1 -mindepth 1 -print -quit)" ]; then
  echo 'Reports directory must be new or empty; refusing stale native evidence.' >&2
  exit 2
fi
# Ghidra rejects project paths with ANY dot-prefixed component, including
# .cache. Keep only the disposable, mode-700 project under a non-hidden /tmp
# path; reports may remain in the ignored workspace cache. Never retain the DB.
projects="$(mktemp -d /tmp/html5-ghidra-XXXXXX)"
trap 'rm -rf -- "$projects"' EXIT
"$JAVA_HOME/bin/java" -version > "$output/java-version.txt" 2>&1
# Do not force a 16-bit language onto a DOS extender/LE/PE payload. Ghidra's
# selected native loader/language is recorded in the JSON and must be reviewed.
timeout 10m "$GHIDRA_HOME/support/analyzeHeadless" "$projects" 'AuthorizedStatic' \
  -import "$input" -analysisTimeoutPerFile 300 -max-cpu 2 \
  -scriptPath "$root/tools/ghidra_scripts" \
  -postScript GenericProgramReport.java "$output" \
  -postScript CryptoInventory.java "$output/crypto-names.txt" \
  -deleteProject > "$output/headless.log" 2>&1
python3 - "$output" "$expected" <<'PY'
import json, pathlib, sys
reports=list(pathlib.Path(sys.argv[1]).glob('*.ghidra.json'))
if len(reports) != 1:
    raise SystemExit('Expected one completed Ghidra report; read headless.log')
d=json.loads(reports[0].read_text())
if d['sha256'] != sys.argv[2] or d['instructions'] < 1 or not d['decompilations'] or not any(x['completed'] for x in d['decompilations']):
    raise SystemExit('Ghidra report failed digest/disassembly/decompilation checks')
print(json.dumps({'program':d['program'],'language':d['language'],'format':d['executableFormat'],'instructions':d['instructions'],'functions':d['functions'],'completedDecompilations':sum(x['completed'] for x in d['decompilations']),'scope':'static only; name/signature hits are not proof of cryptography'},indent=2))
PY
