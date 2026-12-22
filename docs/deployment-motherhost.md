# Deployment on motherhost

SkillDesk runs as a multi-tenant SaaS on the motherhost VPS (Contabo) managed by Coolify, with its own PostgreSQL database, health
check, S3 database backups and a scheduled maintenance task. This document describes the production setup and the v2 rollout /
domain switch procedures. Never commit secrets or print them in logs or chat.

## Current production resources

- **Server:** motherhost VPS, Coolify 4.7.12 (Traefik proxy), server UUID `pgdsuxluowgicgg9fxjxpqtw`, destination
  `ox5sjodrj8k3xco5xv6l2owu`.
- **Coolify project:** `SkillDesk` (`qbkkgrgyhachwl7stvf6ervt`), environment `production`.
- **Application:** `skilldesk` (`mzr5cdzdocvyrkbjcot2y6hn`), Docker image built from this repository's `Dockerfile`
  (Next.js standalone, non-root user, command `node scripts/migrate.mjs && exec node server.js`).
- **Database:** `skilldesk-db` (`s6qycr4uqwyf1pvpi3b9uduh`), PostgreSQL 17, internal only.
- **Health check:** `GET http://127.0.0.1:3000/api/health` — must use `127.0.0.1`, not `localhost` (Alpine wget/IPv6 issue).
- **Backups:** daily at `0 3 * * *` to Contabo S3.
- **Scheduled task:** `skilldesk-maintenance`, cron `30 3 * * *`, calls `/api/cron/maintenance` with `CRON_SECRET` for retention
  cleanup and auto-retraining.
- **Production URL:** <https://skilldesk.dev> (configured in Coolify and `APP_URL`; TLS completes once DNS points here).
- **Domains in Coolify:** `https://skilldesk.dev`, `https://www.skilldesk.dev` (redirect `non-www`) and legacy
  `https://skilldesk.169.58.168.180.sslip.io` as fallback.
- **DNS:** `skilldesk.dev` uses Infomaniak nameservers (`ns11.infomaniak.ch`, `ns12.infomaniak.ch`). The zone still has the
  parking A record `128.65.195.180`. Required records: `skilldesk.dev A 169.58.168.180` and
  `www.skilldesk.dev CNAME skilldesk.dev` (or the same A record).

Local production notes and credentials are stored on the developer laptop in `~/.skilldesk/` with mode 600:
`admin-credentials.txt`, `api-keys.txt`, `deployment-secrets.json`, `deploy-state.json`, `README.txt`. Do not print these values.

## Environment variables

Configured in Coolify for the `skilldesk` application (see `.env.example` for descriptions):

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Internal Postgres connection URL for `skilldesk-db` |
| `AUTH_SECRET` | Random 32+ bytes; rotating logs out all sessions |
| `APP_URL` | Public base URL (`https://skilldesk.dev`; legacy sslip.io host stays reachable as fallback) |
| `SETUP_MODE` / `SETUP_WINDOW_MINUTES` | First-run `/setup` window; set `false` on production after initial setup |
| `SIGNUP_ENABLED` | `true` to allow self-serve workspaces; `false` to disable `POST` signup |
| `CRON_SECRET` | Bearer secret for `/api/cron/maintenance` |
| `ACTIVITY_RETENTION_DAYS` | Default 90 |
| `AUTO_RETRAIN` / `AUTO_RETRAIN_FEEDBACK_THRESHOLD` | Nightly auto-retrain controls (default true / 25) |
| `DATABASE_POOL_MAX` | Pool size per app instance (default 10) |

`Dockerfile` runs `node scripts/migrate.mjs` before starting the server, so schema migrations apply automatically on deploy. The
migration runner is idempotent, tracked in `_skilldesk_migrations`, and guarded by a Postgres advisory lock.

## v2 migration behavior

Migration `drizzle/0002_saas_feedback_taxonomy.sql` adds workspaces, membership, rich `skill_feedback`, `domain` and quality columns
and backfills existing production data safely:

1. Creates the platform workspace `skilldesk` (Team plan, 100,000 routes, 25 keys) owned by the existing admin and inserts the owner
   membership; any non-admin users get personal free workspaces.
2. Assigns existing `api_keys.workspace_id` and `route_events.workspace_id` to the platform workspace.
3. Copies legacy v1 `route_events.feedback` into `skill_feedback` (`helpful → solved/5`, `not_helpful → not_solved/2`,
   `wrong_skill → not_solved/1 + failure_mode`) and recomputes skill quality aggregates.
4. Keeps legacy `skills.category` values in `skills.domain` until the new catalog import overwrites task type and field from the
   catalog files.

After deploying v2 and importing the new catalog (918 clean-slug GitHub skills), old v1 GitHub rows with source-prefixed slugs are
archived automatically because their source is `github` and they are no longer in the catalog. Manual/API-imported skills remain.

## Deploying a new version

1. Run local checks: `npm run typecheck`, `npm run build`, and smoke tests against a local production server with a migrated and
   seeded database.
2. Commit and push to `https://github.com/slomo-b/skilldesk` (branch `master`).
3. Create a temporary Coolify API token on the VPS (user id 0) with `read`, `write`, `deploy` abilities, capture it to a file
   without printing it, and open an SSH tunnel to Coolify on `127.0.0.1:8000`.
4. Trigger deployment:
   `POST /api/v1/deploy {"uuid":"mzr5cdzdocvyrkbjcot2y6hn","force":true}` with the token.
5. Wait for the deployment to finish; verify `GET https://<current-host>/api/health` and run `npm run test:smoke` against
   production with the admin API key.
6. On a v2 rollout: sign in to the console (or use Playwright), trigger "Refresh catalog" in `/console/skills` (or `npm run db:seed`
   inside the app container with `SEED_ADMIN_PASSWORD`/`SEED_DEMO_KEY=false` carefully), then train the model from `/console/models`
   or `POST /api/v1/models/train`. Confirm the active model reports 918 classes and non-empty feedback examples.
7. Revoke the temporary Coolify token and close the SSH tunnel afterwards.

Coolify's GitHub webhook auto-deploy was unreliable ("No matching application or invalid signature") and was removed; use the manual
API deploy above. Keep the health check host as `127.0.0.1`.

## skilldesk.dev switch status

Already done in Coolify and the repository:

1. App domains set to `https://skilldesk.dev`, `https://www.skilldesk.dev` (redirect `non-www`) and the legacy sslip.io host.
2. `APP_URL` (production + preview) set to `https://skilldesk.dev`; route responses now advertise
   `https://skilldesk.dev/api/v1/feedback`.
3. Repository docs, install commands and local CLI config point to `https://skilldesk.dev`.

Remaining external step — Infomaniak DNS:

```text
skilldesk.dev      A      169.58.168.180   TTL 300
www.skilldesk.dev  CNAME  skilldesk.dev   TTL 300
```

After the records propagate:

1. Wait for Traefik to issue the Let's Encrypt certificate (restart/redeploy the app if needed).
2. Verify `https://skilldesk.dev/api/health` and TLS certificate, `www` → apex redirect, login/session cookies, CLI
   routing/feedback and the landing demo.
3. Run the production smoke test against `https://skilldesk.dev`. Keep the sslip.io host as fallback until clients have moved.

## Operational tasks

- **Backups:** daily S3 upload at 03:00 UTC. Periodically verify backup age/size; restore procedure depends on the Contabo S3 bucket
  configured in Coolify.
- **Maintenance cron:** `30 3 * * *` hits `/api/cron/maintenance`; it prunes route events older than the retention window and triggers
  auto-retraining when enough feedback accumulated. Check the Coolify scheduled task execution logs after each rollout.
- **Admin tasks:** create users/keys from CLI inside the app container:
  `npm run user:create -- --email … --password … --name … [--role admin]`,
  `npm run key:create -- --name "Ops" --scopes route,search,read [--workspace skilldesk]`.
- **Console access:** `/setup` is closed on production once a user exists; admins sign in at `/login`. Regular users sign up at
  `/signup` when `SIGNUP_ENABLED=true` and receive a free workspace, 3 API keys and 1,000 monthly routes.
- **Upgrades:** Free is self-serve; Pro/Team are manual (request by email via the pricing/settings pages) and require updating the
  workspace `plan`, `monthly_route_limit` and `max_api_keys` fields in Postgres or via a future admin UI.
- **Security:** never commit `.env*` or print tokens/passwords; keep ~/.skilldesk files mode 600; revoke temporary Coolify tokens;
  close SSH tunnels; rotate API keys from `/console/keys` if leaked.

## Local production verification

```bash
# Build and run standalone locally
npm run build
node scripts/start-standalone.mjs   # serves .next/standalone on PORT (default 3000)

# Smoke test (requires API key in env or scripts/_env)
SKILLDESK_URL=http://localhost:3000 SKILLDESK_API_KEY=sd_live_... npm run test:smoke
```

Playwright/Chromium QA should cover desktop and mobile for: `/`, `/library`, `/skills/[slug]`, `/pricing`, `/docs`, `/login`,
`/signup`, `/console` (overview, playground route + feedback, library, skill detail, intel, models, keys, activity, settings).
