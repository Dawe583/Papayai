#!/bin/sh
# Stage/install only. Never enables or starts a service or changes GitHub Actions.
set -eu
[ "$(id -u)" = 0 ] || { echo 'Run installer with sudo.' >&2; exit 1; }
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
for unit in papayai-hunter.service papayai-outreach.service papayai-hunter.timer papayai-outreach.timer; do
  if ! state=$(systemctl show --property=ActiveState --value "$unit"); then
    echo "Cannot verify runtime state: $unit" >&2
    exit 1
  fi
  case "$state" in
    inactive|failed) ;;
    *) echo "Runtime must be inactive or failed before installation: $unit ($state)" >&2; exit 1 ;;
  esac
done
install -d -m 0755 /opt/papayai-runtime/hunter/zdroje /opt/papayai-runtime/zpravy
for file in beh.js publikuj.js outreach.js databaze.js mapa.js mozek.js pisar.js brief.js posud.js sber.js overit.js spolecne.js psani.js schema.json; do
  install -m 0644 "$root/hunter/$file" "/opt/papayai-runtime/hunter/$file"
done
for file in "$root"/hunter/zdroje/*.js; do
  install -m 0644 "$file" /opt/papayai-runtime/hunter/zdroje/
done
install -m 0644 "$root/zpravy/opener.js" /opt/papayai-runtime/zpravy/opener.js
install -d -m 0700 /etc/papayai-runtime
for file in nvidia.env database.env hunter.env outreach.env; do
  if [ ! -e "/etc/papayai-runtime/$file" ]; then
    install -m 0600 "$root/hunter/systemd/$file.example" "/etc/papayai-runtime/$file"
  fi
done
# Optional directory contains only the four explicitly named credential files.
# Existing files are replaced only when the operator supplies that directory.
if [ "$#" = 1 ]; then
  for file in nvidia.env database.env hunter.env outreach.env; do
    if [ -f "$1/$file" ]; then
      install -m 0600 "$1/$file" "/etc/papayai-runtime/$file"
    fi
  done
fi
install -m 0644 "$root"/hunter/systemd/papayai-*.service "$root"/hunter/systemd/papayai-*.timer /etc/systemd/system/
systemctl daemon-reload
printf '%s\n' 'Installed, not started. Configure credentials and authorize only after live checks.'
