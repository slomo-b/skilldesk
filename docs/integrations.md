# Agent Integrations: OpenCode, Codex, T3 Code, Hermes

SkillDesk is designed to plug into any agent that can run shell commands. The fastest integration is **one CLI + one
skill + one instruction block** — no per-app SDK, no proxy and no extra model call.

## How it works

```text
Agent starts a non-trivial task
        │
        ├─ instruction block (AGENTS.md / SOUL.md / skill description)
        │    tells the agent to route the task first
        ▼
  skilldesk route "<task summary>" --print json
        │
        ├─ SkillDesk returns decision + skill.content + usage contract + feedbackToken
        ▼
  Agent applies skill.content as guidance with its own tools
        │
        ▼
  skilldesk feedback <feedbackToken> --outcome solved --rating 5 ...
        │
        └─ quality prior updated immediately; feedback stored for next training run
```

The three portable pieces are:

1. **CLI** — `cli/skilldesk.mjs` (zero dependencies, Node.js 20+), exposed as `skilldesk` via `~/.local/bin/skilldesk` or
   `npm link`. Uses `SKILLDESK_URL` / `SKILLDESK_API_KEY` or `~/.config/skilldesk/config.json`.
2. **Universal skill** — [`integrations/skilldesk-router/SKILL.md`](../integrations/skilldesk-router/SKILL.md). It contains the
   full agent contract: when to route, how to interpret `routed` / `review` / `no_match`, how to apply the skill and how to report
   outcome feedback.
3. **Instruction block** — [`integrations/agents-snippet.md`](../integrations/agents-snippet.md). A short, marker-delimited block
   that makes agents call SkillDesk proactively on every non-trivial task.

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

skilldesk route "Our Godot 4 enemy stops chasing after losing sight of the player" --print json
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
8. CLI matches the API: `route --print json|slug|skill`, `feedback` v2 flags, `search`, `get`, `install`, `models`.
