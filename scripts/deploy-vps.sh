#!/usr/bin/env bash
# Deploy lyp-agents to secondary-mac (Tailscale + Cloudflare Tunnel + launchd).
#
# Idempotent: re-running just syncs source, reinstalls deps, rebuilds, restarts.
# Bootstrap (first run) creates the launchd plist, registers the cloudflared
# ingress route, and adds the DNS record. Re-running is safe.
#
# Requires:
#   - SSH access to `secondary-mac` (Tailscale)
#   - Local .env.local with ANTHROPIC_API_KEY + LYP_/SKILL_ ids (see .env.example)
#   - cloudflared installed on secondary-mac with tunnel
#     e66c68bc-337b-41a9-b6bf-97e34f5f8143 already running
#
# Usage:  ./scripts/deploy-vps.sh

set -euo pipefail

REMOTE_HOST="secondary-mac"
REMOTE_USER="aios"
REMOTE_DIR="/Users/${REMOTE_USER}/lyp-agents"
APP_PORT=3050
HOSTNAME="lyp.tomasward.com"
TUNNEL_ID="e66c68bc-337b-41a9-b6bf-97e34f5f8143"
PLIST_LABEL="com.lyp.server"
LAUNCH_AGENTS="/Users/${REMOTE_USER}/Library/LaunchAgents"
PLIST_PATH="${LAUNCH_AGENTS}/${PLIST_LABEL}.plist"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "${ROOT}"

if [[ ! -f .env.local ]]; then
  echo "ERROR: .env.local not found at ${ROOT}/.env.local" >&2
  echo "Copy .env.example and fill in the secrets." >&2
  exit 1
fi

echo "==> Syncing source to ${REMOTE_HOST}:${REMOTE_DIR}"
rsync -az --delete \
  --exclude node_modules \
  --exclude .next \
  --exclude .git \
  --exclude .venv \
  --exclude environments \
  --exclude '*.log' \
  --exclude .DS_Store \
  ./ "${REMOTE_HOST}:${REMOTE_DIR}/"

echo "==> Syncing .env.local (secrets)"
scp -q .env.local "${REMOTE_HOST}:${REMOTE_DIR}/.env.local"

echo "==> Installing plist (idempotent)"
scp -q infra/com.lyp.server.plist "${REMOTE_HOST}:${PLIST_PATH}"

echo "==> Building on remote"
ssh "${REMOTE_HOST}" "bash -lc '
  set -euo pipefail
  cd ${REMOTE_DIR}
  /usr/local/bin/npm ci --omit=optional
  /usr/local/bin/npm run build
'"

echo "==> Reloading launchd service ${PLIST_LABEL}"
ssh "${REMOTE_HOST}" "
  launchctl unload ${PLIST_PATH} 2>/dev/null || true
  launchctl load ${PLIST_PATH}
"

echo "==> Ensuring Cloudflare Tunnel ingress for ${HOSTNAME} -> :${APP_PORT}"
# Insert ingress rule before the catch-all 404 if not present.
ssh "${REMOTE_HOST}" "HOSTNAME=${HOSTNAME} APP_PORT=${APP_PORT} bash -s" <<'REMOTE'
set -euo pipefail
CFG=~/.cloudflared/config.yml
if grep -q "hostname: ${HOSTNAME}" "$CFG"; then
  echo "  ingress already present"
  exit 0
fi
cp "$CFG" "$CFG.bak.$(date +%s)"
python3 - "$CFG" "$HOSTNAME" "$APP_PORT" <<'PY'
import sys
path, host, port = sys.argv[1], sys.argv[2], sys.argv[3]
with open(path) as f:
    lines = f.readlines()
out = []
inserted = False
for line in lines:
    if not inserted and "http_status:404" in line:
        out.append(f"  - hostname: {host}\n")
        out.append(f"    service: http://localhost:{port}\n")
        inserted = True
    out.append(line)
if not inserted:
    out.append(f"  - hostname: {host}\n")
    out.append(f"    service: http://localhost:{port}\n")
with open(path, "w") as f:
    f.writelines(out)
PY
echo "  ingress added"
REMOTE

echo "==> Ensuring DNS route ${HOSTNAME} -> tunnel ${TUNNEL_ID}"
ssh "${REMOTE_HOST}" "
  /usr/local/bin/cloudflared tunnel route dns ${TUNNEL_ID} ${HOSTNAME} 2>&1 \
    | grep -v 'already exists' || true
"

echo "==> Restarting cloudflared (picks up new ingress)"
ssh "${REMOTE_HOST}" "
  launchctl unload ~/Library/LaunchAgents/com.cloudflare.comidas.plist 2>/dev/null || true
  launchctl load ~/Library/LaunchAgents/com.cloudflare.comidas.plist
"

echo "==> Smoke test"
sleep 4
curl -sSf -o /dev/null -w "  https://${HOSTNAME} -> HTTP %{http_code}\n" "https://${HOSTNAME}/" || true

echo "Done."
