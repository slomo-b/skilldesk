# Agent Integrations: OpenCode, Codex, T3 Code, Hermes

SkillDesk is designed to plug into any agent that can run shell commands. The fastest integration is **one CLI + one
skill + one instruction block** — no per-app SDK, no proxy and no extra model call.

## How it works

```text
Agent starts a substantial task (once per task, not per step)
        │
        ├─ instruction block + skill: route only substantial work
        ▼
  skilldesk route "<task summary>" --print json
        │
        ├─ 1. LOCAL GATE (no network): trivial task?
        │      └─ decision: skipped → proceed without a skill, no feedback
        ├─ 2. LOCAL CACHE (no network): same task/context/filters seen recently?
        │      └─ cached: true → reuse skill, no new API route
        ▼
  3. API POST /api/v1/route
        ├─ server dedupe cache (15 min): identical request returns cached: true, no quota
        ├─ SkillDesk returns decision + skill.content + usage contract + feedbackToken
        ▼
  Agent applies skill.content as guidance for the whole task with its own tools
        │
        ▼
  Only if usage.feedback.required is true:
  skilldesk feedback <feedbackToken> --outcome solved --rating 5 ...
        │
        └─ quality prior updated immediately; feedback stored for next training run
```

## Cost control: only route when it is worth it

A route call should be the exception for simple work, not a tax on every message. SkillDesk uses four layers:

| Layer | Where | What it prevents | Default |
| --- | --- | --- | --- |
| **One route per task** | Agent contract | Re-routing every message, tool call or sub-step | Instruction in skill + AGENTS/SOUL block |
| **Local gate** | `cli/gate.mjs` in the CLI | Network calls for greetings, simple shell/file ops, short factual questions, typo/rename edits, tiny vague requests | On, threshold 38 |
| **Local route cache** | `~/.cache/skilldesk/routes.json` | Repeated API calls for the same task/context/filters | 6 hours (21,600s), up to 200 entries |
| **Server dedupe cache** | Postgres `route_cache` | Duplicate direct API calls, retries and multi-agent repeats within the window; cache hits do not consume monthly quota | 15 minutes (900s) |

### Local gate

`skilldesk route` evaluates the task (and optional `--context`) locally in under 5 ms before touching the network. It skips with:

```json
{
  "decision": "skipped",
  "skipped": true,
  "feedbackToken": null,
  "gate": { "score": 8, "threshold": 38, "reason": "trivial_operation" },
  "usage": { "next": "proceed_without_skill", "feedback": { "required": false } }
}
```

Skipped tasks need no API key, do not create a route event and need no feedback. Agents should honor `decision: skipped` and
proceed directly. The gate only skips clearly small tasks; explicit filters (`--category`, `--domain`, `--tag`, `--tool`,
`--risk`), `--force`, `SKILLDESK_GATE=off` or `skilldesk config --gate off` bypass it. Tune with
`SKILLDESK_GATE_THRESHOLD` or `skilldesk config --min-gate-score N` (5–95). Passing substantial `--context` raises the score, so
short task titles with rich context still route.

### Local cache and stats

Identical normalized task + context + filters reuse the previous response with `cached: true`, `cache.source: "local"` and no
network call. Flags: `--refresh` (force a new route), `--no-cache` (disable read/write), `--cache-ttl SECONDS`,
`SKILLDESK_CACHE_TTL=0` (disable), `SKILLDESK_CACHE_DIR` (alternative directory). The cache stores only route results and a hash
of the API key prefix — never the key itself. Feedback sent through the CLI marks cached entries, so later cached responses set
`usage.feedback.required: false` and `usage.feedback.alreadySubmitted: true`.

```bash
skilldesk stats            # local skipped/cache/API-call counters
skilldesk stats --json     # machine-readable; includes estimatedApiCallsAvoided
skilldesk stats --reset
```

### Server dedupe

Direct API callers get the same protection: `POST /api/v1/route` fingerprints workspace + normalized task/context/filters/topK/
includeContent. A repeated request inside `ROUTE_CACHE_TTL_SECONDS` (default 900) returns the previous response with
`cached: true`, `X-SkillDesk-Cache: hit`, the same `feedbackToken`, and does not insert a route event or decrement quota. Cache
hits remain available even when the workspace is over quota. `feedback` is idempotent in the CLI: a `409` duplicate exits 0 with
"already recorded". The maintenance cron prunes expired cache rows.

The three portable pieces are:

1. **CLI** — `cli/skilldesk.mjs` + `cli/gate.mjs` (zero dependencies, Node.js 20+), exposed as `skilldesk` via
   `~/.local/bin/skilldesk` or `npm link`. Uses `SKILLDESK_URL` / `SKILLDESK_API_KEY` or `~/.config/skilldesk/config.json`.
   Runs the local gate and cache before any network call.
2. **Universal skill** — [`integrations/skilldesk-router/SKILL.md`](../integrations/skilldesk-router/SKILL.md). It contains the
   full agent contract: route once per substantial task, skip trivial work, honor `skipped` / `cached`, interpret `routed` /
   `review` / `no_match`, apply the skill and report outcome feedback only when required.
3. **Instruction block** — [`integrations/agents-snippet.md`](../integrations/agents-snippet.md). A short, marker-delimited block
   that makes agents route substantial work once per task and stay quiet on trivial work.

## One-command installer

From a clone of this repository:

```bash
# Save credentials (optional; skips if already configured) and install for detected apps
node integrations/install.mjs --url https://skilldesk.dev --key sd_live_...

# Or point at the current production host:
node integrations/install.mjs --url https://skilldesk.169.58.168.180.sslip.io --key sd_live_...

# Also add the project instruction block for T3 Code / project-scoped agents
node integrations/install.mjs --project /path/to/your/project

# Preview changes
node integrations/install.mjs --dry-run

# Remove skill files and marker blocks
node integrations/install.mjs --remove
```

The installer is idempotent. It reads the skill and snippet from `integrations/`, links `~/.local/bin/skilldesk` when no
`skilldesk` binary exists, optionally writes `~/.config/skilldesk/config.json` (mode 600, key never printed), and installs:

| Target | Skill location | Instructions |
| --- | --- | --- |
| **OpenCode** (V2) | `~/.agents/skills/skilldesk-router/SKILL.md` (compatibility location also used by Codex) | `~/.config/opencode/AGENTS.md` marked block |
| **Codex CLI** | `~/.agents/skills/skilldesk-router/SKILL.md` (official user skill location) | `~/.codex/AGENTS.md` marked block |
| **Hermes** | `~/.hermes/skills/productivity/skilldesk-router/SKILL.md` | `~/.hermes/SOUL.md` marked block |
| **T3 Code** | inherits provider global skill/instructions; project block via `--project DIR` | `<project>/AGENTS.md` marked block |

OpenCode also accepts `~/.config/opencode/skills` as a canonical location and `.opencode/skills` per project; the shared
`~/.agents/skills` folder is enough and covers both OpenCode and Codex at once.

## Per-app details

### OpenCode (V2)

- **Skill discovery:** `~/.agents/skills/skilldesk-router/SKILL.md` is auto-discovered (documented compatibility source), alongside
  `~/.config/opencode/skills` and project `.opencode/skills`.
- **Persistent guidance:** `~/.config/opencode/AGENTS.md` is loaded in every session; config changes are picked up live, no restart
  required. The installer adds a `<!-- skilldesk:start -->` block; project `AGENTS.md` works too.
- **Usage:** the agent calls `skilldesk route ... --print json` via its shell/tool, or you can invoke `@skilldesk-router`
  explicitly to load the contract in a session.
- **Optional:** add `"instructions": ["~/path/to/snippet.md"]` to `opencode.json` if you prefer not to touch `AGENTS.md`.

### Codex CLI

- **Skill discovery:** `$HOME/.agents/skills` is the official user skill location (`.agents/skills` in repos also works). Existing
  system skills live in `~/.codex/skills/.system`; leave them alone.
- **Persistent guidance:** Codex reads `~/.codex/AGENTS.md` globally and project `AGENTS.md` chain from repo root down. Restart
  Codex after installing/changing skills if they do not appear; `codex debug prompt-input` renders the model-visible prompt input
  offline for verification.
- **Note:** Codex 0.176+ omits skill descriptions from the initial skill list by default; the installer's AGENTS.md block + explicit
  `skilldesk-router` name ensure the behavior does not depend on description text.

### T3 Code

- T3 Code injects project `AGENTS.md` instructions into threads (the current SkillDesk thread itself receives them).
- Install the global skill/instructions for the provider T3 Code uses (OpenCode or Codex), then add the project block with
  `node integrations/install.mjs --project /path/to/project` or append `integrations/agents-snippet.md` to that project's
  `AGENTS.md`.
- No T3-specific plugin or MCP server is needed: the agent already has shell/tool access in T3 threads.

### Hermes

- **Skill discovery:** user skills live under `~/.hermes/skills/<category>/<name>/SKILL.md`; the installer puts the skill in
  `~/.hermes/skills/productivity/skilldesk-router/SKILL.md`. Verify with `hermes skills list | grep skilldesk`; new sessions see it
  automatically, or use `/reset` / `hermes --now` semantics from Hermes docs after installing.
- **Persistent guidance:** Hermes loads `~/.hermes/SOUL.md` in every session, and `AGENTS.md` chains inside project directories.
  The installer appends a marker block to `~/.hermes/SOUL.md` and can add project `AGENTS.md` via `--project`.
- Hermes' `terminal` tool runs `skilldesk` like any other CLI; no MCP server is required.

## Manual setup (without installer)

```bash
# 1. Install CLI on PATH
ln -s /path/to/skilldesk/cli/skilldesk.mjs ~/.local/bin/skilldesk

# 2. Configure URL + workspace key
skilldesk config --url https://skilldesk.dev --key sd_live_...

# 3. Copy the universal skill
mkdir -p ~/.agents/skills/skilldesk-router
cp /path/to/skilldesk/integrations/skilldesk-router/SKILL.md ~/.agents/skills/skilldesk-router/SKILL.md
mkdir -p ~/.hermes/skills/productivity/skilldesk-router
cp /path/to/skilldesk/integrations/skilldesk-router/SKILL.md ~/.hermes/skills/productivity/skilldesk-router/SKILL.md

# 4. Append integrations/agents-snippet.md to:
#    ~/.config/opencode/AGENTS.md, ~/.codex/AGENTS.md,
#    ~/.hermes/SOUL.md and/or your project's AGENTS.md
```

## Verification

```bash
skilldesk config
# URL: https://skilldesk.169.58.168.180.sslip.io
# API key: sd_live_ab12... (from config)

skilldesk route "hi" --print json          # decision: skipped, no network call
skilldesk route "Our Godot 4 enemy stops chasing after losing sight of the player" --print json
skilldesk stats --json                      # gate skips + cache hits vs API calls
skilldesk feedback <feedbackToken> --outcome solved --rating 5 --accuracy 5 --would-reuse --note "tested"
hermes skills list | grep skilldesk
codex debug prompt-input "hello" | grep -i skilldesk   # optional offline prompt check
```

## Why not MCP or hooks first?

- **CLI + skill** works identically across all four apps, requires no OAuth/MCP registration, and keeps the agent in control of
  when to route. The API payload is small and routing takes ~15 ms.
- A local **MCP server** (`route_task`, `submit_feedback` tools) is a good phase-2 option for apps where shell access is restricted
  or for stricter tool schemas; it would wrap the same two endpoints.
- **Hooks** that auto-route every prompt are not recommended as the default: they add latency, make feedback correlation harder and
  can route tasks the agent shouldn't outsource. The instruction block already makes routing proactive without intercepting the
  prompt pipeline.

## API test checklist

When testing a fresh deployment or key, verify:

1. `GET /api/health` returns `status: ok`, active model and skill count.
2. `POST /api/v1/route` returns `decision` (`routed` / `review` / `no_match`), `confidence`, `skill` (unless `no_match`),
   `feedbackToken` and `usage` (`next`, `instructions`, `feedback` with schema version 2 and example).
3. `skill.content` is present when `includeContent` is true and omitted when false; `alternatives` length is at most `topK - 1`
   (topK counts the selected skill plus alternatives).
4. `POST /api/v1/feedback` v2 accepts outcome, helpfulness, dimensions, failure mode, correction, agent and execution metadata;
   returns `{ ok: true, feedback, learning }`; duplicates return `409`.
5. Feedback updates the skill's quality prior and appears in console Activity / Feedback intel.
6. Legacy v1 feedback (`helpful` / `label`) still works.
7. Error contract: missing key `401`, missing scope `403`, invalid payload `422`, unknown route/skill `404`, quota `429
   monthly_quota_exceeded`.
8. CLI matches the API: `route --print json|slug|skill`, `feedback` v2 flags, `search`, `get`, `install`, `models`, `stats`.
9. Gate and cache: `skilldesk route "hi" --print json` returns `decision: skipped` without network; running the same substantial
   task twice sends one API request and the second response has `cached: true`; `stats` reports the avoided calls.
10. Server dedupe: two identical `POST /api/v1/route` requests within the TTL return `cached: true` on the second and a stable
    `X-SkillDesk-Quota-Used` header; duplicate feedback returns `409` while the CLI exits 0.
