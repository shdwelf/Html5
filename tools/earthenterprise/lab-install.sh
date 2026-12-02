#!/usr/bin/env bash
# Runs INSIDE the disposable Ubuntu 16.04 container, never on the host.
set -euo pipefail
umask 022
[[ ${OPEN_GEE_DISPOSABLE_LAB:-} == 1 && $EUID == 0 && -f /.dockerenv ]]
[[ $(hostname -f) == opengee-lab ]]
[[ $(ls /sys/class/net) == lo ]] # --network none, including during installation
source /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 16.04 ]]
[[ ! -e /etc/init.d/gefusion && ! -e /etc/init.d/geserver ]]

readonly evidence=/lab-evidence
readonly source_root=/opt/earthenterprise/earth_enterprise
mkdir -p "$evidence/checks"
: > "$evidence/checks.tsv"
runtime_snapshot() {
  timeout 10 python2.7 /lab/runtime-diagnostics.py "$1" "$evidence/runtime-$1.json"
}
finish() {
  local result=$?
  trap - EXIT
  set +e
  # Observe before stopping: a failed root status can be a proc permission issue.
  runtime_snapshot pre-cleanup > /dev/null 2>&1
  # Cleanup never replaces the original status; no credentials/config archives.
  if [[ -x /etc/init.d/gefusion ]]; then
    /etc/init.d/gefusion stop > "$evidence/cleanup-fusion.log" 2>&1
  fi
  if [[ -x /etc/init.d/geserver ]]; then
    /etc/init.d/geserver stop > "$evidence/cleanup-server.log" 2>&1
  fi
  for log in /opt/google/install/*install*.log /var/opt/google/log/*.log \
             /var/opt/google/pgsql/logs/pg.log /opt/google/gehttpd/logs/error_log; do
    if [[ -f $log ]]; then
      tail -c 131072 "$log" > "$evidence/$(basename "$log").tail.txt"
    fi
  done
  printf '%s\n' "$result" > "$evidence/exit-code.txt"
  exit "$result"
}
trap finish EXIT
check() {
  local name=$1 result=0
  shift
  printf 'Check: %s\n' "$name" > "$evidence/checks/$name.log"
  "$@" >> "$evidence/checks/$name.log" 2>&1 || result=$?
  cat "$evidence/checks/$name.log"
  printf '%s\t%s\n' "$name" "$result" >> "$evidence/checks.tsv"
  return "$result"
}
export PATH="/opt/google/bin:$PATH"
# The upstream installers prompt even for a new install. Provide only their
# documented Continue/No answers, never an unbounded `yes` or patched checks.
cd "$source_root/src/installer"
check install-fusion bash -o pipefail -c "printf 'C\\n' | timeout 300 bash ./install_fusion.sh -nostart"
check install-server bash -o pipefail -c "printf 'C\\nn\\n' | timeout 300 bash ./install_server.sh"
# Rotate the upstream default admin password before starting Apache. The
# disposable random value is stdin-only, not printed, retained, or exported.
check rotate-default-admin bash -o pipefail -c \
  'openssl rand -base64 48 | /opt/google/gehttpd/bin/htpasswd -ci /opt/google/gehttpd/conf.d/.htpasswd geapacheuser'
check asset-root geconfigureassetroot --listvolumes --assetroot /gevol/assets
check installed-users bash -c 'id gefusionuser && id geapacheuser && id gepguser'

wait_ready() {
  local phase=$1 attempt
  for attempt in {1..45}; do
    if /etc/init.d/gefusion status && /etc/init.d/geserver status \
       && curl --fail --silent --show-error --location --max-time 5 \
            http://127.0.0.1/ -o "$evidence/server-home.html"; then
      test -s "$evidence/server-home.html" || return 1
      runtime_snapshot "$phase" || return 1
      return
    fi
    sleep 2
  done
  echo 'Fusion/Server readiness deadline exceeded' >&2
  return 1
}
not_running() {
  if /etc/init.d/gefusion status; then return 1; fi
  if /etc/init.d/geserver status; then return 1; fi
  # An unsuccessful status alone is not sufficient if a daemon was orphaned.
  if pgrep -f '^/opt/google/bin/gesystemmanager([ ]|$)' \
     || pgrep -f '^/opt/google/bin/geresourceprovider([ ]|$)' \
     || pgrep -x gehttpd || pgrep -x postgres; then return 1; fi
}
wait_stopped() {
  local attempt
  # apachectl stop signals asynchronously (upstream restart itself sleeps).
  # Wait for true absence; never hide an orphan, zombie or still-running daemon.
  for attempt in {1..30}; do
    if not_running; then return 0; fi
    sleep 1
  done
  echo 'Fusion/Server shutdown deadline exceeded; residual processes refused' >&2
  return 1
}
check start-server timeout 120 /etc/init.d/geserver start
check start-fusion timeout 120 /etc/init.d/gefusion start
check first-readiness wait_ready first-readiness
# This is a live RPC to the installed Fusion manager as its own non-root user,
# not --help, a build-tree binary, an invented imported asset, or a mock service.
check first-manager-rpc timeout 60 runuser -u gefusionuser -- gequery --reloadconfig
check first-stop-fusion timeout 120 /etc/init.d/gefusion stop
check first-stop-server timeout 120 /etc/init.d/geserver stop
check first-stopped wait_stopped
check restart-server timeout 120 /etc/init.d/geserver start
check restart-fusion timeout 120 /etc/init.d/gefusion start
check second-readiness wait_ready second-readiness
check second-manager-rpc timeout 60 runuser -u gefusionuser -- gequery --reloadconfig
check final-stop-fusion timeout 120 /etc/init.d/gefusion stop
check final-stop-server timeout 120 /etc/init.d/geserver stop
check final-stopped wait_stopped

cp "$source_root/src/NATIVE-REL-x86_64/bin/tests/Output.xml" "$evidence/unit-results.xml"
cp "$source_root/src/NATIVE-REL-x86_64/bin/tests/runner.log" "$evidence/unit-runner.log"
cp "$source_root/src/NATIVE-REL-x86_64/bin/tests/runner-exit.txt" "$evidence/unit-runner-exit.txt"
(cd /opt/earthenterprise && git rev-parse HEAD) > "$evidence/upstream-commit.txt"
cp /etc/os-release "$evidence/os-release.txt"
cp /opt/google/version.txt "$evidence/installed-version.txt"
cp /etc/opt/google/fusion_version "$evidence/fusion-version.txt"
cp /etc/opt/google/fusion_server_version "$evidence/server-version.txt"
dpkg-query -W -f='${binary:Package}\t${Version}\n' > "$evidence/packages.tsv"
python2.7 - <<'PY' > "$evidence/installed-binaries.json"
import hashlib, json, os
paths = ['/opt/google/bin/' + name for name in [
    'gesystemmanager', 'geresourceprovider', 'gequery', 'geconfigureassetroot',
    'fusion', 'postgres']] + ['/opt/google/gehttpd/bin/gehttpd']
rows = []
for path in paths:
    digest = hashlib.sha256()
    with open(path, 'rb') as handle:
        magic = handle.read(4)
        handle.seek(0)
        for chunk in iter(lambda: handle.read(1048576), b''):
            digest.update(chunk)
    assert magic == b'\x7fELF', path + ' is not an installed native ELF'
    assert os.access(path, os.X_OK)
    rows.append({'path': path, 'bytes': os.path.getsize(path), 'sha256': digest.hexdigest()})
print(json.dumps(rows, indent=2, sort_keys=True))
PY
for directory in /opt/google /var/opt/google /gevol/assets /gevol/published_dbs; do
  logical=$(du -sb "$directory" | cut -f1)
  allocated=$(du -sB1 "$directory" | cut -f1)
  printf '%s\t%s\t%s\n' "$directory" "$logical" "$allocated"
done > "$evidence/installed-sizes.tsv"
# No source import/database build/publish or guest boot/encryption is performed.
