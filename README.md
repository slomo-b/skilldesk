<img src="assets/icon.svg" width="64" height="64" alt="">

# SkillDesk

**The skill routing API for AI agents.** SkillDesk routes any agent task to the right reviewed skill, returns the skill's
instructions together with a machine-readable usage contract, and collects rich outcome feedback so the routing model learns from
what actually helped.

No third-party model call per route: hybrid search (Postgres full-text + trigrams + concept expansion), a server-trained **SkillRank**
intent classifier and a small listwise reranker decide on the server. The product is a multi-tenant SaaS running on the
**motherhost VPS** (Coolify/Docker, own Postgres database, health check, scheduled maintenance and S3 backups).

> **Production URL:** <https://skilldesk.dev> (Let's Encrypt TLS; `www.skilldesk.dev` redirects to the apex; legacy
> `https://skilldesk.169.58.168.180.sslip.io` remains as fallback). Coolify project `SkillDesk`, app `skilldesk`, database
> `skilldesk-db`, daily S3 backup at 03:00 UTC, maintenance cron at 30 3 * * *.

---

## What's included

| Area | What it does |
| --- | --- |
| **Library** | 919 reviewed skills across **15 task types** and **14 fields** (918 mirrored + hand-authored curated skills), hybrid/keyword/semantic search, filters by task type, field, tag, tool and risk, public library and skill pages with source, commit and license |
| **GitHub catalog** | 918 skills from 25 curated open repositories (Anthropic, OpenAI, Microsoft, Supabase, Cloudflare, Flutter, Expo, Epic Games, gamedev-skills, Matt Pocock, Addy Osmani, Superpowers, Taste Skill and more), mirrored to `content/catalog/<task-type>/<slug>/SKILL.md` |
| **Curated skills** | Hand-authored skills in `content/curated/<task-type>/<slug>/SKILL.md` for gaps the upstream catalog does not cover (for example rigging and avatar troubleshooting). `catalog:sync` never touches this directory |
| **Task-based taxonomy** | Every skill has exactly one **task type** (`category`, e.g. Build & Implement, Debug & Fix) and one **field** (`domain`, e.g. Game Development). Origin, author and license are attribution only — never a category, tag, filter or slug prefix |
| **Routing API** | `POST /api/v1/route` returns the selected skill with full content, task type, field, quality prior, confidence, reason, alternatives, signals, timings, model version and a **usage contract** |
| **Outcome feedback** | `POST /api/v1/feedback` v2 captures outcome, helpfulness, accuracy, actionability, completeness, clarity, would-reuse, failure mode, corrected skill, notes, improvement suggestions, agent metadata and execution metrics. Legacy v1 fields remain accepted |
| **Feedback intel** | Per-workspace dashboard with solve rate, helpfulness distribution, quality dimensions, failure modes, outcomes by task type, strongest/weakest skills and recent reports |
| **Decision model** | SkillRank: hashed linear intent classifier + **24-feature** listwise-trained reranker with Bayesian quality prior from outcome feedback, rolling real-feedback holdout withheld from training (`realFeedbackHoldout`), gated retrieval fallback, quality-gated automatic retraining scheduler (skill changes, feedback/corrections, age, advisory lock), model history and validation metrics |
| **Multi-tenant SaaS** | Self-serve signup (email or GitHub OAuth, workspace created automatically), workspaces, Free (1,000 routes/month, 3 keys, 20 req/min/workspace, 3,000 total requests/month), Starter (3,000 routes/month, 5 keys, 120 req/min/workspace, 15,000 total requests/month, on request), Pro (25,000, 10 keys, 600 req/min/workspace, 150,000 total requests/month, on request) and Team (100,000, 25 keys, 1,500 req/min/workspace, 600,000 total requests/month, on request) plans, monthly quotas, workspace-scoped keys, history and intel |
| **Public website** | English marketing site with live routing demo, task-type library index, API handoff, feedback loop, model status, pricing and docs — neutral ink/paper design with one warm orange accent |
| **CLI** | Dependency-free Node.js CLI: `auth`/`login`/`logout`, `route`, `search`, `get`, `install`, `feedback` (v2 flags), `ingest`, `models`, `train`, `stats`, `setup`, `config`; local gate skips trivial tasks without network and caches identical routes, with server-side dedupe as a second layer |
| **One-command agent setup** | `install.sh` / `skilldesk setup` downloads the standalone CLI, embeds the skill and instruction block, and configures OpenCode, Codex, Claude Code, Cursor, Hermes, Pi, DeepSeek Harness, Gemini CLI, Windsurf and project `AGENTS.md` (T3 Code) idempotently |
| **Console** | Overview, Playground, Library, Feedback intel, Decision model, API keys, Activity/audit log, Settings |
| **Operations** | Next.js standalone Docker image (non-root), Compose stack, `/api/health`, `/api/cron/maintenance` (retention + auto-retrain), audit log, scoped API keys, plan-fixed per-key rate limits |

---

## Architecture

```text
Agent / CLI / Playground / Landing demo
        │  POST /api/v1/route  (Bearer sd_live_…)
        ▼
┌──────────────────────────── SkillDesk (Next.js 16, standalone) ────────────────────────────┐
│  Workspace auth & quota (monthly route limit) · API key scopes · plan-fixed per-key rate limits        │
│                                                                                             │
│  1. Query analysis   ── normalization, EN/DE stopwords, stemming, concept groups            │
│  2. Candidates       ── Postgres FTS (ts_rank) + trigram names + popularity + classifier     │
│                         top classes                                                          │
│  3. Reranking        ── 24 features per candidate: lexical, trigger, concept, fuzzy,         │
│                         tags/tools, name, class probability, class rank, retrieval rank,     │
│                         outcome quality prior, feedback volume, solved rate, popularity,     │
│                         exact-name match                                                     │
│  4. Decision         ── gated ensemble → softmax confidence → routed / review / no_match     │
│  5. Usage contract   ── next action, instructions, feedback endpoint/fields/example          │
│  6. Persistence      ── route_events + skill stats (skipped for public demo)                 │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
        │                                   │
        ▼                                   ▼
  PostgreSQL 17                        content/catalog/<task-type>/<slug>/SKILL.md
  (workspaces, keys, routes, feedback) (mirrored from GitHub, commit-pinned)

Feedback loop:
  Agent posts outcome v2 ──► skill_feedback row + skill quality recompute
                         ──► weighted training examples (corrections x4, solved x2.6, partial x1.3)
                         ──► next training run re-ranks candidates with updated priors
```

**Directories**

```text
content/catalog/           Mirrored GitHub skills grouped by task-type slug (wiped by catalog:sync)
content/curated/           Hand-authored skills owned by this repo (preserved by catalog:sync)
catalog/sources.json       Source registry (repo, branch, license hints)
catalog/manifest.json      Commit pins, paths, hashes, task type/domain per skill
catalog/ATTRIBUTION.md     Generated attribution & licenses
catalog/licenses/          License texts per source
scripts/sync-catalog.ts    GitHub sync (sparse clones, SKILL.md only) + classification
scripts/migrate.mjs        Dependency-light migration runner (drizzle/*.sql)
src/lib/taxonomy.ts        Task-type & field taxonomy and deterministic classifier
src/lib/plans.ts           Plan definitions and limits
src/lib/workspaces.ts      Workspace creation, membership, usage and monthly quota
src/lib/search-core.ts     Pure search/scoring logic (hybrid, concepts, fuzzy)
src/lib/search.ts          Postgres candidate retrieval + prepared cache
src/lib/model/             Feature hashing, classifier, MLP reranker, trainer, store
src/lib/routing.ts         Routing pipeline, usage contract, feedback v2, quality prior
src/app/api/               REST API, public demo, health, cron
src/app/console/           Authenticated workspace console
src/app/                   Public site, pricing, docs, library, skill pages, auth
cli/skilldesk.mjs          Zero-dependency CLI (route, setup, stats, …)
cli/gate.mjs               Local trivial-task gate (no network)
cli/agent-setup.mjs        Self-contained harness installer
cli/agent-assets.mjs       Embedded skill + instruction block (generated)
install.sh                 One-command standalone CLI + agent setup
docs/                      API, model, catalog and deployment documentation
```

---

## Local quickstart

Requirements: Node.js 20+, Docker (for PostgreSQL 17).

```bash
cp .env.example .env.local          # adjust DATABASE_URL, AUTH_SECRET, CRON_SECRET
docker run -d --name skilldesk-postgres \
  -e POSTGRES_USER=skilldesk -e POSTGRES_PASSWORD=skilldesk -e POSTGRES_DB=skilldesk \
  -p 55432:5432 postgres:17-alpine

npm install
npm run db:migrate                  # apply drizzle/*.sql
npm run db:seed                     # admin, platform workspace, catalog, optional model training
npm run dev                         # http://localhost:3000
```

Useful scripts:

| Script | Purpose |
| --- | --- |
| `npm run db:generate` | Generate a Drizzle migration after schema changes |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run db:seed` | Upsert admin + platform workspace, import catalog, optional demo key and training |
| `npm run catalog:sync` | Refresh the GitHub catalog into `content/catalog/` and `catalog/manifest.json` |
| `npm run user:create -- --email … --password … --name … [--role admin]` | Create/update a console user + workspace |
| `npm run key:create -- --name "Ops" --scopes route,search,read [--workspace skilldesk]` | Create a workspace API key (secret printed once) |
| `npm run train` | Train and activate a new decision model |
| `npm run cli -- route "…"` | Run the CLI |
| `npm run test:smoke -- --url …` | End-to-end smoke test against a running instance |
| `npm run test:gate` | Gate regression benchmark (107 must-route + 79 trivial cases) plus gate/cache/stats/feedback-idempotence tests |
| `npm run benchmark:gate` | Gate benchmark with threshold sweep; exits non-zero on false skips/routes |
| `npm test` | Unit tests + gate benchmark + CLI tests + agent setup tests |
| `npm run test:unit` | Unit tests for concepts, aliases/families, feedback holdout and search scoring |
| `npm run test:api` | HTTP API contract test against a running instance |
| `npm run eval:fast` / `eval:full` / `eval:release` | Unified eval runner: routing, no-match/abstain, slices, calibration, baseline diff, thresholds |
| `npm run eval:projects` | Project fixtures: baseline must fail, reference solution must pass, route top-1 check |
| `npm run test:setup` | Agent setup tests: harness detection, targets, idempotence, remove, install.sh |
| `npm run assets:sync` | Re-embed `integrations/*` into `cli/agent-assets.mjs` (checked by tests) |

`SETUP_MODE=true` opens `/setup` once for the first admin when no users exist. `SIGNUP_ENABLED=false` disables self-serve signup.

---

## Install the CLI for every agent on your machine

Requirements: Node.js 20+, `curl` or `wget`. One command downloads the standalone CLI and configures every detected harness
(OpenCode, Codex, Claude Code, Cursor, Hermes, Pi, DeepSeek Harness, Gemini CLI, Windsurf; T3 Code via `--project DIR`):

```bash
curl -fsSL https://raw.githubusercontent.com/slomo-b/skilldesk/master/install.sh | sh -s -- \
  --url https://skilldesk.dev --key sd_live_...
```

Or from a clone: `node integrations/install.mjs --url ... --key ...` (same `skilldesk setup`). Use `skilldesk setup --all` to
preinstall for harnesses you add later, `--dry-run` to preview and `--remove` to uninstall. The skill tells agents to route once
per substantial task; the CLI gates trivial tasks locally (no network) and caches identical routes, with server-side dedupe as a
second layer. Check savings with `skilldesk stats`.

---

## API in 30 seconds

```bash
# Route a task
curl -sS https://skilldesk.dev/api/v1/route \
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"task":"Our Godot 4 enemy stops chasing after losing sight of the player"}'

# Report the outcome after applying the skill
curl -sS https://skilldesk.dev/api/v1/feedback \
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"routeId":"<routeId>","outcome":"solved","helpfulness":5,"accuracy":5,"actionability":4,"wouldReuse":true,"note":"Fixed the perception layer"}'
```

The route response includes a `usage` contract with `next` (`apply_skill | review_then_apply | refine_task`), instructions and a
ready feedback example. Decision values are `routed`, `review` and `no_match`; the CLI adds a local `skipped` decision for trivial
tasks and marks cached responses with `cached: true`. Route calls should be made once per substantial task, not per message or
sub-step.

CLI:

```bash
skilldesk auth                                 # paste the API key from the console (hidden prompt)
# or: export SKILLDESK_URL=https://skilldesk.dev && export SKILLDESK_API_KEY=sd_live_...

node cli/skilldesk.mjs route "Audit our checkout form for WCAG 2.2 AA" --print slug
node cli/skilldesk.mjs route "Plan a zero-downtime Postgres migration" --install .skills
node cli/skilldesk.mjs route "hi" --print json        # skipped locally, no API call
node cli/skilldesk.mjs stats --json                    # API calls avoided by gate + cache
node cli/skilldesk.mjs feedback <routeId> --quick solved
node cli/skilldesk.mjs search "docker hardening" --domain "DevOps & Cloud"
```

Full contract and error model: [docs/api.md](docs/api.md). CLI help: `node cli/skilldesk.mjs --help`.

---

## Task types and fields

Skills are filed by **kind of work**, not by where they came from.

**Task types (15):** Build & Implement · Debug & Fix · Review & Improve · Test & QA · Design & UX · Plan & Architect ·
Research & Analyze · Write & Communicate · Market & Grow · Run & Sell · Deploy & Automate · Secure & Comply ·
Build AI & Agents · Data & Databases · Create Documents & Slides

**Fields (14):** Web Development · Game Development · Software Engineering · Backend & Data · DevOps & Cloud · AI & Agents ·
Security & Compliance · Design & UX · Mobile & App Development · Product & Business · Marketing & Growth ·
Content & Communication · Office & Productivity · Science & Research

Slugs are clean and origin-free (e.g. `game-ai`, `godot-gdscript`); collisions receive `-2`, `-3`. See [docs/catalog.md](docs/catalog.md).

---

## Feedback & model optimization

Feedback v2 feeds three places:

1. **Skill quality prior** — each report updates a Bayesian-smoothed quality score used directly by the reranker.
2. **Training examples** — corrections (wrong skill → correct skill) become high-weight positive/negative pairs; solved, partial and failed outcomes have distinct weights.
3. **Learning roadmap** — real-feedback holdouts, listwise outcome loss, hard-negative mining from corrections, calibrated P(solved) with ECE/Brier tracking, dimensional quality weights and shadow/canary rollout. Details in [docs/decision-model.md](docs/decision-model.md).

---

## Deployment

The production runtime, migration path, Coolify details, environment variables, backups, maintenance cron and the
`skilldesk.dev` DNS switch are documented in [docs/deployment-motherhost.md](docs/deployment-motherhost.md).
Local production credentials live in `~/.skilldesk/` (mode 600, not in Git).

---

## Documentation

- [API & CLI reference](docs/api.md)
- [Decision model & optimization roadmap](docs/decision-model.md)
- [Catalog, taxonomy & attribution](docs/catalog.md)
- [Deployment on motherhost](docs/deployment-motherhost.md)
- [Agent integrations: OpenCode, Codex, Claude Code, Cursor, Hermes, Pi, DeepSeek Harness, Gemini CLI, Windsurf, T3 Code](docs/integrations.md)
- [Test catalog: 5 demanding prompts built with and without SkillDesk](showcase/README.md)

Skill content remains under its upstream license. SkillDesk mirrors only `SKILL.md` files from public repositories with pinned
attribution.
