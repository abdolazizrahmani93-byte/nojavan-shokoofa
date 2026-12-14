#!/usr/bin/env bash
# Start (or re-run) the installer in the background and show its progress.
# Usage: bash deploy/start-install.sh [http://SERVER-IP]
# If the SSH window closes, the install keeps going. To watch again:
#   tail -f /var/log/nojavan-install.log
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
URL="${1:-${PUBLIC_URL:-}}"
if [ -z "$URL" ] && [ -f /opt/nojavan/.env ]; then URL=$(grep '^PUBLIC_URL=' /opt/nojavan/.env | cut -d= -f2-); fi
if systemctl is-active -q nojavan-install 2>/dev/null; then
  echo "Install is already running; showing its progress (Ctrl+C only closes this view)."
else
  systemctl reset-failed nojavan-install 2>/dev/null || true
  ARGS=(--unit nojavan-install --collect)
  [ -n "$URL" ] && ARGS+=(-E "PUBLIC_URL=$URL")
  systemd-run "${ARGS[@]}" bash "$DIR/install.sh" >/dev/null
  echo "Install started in the background. Progress below (Ctrl+C only closes this view)."
  sleep 3
fi
exec tail -n 50 -f /var/log/nojavan-install.log
