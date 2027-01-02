# Deployment on motherhost

SkillDesk runs as a multi-tenant SaaS on the motherhost VPS (Contabo) managed by Coolify, with its own PostgreSQL database, health
check, S3 database backups and a scheduled maintenance task. This document describes the production setup and the v2 rollout /
domain switch procedures. Never commit secrets or print them in logs or chat.

## Current production resources

- **Server:** motherhost VPS, Coolify 4.7.12 (Traefik proxy), server UUID `pgdsuxluowgicgg9fxjxpqtw`, destination
  `ox5sjodrj8k3xco5xv6l2owu`.
- **Coolify project:** `SkillDesk` (`qbkkgrgyhachwl7stvf6ervt`), environment `production`.
- **Application:** `skilldesk` (`mzr5cdzdocvyrkbjcot2y6hn`), Docker image built from this repository's `Dockerfile`
  (Next.js standalone, non-root user, command `node scripts/migrate.mjs && exec node scripts/server.mjs`).
  `scripts/server.mjs` runs a Node cluster with `WEB_CONCURRENCY` workers (default `min(2, CPUs)`), each with its own
  prepared-skill/model cache and Postgres pool. Rate limits and monthly request budgets are shared through Postgres
  (`rate_limit_windows`, `api_usage`), so scaling workers does not multiply allowances. Container limits on production:
  app 3 CPU / 4 GB RAM (reserve 2 GB), database 1 CPU / 1 GB RAM (server: 8 CPUs / 24 GB RAM, app swap 8 GB).
- **Database:** `skilldesk-db` (`s6qycr4uqwyf1pvpi3b9uduh`), PostgreSQL 17, internal only.
- **Health check:** `GET http://127.0.0.1:3000/api/health` — must use `127.0.0.1`, not `localhost` (Alpine wget/IPv6 issue).
- **Backups:** daily at `0 3 * * *` to Contabo S3.
- **Scheduled tasks:** all three run inside the app container with `curl` (the image has curl, not wget):
  - `skilldesk-maintenance`, cron `30 3 * * *`, calls `/api/cron/maintenance` with `CRON_SECRET` for retention cleanup and one
    scheduler check.
  - `skilldesk-model`, cron `*/10 * * * *`, calls `/api/cron/model` with `CRON_SECRET`; checks library revision,
    feedback/correction thresholds and model age, runs a single-flight training attempt when eligible, and only activates
    candidates that pass the quality gate. (Was auto-disabled on 2026-12-25 after repeated `wget: not found` failures; fixed
    to `curl` and re-enabled on 2027-01-02.)
  - `skilldesk-prod-check`, cron `25 * * * *`, calls `/api/cron/check` with `CRON_SECRET`: read-only self-check of active
    skills, active model coverage/validation, hybrid search and a sample route (never persists route events).
- **Production URL:** <https://skilldesk.dev> (Let's Encrypt certificate valid, auto-renewed by Traefik).
- **Domains in Coolify:** `https://skilldesk.dev`, `https://www.skilldesk.dev` (307 redirect to apex) and legacy
  `https://skilldesk.169.58.168.180.sslip.io` as fallback.
- **DNS:** `skilldesk.dev` uses Infomaniak nameservers (`ns11.infomaniak.ch`, `ns12.infomaniak.ch`), with
  `skilldesk.dev A 169.58.168.180` and `www.skilldesk.dev A 169.58.168.180` (TTL 300).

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
| `SIGNUP_ENABLED` | `true` to allow self-serve workspaces (and new GitHub signups); `false` to disable new signups |
| `GITHUB_CLIENT_ID` | GitHub OAuth App client ID; enables “Continue with GitHub” on `/login` and `/signup` |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App client secret (stored only in Coolify env, never in Git) |
| `CRON_SECRET` | Bearer secret for `/api/cron/maintenance` |
| `ACTIVITY_RETENTION_DAYS` | Default 90 |
| `MODEL_AUTO_TRAIN` / `AUTO_RETRAIN` | Enable automatic model scheduling (both must be `true`) |
| `MODEL_FEEDBACK_THRESHOLD` / `MODEL_CORRECTION_THRESHOLD` | New feedback / corrections since active model required to retrain (default 25 / 5) |
| `MODEL_SKILL_DEBOUNCE_MIN` / `MODEL_MIN_INTERVAL_MIN` | Wait for skill changes to settle (default 5 min); minimum gap between training attempts (default 30 min) |
| `MODEL_MAX_AGE_HOURS` / `MODEL_MAX_AGE_MIN_FEEDBACK` / `MODEL_FULL_REFRESH_DAYS` | Age-based triggers (default 24 h with 5 feedback; full refresh 7 days) |
| `MODEL_REJECTION_COOLDOWN_MIN` | Cooldown before retrying a candidate rejected by the gate for the same library revision (default 180 min) |
| `MODEL_GATE_TOP1_TOLERANCE` / `MODEL_GATE_MRR_TOLERANCE` / `MODEL_GATE_LOGLOSS_TOLERANCE` / `MODEL_GATE_ECE_TOLERANCE` | Quality gate tolerances against active validation metrics (default 0.02 / 0.02 / 0.10 / 0.05) |
| `MODEL_FEEDBACK_HOLDOUT_FRACTION` / `_MIN` / `_MAX` | Rolling real-feedback holdout withheld from training and evaluated as `realFeedbackHoldout` (default 0.20 / 5 / 100) |
| `WEB_CONCURRENCY` | Node cluster worker processes in the app container (default `min(2, CPUs)`) |
| `DATABASE_POOL_MAX` | Pool size per worker process (default 10; `WEB_CONCURRENCY * 10` must stay below Postgres `max_connections`) |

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

## CI/CD and deploying a new version

GitHub Actions (`.github/workflows/ci.yml`) is the CI/CD pipeline for the repository:

1. **static**: `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:gate`, `npm run test:setup`.
2. **integration**: Postgres service, migrations, catalog seed, `eval:fast` against `evals/baselines/fast-retrieval.json`,
   project fixtures, standalone build + API contract test (`scripts/test-api-contract.ts`). Reports are uploaded as artifacts.
3. **model-eval** (push to `master` only, after integration): fetches the embedding model (cached),
   embeds skills, trains a model, and runs `eval:fast` with the active model before deployment.
4. **deploy** (push to `master` only, after integration and model-eval pass): signs a GitHub `push` payload with the app's
   `manual_webhook_secret_github` (stored as GitHub secret `COOLIFY_WEBHOOK_SECRET`) and POSTs it to
   `https://hosting.mo-freelancer.ch/webhooks/source/github/events/manual`. The manual webhook endpoint is public while the
   Coolify API (`/api/v1/*`) stays IP-restricted to `127.0.0.1`, `10.0.0.0/8` and `169.58.168.180`. The job then waits until
   `https://skilldesk.dev/api/health` reports a fresh container (`uptimeSeconds` reset) before succeeding.

`.github/workflows/nightly.yml` runs the full evaluation (embeddings, training, `eval:full`, project eval) daily and uploads
reports.

Manual deployment remains possible with a temporary Coolify API token over an SSH tunnel to `127.0.0.1:8000`:
`POST /api/v1/deploy {"uuid":"mzr5cdzdocvyrkbjcot2y6hn","force":true}`. Afterwards verify `GET https://skilldesk.dev/api/health`
and `GET https://skilldesk.dev/api/cron/check` with `CRON_SECRET`, then run `npm run test:smoke` against production with the admin
API key. Revoke temporary Coolify tokens and close tunnels afterwards. Keep the health check host as `127.0.0.1`.

For catalog changes: refresh the catalog (`importCuratedCatalog` from `/console/skills` or seed), then train from
`/console/models` or `POST /api/cron/model?force=1` and confirm the active model class count equals the active skills.

## skilldesk.dev switch (completed)

1. App domains set to `https://skilldesk.dev`, `https://www.skilldesk.dev` (redirect `non-www`) and the legacy sslip.io host.
2. `APP_URL` (production + preview) set to `https://skilldesk.dev`; route responses advertise
   `https://skilldesk.dev/api/v1/feedback`.
3. Infomaniak DNS points `skilldesk.dev` and `www.skilldesk.dev` to `169.58.168.180` (TTL 300).
4. Let's Encrypt certificates issued for both apex and `www`; HTTP redirects to HTTPS and `www` redirects to the apex.
5. Repository docs, install commands and local CLI config point to `https://skilldesk.dev`.
6. Production smoke test against `https://skilldesk.dev`: 24/24 checks passed.

Keep the sslip.io host as fallback until all clients have moved; it still serves the same app with `APP_URL=https://skilldesk.dev`.

## Operational tasks

- **Backups:** daily S3 upload at 03:00 UTC. Periodically verify backup age/size; restore procedure depends on the Contabo S3 bucket
  configured in Coolify.
- **Maintenance cron:** `30 3 * * *` hits `/api/cron/maintenance`; it prunes route events/expired route cache and runs the
  model scheduler once.
- **Model scheduler cron:** `*/10 * * * *` hits `/api/cron/model`; lightweight trigger evaluation, Postgres advisory lock,
  candidate training + quality gate. `?force=1` forces a training attempt. Check the scheduled task logs after each rollout.
- **Admin tasks:** create users/keys from CLI inside the app container:
  `npm run user:create -- --email … --password … --name … [--role admin]`,
  `npm run key:create -- --name "Ops" --scopes route,search,read [--workspace skilldesk]`.
- **Console access:** `/setup` is closed on production once a user exists; admins sign in at `/login`. Regular users sign up at
  `/signup` when `SIGNUP_ENABLED=true` and receive a free workspace, 3 API keys and 1,000 monthly routes.
- **Upgrades:** Free is self-serve; Starter/Pro/Team are manual (request by email via the pricing/settings pages) and require updating the
  workspace `plan`, `monthly_route_limit` and `max_api_keys` fields in Postgres or via a future admin UI. Per-key rate limits are
  derived live from `plan` (Free 20, Starter 120, Pro 600, Team 1,500 req/min per workspace), so upgrades/downgrades take effect without touching keys.
- **GitHub OAuth:** create a GitHub OAuth App at <https://github.com/settings/developers> with homepage
  `https://skilldesk.dev` and authorization callback URL `https://skilldesk.dev/api/auth/github/callback`, then add
  `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` to the Coolify app env and redeploy. Existing email accounts are linked by
  verified email on first GitHub sign-in; new GitHub users get a free workspace automatically.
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
