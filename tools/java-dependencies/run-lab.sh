#!/usr/bin/env bash
# Networked acquisition is separate from all archived-JDK/native execution.
set -euo pipefail
if [ "$#" -ne 1 ]; then echo 'Usage: tools/java-dependencies/run-lab.sh fresh-temporary-lab-root' >&2; exit 2; fi
root="$(cd "$(dirname "$0")/../.." && pwd)"
lab="$(realpath -m "$1")"
: "${GITHUB_SHA:?Require original CI commit identity}"
: "${GITHUB_RUN_ID:?Require original CI workflow run identity}"
[[ "$GITHUB_SHA" =~ ^[a-f0-9]{40}$ && "$GITHUB_RUN_ID" =~ ^[0-9]{1,20}$ ]]
test "$(id -u)" -gt 0
test ! -e "$lab"
mkdir -p "$lab/inputs" "$lab/reports"
python3 "$root/tools/java-dependencies/oracle.py" stage --home "$lab/oracle-jdk" --stage "$lab/inputs/oracle-stage.json"
python3 "$root/tools/document-workshop/make-ghidra-control.py" --output "$lab/inputs/control.exe"
# Reuse the reviewed official Ghidra release, not a custom fork or moving tag.
python3 - "$root" "$lab" <<'PY'
import hashlib,json,pathlib,sys,urllib.request
root,lab=map(pathlib.Path,sys.argv[1:]);pin=json.loads((root/'tools/sdr/research-pins.json').read_text())['ghidra']
url=f"https://github.com/NationalSecurityAgency/ghidra/releases/download/{pin['tag']}/{pin['asset']}"
archive=lab/'ghidra.zip';count=0;digest=hashlib.sha256()
with urllib.request.urlopen(url,timeout=120) as response,archive.open('xb') as stream:
    while chunk:=response.read(1024*1024):
        count+=len(chunk)
        if count>pin['bytes']:raise ValueError('Ghidra archive exceeds exact pin')
        digest.update(chunk);stream.write(chunk)
if count!=pin['bytes'] or digest.hexdigest()!=pin['sha256']:raise ValueError('Ghidra exact size/SHA-256 mismatch')
PY
unzip -q "$lab/ghidra.zip" -d "$lab"
rm -- "$lab/ghidra.zip"
docker build --tag oracle-openjdk-compatibility-harness --file "$root/tools/java-dependencies/lab.Dockerfile" "$root/tools/java-dependencies"
container="oracle-openjdk-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT:-1}"
cleanup() { docker rm -f "$container" >/dev/null 2>&1 || true; }
trap cleanup EXIT
# No root, egress, host PIDs/devices/ports, added capabilities or writable inputs.
docker create --name "$container" --network none --cap-drop ALL \
  --security-opt no-new-privileges:true --read-only --user "$(id -u):$(id -g)" \
  --memory 4g --cpus 2 --pids-limit 256 \
  --tmpfs /tmp:rw,nosuid,nodev,size=1024m,mode=1777 \
  --mount "type=bind,src=$root,dst=/src,readonly" \
  --mount "type=bind,src=$lab/oracle-jdk,dst=/opt/oracle-jdk,readonly" \
  --mount "type=bind,src=$lab/ghidra_12.1.4_PUBLIC,dst=/opt/ghidra,readonly" \
  --mount "type=bind,src=$lab/inputs,dst=/input,readonly" \
  --mount "type=bind,src=$lab/reports,dst=/reports" \
  --env JAVA_HOME=/opt/oracle-jdk --env GHIDRA_HOME=/opt/ghidra \
  oracle-openjdk-compatibility-harness bash -euo pipefail -c '
    python3 tools/java-dependencies/oracle.py probe --home /opt/oracle-jdk --stage /input/oracle-stage.json --receipt /reports/jdk-dependency.json
    export HOME=/tmp/oracle-sdk-home
    mkdir -p "$HOME"
    export JAVA_TOOL_OPTIONS="-Duser.home=$HOME"
    bash tools/document-workshop/run-ghidra.sh --authorized-local-file /input/control.exe 35ff0d98f100f951e95b5a4961426f1d7bec7e97504efa28198d6bbd74ae4fcb /reports/ghidra
  '
docker start "$container" >/dev/null
status="$(docker wait "$container")"
docker logs "$container" > "$lab/reports/container-console.log" 2>&1
docker inspect "$container" > "$lab/container-inspect.json"
# Preserve original raw verifier inputs after the container exits, not by the
# archived JDK process. No environment secrets or binary archives are included.
mkdir "$lab/reports/verification-inputs"
cp -- "$lab/inputs/oracle-stage.json" "$lab/reports/verification-inputs/oracle-stage.json"
cp -- "$lab/container-inspect.json" "$lab/reports/verification-inputs/container-inspect.json"
printf '%s\n' "$status" > "$lab/reports/verification-inputs/container-exit.txt"
# The host verifier checks the original exit, complete evidence and isolation;
# a Java/Ghidra log, staging success or Docker exit alone cannot issue a receipt.
python3 "$root/tools/java-dependencies/oracle.py" verify --reports "$lab/reports" \
  --stage "$lab/inputs/oracle-stage.json" --inspect "$lab/container-inspect.json" \
  --head "$GITHUB_SHA" --run "$GITHUB_RUN_ID" --exit-code "$status"
