#!/usr/bin/env bash
# Host-side driver: builds reviewed public source, installs only in Docker.
set -euo pipefail
umask 022
cd "$(dirname "$0")/../.."
readonly evidence=.cache/earthenterprise/lab-evidence
readonly image=html5-opengee-disposable-lab:893f6b47
readonly container=html5-opengee-disposable-lab
mkdir -p "$evidence"
[[ -z $(ls -A "$evidence") ]] || { echo 'Evidence directory must be empty; preserve prior runs separately.' >&2; exit 1; }
command -v docker
command -v python3
docker info > "$evidence/docker-info.txt"
# A source/Qt/native build plus staging/install needs considerably more than
# the 5.4 GiB available in the interactive sandbox. Do not delete user files.
python3 - <<'PY'
import shutil
assert shutil.disk_usage('.').free >= 15 * 1024**3, 'At least 15 GiB free build space required'
PY
build_log=.cache/earthenterprise/build.log
container_created=0
finish() {
  local result=$?
  trap - EXIT
  set +e
  if [[ -f $build_log ]]; then tail -c 8388608 "$build_log" > "$evidence/build-tail.log"; fi
  if [[ $container_created == 1 ]]; then
    # Preserve exit/OOM/isolation identity on failure as well as on success,
    # before the one known disposable container is removed.
    docker inspect "$container" > "$evidence/container-inspect.json"
    docker logs "$container" > "$evidence/container.log" 2>&1
    docker cp "$container:/lab-evidence/." "$evidence/"
    docker rm --force "$container" > "$evidence/container-removal.log" 2>&1
  fi
  printf '%s\n' "$result" > "$evidence/host-exit-code.txt"
  exit "$result"
}
trap finish EXIT
# No registry push, credential build arguments, network datasets, or base-image
# substitution. All legacy source build output is confined to the lab image.
docker build --progress=plain -f tools/earthenterprise/lab.Dockerfile \
  -t "$image" tools/earthenterprise 2>&1 | tee "$build_log"
docker image inspect "$image" > "$evidence/image-inspect.json"
# Root must read non-root /proc/PID/exe for upstream gefusion status.
# Isolated comparison run 46945670109 demonstrated this exact capability need;
# no SYS_ADMIN, privileged mode, host PID namespace, mounts or network added.
docker create --name "$container" --hostname opengee-lab --add-host opengee-lab:127.0.0.1 --network none \
  --cap-add DAC_READ_SEARCH --cap-add SYS_PTRACE --memory 5g --pids-limit 1024 \
  --ulimit nofile=500000:500000 "$image" > "$evidence/container-id.txt"
container_created=1
# docker start -a preserves the container's result. It must actually finish;
# installed files or an installer success message alone are not acceptance.
timeout 1200 docker start --attach "$container" 2>&1 | tee "$evidence/installation.log"
docker inspect "$container" > "$evidence/container-inspect.json"
docker cp "$container:/lab-evidence/." "$evidence/"
python3 tools/earthenterprise/verify-lab.py "$evidence" 2>&1 | tee "$evidence/verification.log"
