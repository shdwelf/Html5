#!/bin/sh
# Use the same complete, deterministic dependency inventory as the browser app.
set -eu
root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
exec node "$root/scripts/build-godseye-network.mjs" --xdc "$@"
