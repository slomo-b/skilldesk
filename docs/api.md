# SkillDesk API & CLI Reference

Base URL: `https://skilldesk.dev` (legacy fallback host: `https://skilldesk.169.58.168.180.sslip.io`).
All requests and responses are JSON. API keys use the prefix `sd_live_...` and are sent as
`Authorization: Bearer sd_live_...` (or `X-API-Key`).

## Authentication, scopes and quotas

| Scope | Grants |
| --- | --- |
| `route` | `POST /api/v1/route` and `POST /api/v1/feedback` |
| `search` | `GET /api/v1/search` |
| `read` | `GET /api/v1/skills`, `GET /api/v1/skills/:slug`, `GET /api/v1/models` |
| `ingest` | `POST /api/v1/skills`, `PUT /api/v1/skills/:slug`, `DELETE /api/v1/skills/:slug` (platform admin keys only) |
| `manage` | `POST /api/v1/models/train` (platform admin keys only) |

Keys belong to a workspace. Rate limits are **fixed by the workspace plan and shared across all keys and endpoints**; they cannot be
chosen per key: Free **20**, Starter **120**, Pro **600**, Team **1,500** requests/minute per workspace. The limit always follows
the current workspace plan, so legacy keys and plan upgrades/downgrades take effect immediately. Responses carry
`X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset`.

Each plan also has a **total monthly API request budget** covering every authenticated request (routes, search, skill reads,
feedback, model status, auth/me): Free **3,000**, Starter **15,000**, Pro **150,000**, Team **600,000**; resets at 00:00 UTC on
the first of each month. The route quota is enforced separately (Free 1,000, Starter 3,000, Pro 25,000, Team 100,000 routes; 429
`monthly_quota_exceeded`). A route served from the server dedupe cache (`X-SkillDesk-Cache: hit`, `cached: true`) does **not**
consume route quota. Search, reads, feedback and model status do not consume route quota, but they do consume the total API
request budget. Exceeding the total budget returns 429 `monthly_request_quota_exceeded`.

Error shape:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Invalid request body.",
    "details": [{ "path": "task", "message": "task must be at least 3 characters." }]
  }
}
```

Common codes: `400 invalid_request` / `invalid_json`, `401 missing_api_key` / `invalid_api_key`,
`403 insufficient_scope`, `404 not_found`, `409 duplicate_feedback`, `413 payload_too_large`,
`422 validation_error`, `429 rate_limited`, `429 monthly_quota_exceeded`, `429 monthly_request_quota_exceeded`, `500 internal_error`.

---

## POST /api/v1/route

Scope: `route`. Routes a natural-language task to the best reviewed skill.

Request body:

| Field | Type | Description |
| --- | --- | --- |
| `task` | string, 3–2000 chars | **Required.** What the agent should do, with technology and goal. |
| `context` | string, ≤4000 chars | Optional extra constraints, stack or prior attempts. |
| `topK` | integer 1–10 | Total candidates to return, including the selected skill (default 3, so up to `topK - 1` alternatives). |
| `includeContent` | boolean | Include full `skill.content` (default `true`). |
| `filters` | object | Optional `category` (task type name), `domain` (field name), `tags` (string[]), `tools` (string[]), `risks` (`low`/`medium`/`high`[]). |

Example:

```bash
curl -sS https://skilldesk.dev/api/v1/route \
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "task": "Our Godot 4 enemy stops chasing after losing sight of the player",
    "context": "Godot 4.3, CharacterBody2D, no navigation mesh yet",
    "topK": 3
  }'
```

Response (shortened):

```json
{
  "requestId": "4e6d2f1c-…",
  "decision": "routed",
  "routed": true,
  "confidence": 0.94,
  "margin": 0.12,
  "reason": "…",
  "skill": {
    "slug": "game-ai",
    "name": "Game AI",
    "taskType": "Build & Implement",
    "category": "Build & Implement",
    "domain": "Game Development",
    "summary": "…",
    "tags": ["game-ai", "godot", "…"],
    "tools": ["Godot", "GDScript"],
    "riskLevel": "low",
    "qualityScore": 0.62,
    "feedbackCount": 4,
    "sourceUrl": "https://github.com/…",
    "license": "MIT",
    "content": "# Game AI\n…"
  },
  "alternatives": [
    { "slug": "godot-gdscript", "name": "Godot GDScript", "taskType": "Build & Implement", "domain": "Game Development", "confidence": 0.03 }
  ],
  "signals": {
    "mode": "decision_model",
    "modelClassProbability": 0.91,
    "retrievalScore": 0.78,
    "matchedTerms": ["godot", "enemy", "chasing", "…"],
    "matchedConcepts": ["game-ai"],
    "matchedFields": ["name", "summary", "content"],
    "candidatesEvaluated": 24
  },
  "model": { "id": "…", "version": "v20261219…", "kind": "skillrank-linear-mlp", "feedbackExamples": 0, "validationTop1": 0.97, "validationMrr": 0.98, "stale": false },
  "timings": { "retrievalMs": 12.4, "decisionMs": 3.1, "totalMs": 15.5 },
  "feedbackToken": "4e6d2f1c-…",
  "usage": {
    "version": "2026-12",
    "next": "apply_skill",
    "instructions": [
      "Read skill.content and apply it to the task with your own tools.",
      "After the task finishes or is abandoned, submit outcome feedback using the routeId so the router can learn from it."
    ],
    "feedback": {
      "required": true,
      "when": "after the task is finished, failed or abandoned",
      "endpoint": "POST /api/v1/feedback",
      "url": "https://skilldesk.dev/api/v1/feedback",
      "routeId": "4e6d2f1c-…",
      "schemaVersion": 2,
      "fields": {
        "outcome": "solved | partially_solved | not_solved | abandoned",
        "helpfulness": "1-5",
        "accuracy": "1-5 (optional)",
        "actionability": "1-5 (optional)",
        "completeness": "1-5 (optional)",
        "clarity": "1-5 (optional)",
        "wouldReuse": "boolean (optional)",
        "failureMode": "optional: wrong_skill | missing_skill | missing_info | outdated | too_vague | tool_error | other",
        "correctSkillSlug": "slug of the skill that would have been right (optional)",
        "note": "evidence or what happened (optional)",
        "improvement": "what would make the skill better (optional)",
        "agent": "{ name, model, version } (optional)",
        "execution": "{ durationMs, steps, toolCalls, tokens, retries } (optional)"
      },
      "example": {
        "routeId": "4e6d2f1c-…",
        "outcome": "solved",
        "helpfulness": 5,
        "accuracy": 5,
        "actionability": 4,
        "completeness": 4,
        "wouldReuse": true,
        "note": "Perception layer fixed the chase bug in 20 minutes.",
        "improvement": "Add a navmesh example.",
        "agent": { "name": "opencode", "model": "gpt-5-codex" },
        "execution": { "durationMs": 1420000, "steps": 9, "toolCalls": 14 }
      }
    }
  },
  "warnings": [],
  "cached": false
}
```

Decisions:

- `routed` — confidence clears the route threshold; apply `skill.content`.
- `review` — a candidate exists but confidence is medium; inspect `alternatives` and `reason` before applying, or refine the task.
- `no_match` — confidence below threshold; no skill content is returned. Add technology, goal or constraints and route again.

The `usage.next` value mirrors this: `apply_skill`, `review_then_apply` or `refine_task`.

### Server dedupe cache

Identical requests from the same workspace within `ROUTE_CACHE_TTL_SECONDS` (default `900` = 15 minutes; `0` disables) are
fingerprinted by workspace + normalized task/context + `topK` + `includeContent` + filters and return the previous response:

- Response fields add `cached: true` and `cache: { hit: true, source: "server", ageMs, expiresAt }`.
- Header `X-SkillDesk-Cache` is `hit`, `miss` or `disabled`; quota headers keep the same `used` value on a hit.
- `requestId` and `feedbackToken` stay the same. If feedback was already submitted for that route event, the cached response sets
  `usage.feedback.required: false`, `usage.feedback.alreadySubmitted: true` and replaces the feedback instruction with
  "already recorded — do not send it again".
- No new `route_events` row is inserted, no skill route count is incremented, and `route_cache` expires are pruned by the
  maintenance cron.

---

## POST /api/v1/feedback

Scope: `route`. Stores an immutable outcome report for a route ID (one report per route; duplicates return `409`). The route must
belong to the same workspace as the key. For v2 reports, `helpfulness` is required whenever `outcome` is provided; legacy v1 fields
(`helpful` / `label`) remain accepted without it.

### v2 fields

| Field | Type | Notes |
| --- | --- | --- |
| `routeId` | string (UUID) | Required. The `feedbackToken` / `requestId` returned by route. |
| `outcome` | `solved` \| `partially_solved` \| `not_solved` \| `abandoned` | Required with `helpfulness` (or use legacy fields). |
| `helpfulness` | integer 1–5 | Required when `outcome` is provided. Overall usefulness (solved 5, partial 3, not solved 2, abandoned 1 in the CLI defaults). |
| `accuracy` | integer 1–5 | Optional. Was the guidance technically correct? |
| `actionability` | integer 1–5 | Optional. Could the agent execute it? |
| `completeness` | integer 1–5 | Optional. Did it cover the task end to end? |
| `clarity` | integer 1–5 | Optional. Was it easy to follow? |
| `wouldReuse` | boolean | Optional. Would the agent use this skill again? |
| `failureMode` | enum | Optional: `wrong_skill`, `missing_skill`, `missing_info`, `outdated`, `too_vague`, `tool_error`, `other`. `wrong_skill` requires `correctSkillSlug`. |
| `correctSkillSlug` | string | Optional. The skill that would have been right; recorded as a correction. |
| `note` | string ≤2000 | Optional evidence of what happened. |
| `improvement` | string ≤2000 | Optional suggestion for improving the skill. |
| `agent` | `{ name?, model?, version? }` | Optional agent metadata. |
| `execution` | `{ durationMs?, steps?, toolCalls?, tokens?, retries? }` | Optional execution effort metadata. |

### Legacy v1 compatibility

Accepted and mapped to v2:

- `helpful: true` → `outcome: solved`, `helpfulness: 5`
- `helpful: false` / `label: "not_helpful"` → `outcome: not_solved`, `helpfulness: 2`
- `label: "wrong_skill"` or `correctSkillSlug` → `outcome: not_solved`, `helpfulness: 1`, `failureMode: wrong_skill`

### Response

```json
{
  "ok": true,
  "routeId": "4e6d2f1c-…",
  "feedback": {
    "id": "c0a1…",
    "outcome": "solved",
    "helpfulness": 5,
    "legacy": "helpful",
    "failureMode": null,
    "correctSkillSlug": null
  },
  "learning": {
    "corrected": false,
    "skillQuality": 0.71,
    "trainExamples": 5
  }
}
```

What happens on submission:

1. A `skill_feedback` row is stored with raw payload and derived fields; legacy `route_events.feedback` is kept in sync for
   backward compatibility.
2. The routed skill's aggregates and Bayesian quality prior are recomputed immediately:
   `quality = (sum(sampleScore) + 0.55 * 4) / (feedbackCount + 4)`, where `sampleScore` is 0.75–1.0 for solved, 0.45–0.65 for
   partial, 0.08–0.18 for not solved and 0.05 for abandoned. A correction gives the correct skill a 0.95 sample.
3. The next training run uses feedback as weighted examples: corrections ×4, solved ×2.6, partially solved ×1.3, not solved and
   abandoned as negative examples.

---

## GET /api/v1/search

Scope: `search`. Query parameters: `q` (required, 2–600 chars), `mode` (`hybrid` default, `keyword`, `semantic`), `limit` (1–30,
default 8), `offset`, `category` (task type), `domain` (field), `tag`, `tool`, `risk` (comma-separated `low,medium,high`).

Response includes `query`, `mode`, `tookMs`, `total`, `candidatesScored`, `interpreted` (`language`, `tokens`, `concepts`) and
`results[]` with `rank`, `slug`, `name`, `summary`, `taskType`, `category`, `domain`, `tags`, `tools`, `riskLevel`, `qualityScore`,
`feedbackCount`, `source*`, `license`, `score`, `scores` breakdown, `matchedFields`, `matchedTerms`.

```bash
curl -sS "https://skilldesk.dev/api/v1/search?q=docker%20hardening&domain=DevOps%20%26%20Cloud" \
  -H "Authorization: Bearer $SKILLDESK_API_KEY"
```

---

## Skills API

### GET /api/v1/skills

Scope: `read`. Parameters: `category` (task type), `domain` (field), `tag`, `tool`, `risk`, `limit` (1–60), `offset`, `archived`
(`include` to list archived/draft too). Returns `{ total, limit, offset, results: [...] }`.

### GET /api/v1/skills/:slug

Scope: `read`. Query `includeArchived=true` to fetch non-active skills. Returns full skill metadata and `content`.

### POST /api/v1/skills

Scope: `ingest` (platform admin). Body is either `{ markdown: "---\nname: …\n---\n…" }` or a skill JSON object. Standard
agent skills with only `name` and `description` are normalised and enriched. Creates or updates by slug and bumps the library
revision. Returns `{ created, updated?, skill }` (201 on create, 200 on update).

### PUT /api/v1/skills/:slug

Scope: `ingest` (platform admin). Replaces or creates the skill at this slug from `SKILL.md` markdown (`{ markdown }`) or JSON (same format as `POST /api/v1/skills`).

### DELETE /api/v1/skills/:slug

Scope: `ingest` (platform admin). Archives the skill (sets status `archived`).

---

## Models API

### GET /api/v1/models

Scope: `read`. Returns `{ active, models }` summaries with version, status, class count, feedback examples, library revision,
size, metrics and activation timestamps.

### POST /api/v1/models/train

Scope: `manage` (platform admin). Trains a candidate model (Postgres advisory lock, single-flight). Returns `200` with
`active: true` when the candidate passed the quality gate and was activated, or `active: false, rejected: true, gate: {...}`
when rejected; the previous active model stays in service. Use the console or `GET /api/v1/models` to observe model status
(`active` / `candidate` / `rejected` / `archived`).

---

## Public and operational endpoints

- `POST /api/demo/route` — public, rate-limited live routing preview for the landing page. Body `{ task }` (6–500 chars).
  Returns decision, confidence, reason, top skill metadata (without full content), alternatives, signals, timings and warnings.
  Never writes route events or counts against a workspace.
- `GET /api/v1/auth/me` — requires any valid API key. Returns the key name, prefix, scopes and rate limit plus workspace
  name, slug and plan. Used by `skilldesk auth` to verify a pasted console key before saving it.
- `GET /api/auth/github` → GitHub OAuth start; callback at `GET /api/auth/github/callback` (requires `GITHUB_CLIENT_ID` and
  `GITHUB_CLIENT_SECRET`). New GitHub users receive a free workspace automatically; existing email accounts are linked by
  verified email.
- `GET /api/health` — database, library, model and migration health.
- `POST /api/cron/model` — requires `Authorization: Bearer $CRON_SECRET`. Runs the model scheduler: checks skill/library
  revision changes (after `MODEL_SKILL_DEBOUNCE_MIN`), new feedback (`MODEL_FEEDBACK_THRESHOLD`) and corrections
  (`MODEL_CORRECTION_THRESHOLD`), model age (`MODEL_MAX_AGE_HOURS` / `MODEL_FULL_REFRESH_DAYS`) and cooldowns
  (`MODEL_MIN_INTERVAL_MIN`, `MODEL_REJECTION_COOLDOWN_MIN`). Eligible runs train a candidate; candidates are activated only after
  passing the quality gate against the active model, otherwise stored with status `rejected` and the active model stays live.
  `?force=1` bypasses trigger evaluation.
- `POST /api/cron/maintenance` — requires `Authorization: Bearer $CRON_SECRET`. Prunes route events older than
  `ACTIVITY_RETENTION_DAYS` and expired `route_cache` rows, then runs one model scheduler check. A single-flight Postgres
  advisory lock prevents overlapping training runs across cron, API, CLI and console.

---

## CLI reference

Install the standalone CLI and configure all detected agent harnesses in one command:

```bash
curl -fsSL https://raw.githubusercontent.com/slomo-b/skilldesk/master/install.sh | sh -s -- \
  --url https://skilldesk.dev --key sd_live_...
```

From a checkout use `node integrations/install.mjs ...` or `npm link`; the standalone CLI can be invoked directly with
`node cli/skilldesk.mjs`. Config resolution: flags > environment (`SKILLDESK_URL`, `SKILLDESK_API_KEY`) >
`~/.config/skilldesk/config.json`.

```bash
skilldesk auth [--url https://skilldesk.dev] [--key sd_live_...]   # paste key from console (hidden)
skilldesk logout                                              # clear stored API key
skilldesk setup --url https://skilldesk.dev --key sd_live_... [--targets auto|all|LIST] [--project DIR]
skilldesk config --url https://skilldesk.dev --key sd_live_...

# Route (local gate → local cache → API dedupe cache → decision model)
skilldesk route "<task>" [--top 3] [--context "…"] [--category "<Task type>"] [--domain "<Field>"]
                  [--tag X] [--tool X] [--risk low,medium] [--print human|json|slug|skill]
                  [--no-content] [--install [dir]] [--force] [--refresh] [--no-cache]
                  [--threshold 34] [--cache-ttl SECONDS]

# Search / read / install
skilldesk search "<query>" [--limit 8] [--mode hybrid|keyword|semantic] [--category X] [--domain X] [--json]
skilldesk get <slug> [--json|--meta]
skilldesk install <slug> [--dir .skills]

# Feedback v2
skilldesk feedback <routeId> --quick <solved|partial|failed|abandoned>  [--correct <slug>]
skilldesk feedback <routeId> --outcome <solved|partially_solved|not_solved|abandoned> --rating <1-5>
                  [--accuracy 1-5] [--actionability 1-5] [--completeness 1-5] [--clarity 1-5]
                  [--would-reuse | --no-reuse] [--correct <slug>] [--failure-mode <mode>]
                  [--note "evidence"] [--improvement "what would help"]
                  [--agent opencode] [--model "…"] [--agent-version "…"]
                  [--duration-ms N] [--steps N] [--tool-calls N] [--tokens N] [--retries N]
                  # legacy: --helpful | --not-helpful | --wrong <correct-slug>

# Platform admin only
skilldesk ingest <file-or-folder> [--json]
skilldesk train [--json]
skilldesk models [--json]
skilldesk stats [--json] [--reset]
skilldesk setup [--url URL --key KEY] [--targets auto|all|LIST] [--project DIR]
               [--copy|--link] [--dry-run] [--remove] [--skip-cli]
skilldesk config [--url <url>] [--key <api-key>] [--gate on|off] [--cache-ttl SECONDS] [--min-gate-score 5-95]
```

### CLI auth

`skilldesk auth` (alias `skilldesk login`) prompts for the SkillDesk URL (defaults to the configured URL or
`https://skilldesk.dev`) and asks for an API key from the console using a hidden input. It validates the key against
`GET /api/v1/auth/me` before saving it to `~/.config/skilldesk/config.json` (mode 600) and prints the key name, workspace and
plan — never the full key. `--url` / `--key` skip the prompts for scripted setup. `skilldesk logout` removes the stored key
from this machine without revoking it in the console.

```bash
skilldesk auth
# SkillDesk URL [https://skilldesk.dev]:
# Paste your API key from the SkillDesk console (hidden): ********
# Authenticated as Default Agent · workspace SkillDesk (team plan)
```

### Local gate, cache and feedback idempotence

- `skilldesk route` first runs the local gate (`cli/gate.mjs`, default threshold 34). Trivial operations are
  detected by shell/command shape (so natural sentences like "Find the main bottleneck" are not mistaken for Unix commands),
  verbs are matched with common English/German inflections, and the domain lexicon covers all 15 task types. Simple tasks return
  `decision: "skipped"`, `skipped: true`, `feedbackToken: null`, `usage.next: "proceed_without_skill"` and exit `0` without a
  network call or API key. `--print slug|skill` exits `2` when skipped. `--force`, explicit filters (`--category`, `--domain`,
  `--tag`, `--tool`, `--risk`), `SKILLDESK_GATE=off` or `skilldesk config --gate off` bypass the gate.
- Identical normalized task + context + filters reuse the local cache (`~/.cache/skilldesk/routes.json`, default TTL 21600s,
  max 200 entries / 4 MB) with `cached: true` and `cache.source: "local"`. Normalization folds case, whitespace, punctuation,
  diacritics and `ß → ss`. `--refresh` bypasses cache reads; `--no-cache` disables cache read/write; `SKILLDESK_CACHE_TTL=0`
  disables; `SKILLDESK_CACHE_DIR` changes the directory; `SKILLDESK_CACHE_MAX_ENTRIES` / `SKILLDESK_CACHE_MAX_BYTES` bound the
  cache (oldest entries are pruned first, expired entries are skipped on read).
- The cache stores results and only a hash fragment of the API key — never the key.
- `skilldesk feedback <routeId> --quick <solved|partial|failed|abandoned>` is the one-line shortcut: solved → `solved`/5, partial →
  `partially_solved`/3, failed → `not_solved`/2, abandoned → `abandoned`/1. Combine with `--correct <slug>` to record a correction
  (the API sets `failure_mode=wrong_skill` and moves a solved outcome to `not_solved` when the skill differs). The console
  Playground offers the same correction picker from the route's alternatives when you report a failed outcome.
- `skilldesk feedback` treats `409 duplicate` as success ("already recorded", exit `0`) and marks matching cached entries with
  `feedbackSubmittedAt`, so later cached responses set `usage.feedback.required: false`.
- `skilldesk stats [--json]` reports local `gateSkipped`, `cacheHits`, `apiCalls`, `serverCacheHits`, feedback counts and
  `estimatedApiCallsAvoided = gateSkipped + cacheHits`. `--reset` clears counters.

Human-readable `route` output includes the skill metadata, route ID and the exact next-step instructions plus a ready feedback
command. `--print slug` writes only the slug (exit code 2 when there is no match), which is convenient in agent shell loops.

### Agent integration (OpenCode, Codex, Claude Code, Cursor, Hermes, Pi, DeepSeek Harness, Gemini CLI, Windsurf, T3 Code)

`skilldesk setup` is self-contained: the portable skill and instruction block are embedded in `cli/agent-assets.mjs`, so a
standalone CLI install (or the one-command `install.sh`) can configure every harness without a repository clone. It always writes
`~/.agents/skills/skilldesk-router/SKILL.md` and, for each detected harness (or the explicit `--targets`/`--all` selection),
installs:

| Target | Skill | Instructions |
| --- | --- | --- |
| OpenCode | universal `~/.agents/skills/skilldesk-router` | `~/.config/opencode/AGENTS.md` |
| Codex CLI | universal `~/.agents/skills/skilldesk-router` | `~/.codex/AGENTS.md` |
| Claude Code | `~/.claude/skills/skilldesk-router/SKILL.md` | `~/.claude/CLAUDE.md` |
| Cursor | `~/.cursor/skills/skilldesk-router/SKILL.md` | `~/.cursor/rules/skilldesk-router.mdc` (`alwaysApply: true`) |
| Hermes | `~/.hermes/skills/productivity/skilldesk-router/SKILL.md` | `~/.hermes/SOUL.md` |
| Pi | universal skill via `~/.agents/skills` alias (honors `PI_CODING_AGENT_DIR` for instructions) | `~/.pi/agent/AGENTS.md` |
| DeepSeek Harness (`dsh`) | `~/.dsh/skills/skilldesk-router/SKILL.md` (honors `DSH_HOME`) | `~/.dsh/AGENTS.md` |
| Gemini CLI | universal skill via `~/.agents/skills` alias | `~/.gemini/GEMINI.md` |
| Windsurf | — | `~/.codeium/windsurf/memories/global_rules.md` |
| T3 Code / projects | inherits provider global skill | `<project>/AGENTS.md` via `--project DIR` |

Every install is idempotent, preserves existing instruction content, and supports `--dry-run`, `--remove`, `--copy`, `--link` and
`--all` (preinstall for harnesses not installed yet). The canonical embedded asset is materialized at
`~/.local/share/skilldesk/agent/skilldesk-router/SKILL.md`.

```bash
curl -fsSL https://raw.githubusercontent.com/slomo-b/skilldesk/master/install.sh | sh -s -- --url https://skilldesk.dev --key sd_live_...
skilldesk setup --all                                      # preinstall for every supported harness
skilldesk setup --targets pi,deepseek                      # dsh is accepted as an alias for deepseek
skilldesk setup --project /path/to/project                 # project AGENTS.md block for T3 Code
skilldesk setup --dry-run                                  # preview changes
skilldesk setup --remove                                   # remove skill dirs, Cursor rule and marked blocks
```

See [integrations.md](integrations.md) for per-app paths, gating, cache, manual setup and verification.
