#!/usr/bin/env bash
set -euo pipefail
umask 077
if ! mountpoint -q /share; then
  echo 'La cartella condivisa Home Assistant non è disponibile.' >&2
  exit 1
fi
mkdir -p /data/ui-v05 /share/opencode-backups
chmod 0600 /data/options.json 2>/dev/null || true
exec node /opt/opencode-ha/gateway.mjs
