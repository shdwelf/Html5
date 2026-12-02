#!/usr/bin/env bash
# Diagnose the upstream root status check against a harmless non-root sleep.
# This does NOT build/install/start Fusion and cannot satisfy installation gates.
set -euo pipefail
readonly base=ubuntu:16.04@sha256:1f1a2d56de1d604801a9671f301190704c25d604a416f59e03c04f5c6ffee0d6
readonly output=.cache/earthenterprise/runtime-probe
mkdir -p "$output"
[[ ! -e $output/probe.log ]] || { echo 'Preserve earlier probe evidence separately.' >&2; exit 1; }
# Read-only base, no external network, host mounts, ports or added SYS_ADMIN.
# SYS_PTRACE is tried only in the second disposable comparison container;
# the actual GEE installation configuration is not changed by this probe.
probe=$(cat <<'BASH'
set -euo pipefail
[[ $EUID == 0 && -f /.dockerenv && $(ls /sys/class/net) == lo ]]
readonly pidfile=/tmp/known-sleep.pid
start-stop-daemon --start --pidfile "$pidfile" --make-pidfile \
  --group nogroup --chuid nobody --background --no-close --startas /bin/sleep -- 60
pid=''
cleanup() { if [[ $pid =~ ^[1-9][0-9]*$ ]]; then kill "$pid" 2>/dev/null || true; fi; }
trap cleanup EXIT
same_uid=''
for attempt in {1..30}; do
  if [[ -s $pidfile ]]; then
    pid=$(cat "$pidfile")
    [[ $pid =~ ^[1-9][0-9]*$ ]] || exit 1
    same_uid=$(su -s /bin/sh nobody -c "readlink /proc/$pid/exe" 2>/dev/null) || true
    [[ $same_uid == /bin/sleep ]] && break
  fi
  sleep .1
done
[[ $same_uid == /bin/sleep ]] # Prove the non-root process actually exec'd.
kill -0 "$pid"
root_rc=0
root_link=$(readlink "/proc/$pid/exe" 2>/tmp/readlink-error) || root_rc=$?
printf 'scope=harmless non-root sleep; no GEE installation\n'
printf 'pid=%s\nprocessExists=true\nsameUidExecutable=%s\nrootReadlinkExit=%s\nrootExecutable=%s\n' "$pid" "$same_uid" "$root_rc" "$root_link"
printf 'rootReadlinkStderr='; head -c 300 /tmp/readlink-error; echo
grep -E '^(Name|State|Uid|Gid):' "/proc/$pid/status"
grep -E '^Cap(Eff|Bnd):' /proc/self/status
BASH
)
for mode in baseline proc-read-comparison; do
  caps=(--cap-add DAC_READ_SEARCH)
  [[ $mode == baseline ]] || caps+=(--cap-add SYS_PTRACE)
  {
    printf '\ncomparison=%s\n' "$mode"
    timeout 60 docker run --rm --network none --read-only \
      --memory 128m --pids-limit 32 --tmpfs /tmp:rw,nosuid,nodev,noexec,size=1048576 \
      "${caps[@]}" --entrypoint /bin/bash "$base" -c "$probe"
  } 2>&1 | tee -a "$output/probe.log"
done
python3 - "$output/probe.log" <<'PY'
from pathlib import Path
import sys
text=Path(sys.argv[1]).read_text()
for index in range(0,len(text),2800):
    chunk=text[index:index+2800].replace('%','%25').replace('\r','%0D').replace('\n','%0A')
    print('::notice title=Open GEE runtime permission probe::'+chunk)
PY
