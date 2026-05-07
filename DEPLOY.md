# Deploy — lyp.tomasward.com

Same pattern as `comidas.tomasward.com` and `running.tomasward.com`: the Next.js app runs on **secondary-mac** behind a shared Cloudflare Tunnel, supervised by `launchd`. There is **no GitHub Actions / Pages deploy** — pushing to `main` does not auto-deploy. Run `./scripts/deploy-vps.sh` to ship.

## Topology

```
client ──► Cloudflare edge ──► tunnel e66c68bc-…3a5af-… ──► secondary-mac:3050 ──► next start
                                  (shared with comidas/running/health)
```

- **Host:** `secondary-mac` (Tailscale hostname; SSH config alias)
- **App dir:** `/Users/aios/lyp-agents/`
- **Port:** `3050`  (`next start -p 3050`)
- **Service:** launchd label `com.lyp.server` → plist at `~/Library/LaunchAgents/com.lyp.server.plist`
- **Logs:** `/Users/aios/lyp-agents/server.log`
- **Tunnel:** `e66c68bc-337b-41a9-b6bf-97e34f5f8143` (named `comidas`, hosts multiple subdomains)
- **Tunnel config:** `/Users/aios/.cloudflared/config.yml`
- **Tunnel service:** launchd `com.cloudflare.comidas`

## Prerequisites

1. SSH access to `secondary-mac` over Tailscale (already configured in your `~/.ssh/config`).
2. `.env.local` at the repo root with the secrets from `.env.example` (mirror of `~/Desktop/Dev/lyp-agents/.env.local`). The deploy script ships this file to the remote and Next.js reads it at runtime.
3. `node`, `npm`, `cloudflared` already installed on `secondary-mac` (they are; nothing to do).

## Deploy

```bash
./scripts/deploy-vps.sh
```

The script is idempotent. It:

1. `rsync`s the source tree (excluding `node_modules`, `.next`, `.git`, `.venv`, `environments/`).
2. Copies `.env.local` to the remote.
3. Installs `infra/com.lyp.server.plist` into `~/Library/LaunchAgents/`.
4. Runs `npm ci && npm run build` on the remote.
5. `launchctl unload` + `load` of `com.lyp.server` to pick up the new build.
6. Adds the `lyp.tomasward.com → http://localhost:3050` ingress rule to `~/.cloudflared/config.yml` if missing (preserves existing ingress, inserts before the catch-all 404).
7. Calls `cloudflared tunnel route dns` to register the CNAME (no-op if it already exists).
8. Reloads `com.cloudflare.comidas` so the tunnel picks up the new ingress.
9. `curl`s the public URL to verify.

Re-running is safe — every step checks state before mutating.

## First-deploy gotcha (already handled)

After the very first run we found two `cloudflared` processes alive: the original April one (pid 96523, started by hand) and the launchd-managed one. Cloudflare load-balanced between them, so the old process — which had the pre-`lyp` config cached in memory — kept returning 404. Killing the orphan process fixed it. If you ever see the same symptom (intermittent 404 right after editing config.yml), check:

```bash
ssh secondary-mac 'ps aux | grep cloudflared | grep -v grep'
```

There should be exactly one process. If there are two, kill the one not owned by launchd.

## Verification

```bash
# Public
curl -sI https://lyp.tomasward.com/ | head -1   # expect HTTP/2 200

# Local on the host
ssh secondary-mac 'curl -sI http://localhost:3050/ | head -1'

# App log
ssh secondary-mac 'tail -f ~/lyp-agents/server.log'

# Tunnel log
ssh secondary-mac 'tail -f ~/comidas-de-familia/tunnel.log'
```

## Service management

```bash
# Stop / start app only
ssh secondary-mac 'launchctl unload ~/Library/LaunchAgents/com.lyp.server.plist'
ssh secondary-mac 'launchctl load   ~/Library/LaunchAgents/com.lyp.server.plist'

# Stop / start tunnel (affects comidas + running + health + lyp)
ssh secondary-mac 'launchctl unload ~/Library/LaunchAgents/com.cloudflare.comidas.plist'
ssh secondary-mac 'launchctl load   ~/Library/LaunchAgents/com.cloudflare.comidas.plist'
```

## Rollback

The deploy is just `rsync` + `npm run build`. To roll back, check out an earlier commit locally and re-run `./scripts/deploy-vps.sh`. There is no DB to migrate.
