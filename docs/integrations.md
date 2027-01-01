# Agent Integrations: OpenCode, Codex, Claude Code, Cursor, Hermes, Pi, DeepSeek Harness, Gemini CLI, Windsurf, T3 Code

SkillDesk plugs into any agent that can run shell commands. A new user needs **one command**: it installs a standalone CLI,
writes the SkillDesk skill and instruction block for every detected harness, and configures the local gate and cache. No
repository clone, per-app SDK, proxy or extra model call is required.

## How it works

```text
Agent starts a substantial task (once per task, not per step)
        │
        ├─ installed skill + instruction block tell the agent to route substantial work once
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
  skilldesk feedback <feedbackToken> --quick solved
        │
        └─ quality prior updated immediately; feedback stored for next training run
```

## One-command install

Requirements: Node.js 20+, `curl` or `wget`. From a shell:

```bash
curl -fsSL https://raw.githubusercontent.com/slomo-b/skilldesk/master/install.sh | sh -s -- \
  --url https://skilldesk.dev \
  --key sd_live_...
```

That command:

1. Downloads the standalone CLI files into `~/.local/share/skilldesk/cli/` (`skilldesk.mjs`, `gate.mjs`, `agent-assets.mjs`,
   `agent-setup.mjs`) and links `~/.local/bin/skilldesk`.
2. Runs `skilldesk setup`, which writes the embedded skill into `~/.agents/skills/skilldesk-router/SKILL.md` and configures every
   harness it detects on the machine (see the table below).
3. Saves `~/.config/skilldesk/config.json` (mode 600) with the URL and key. The key is never printed.

The same command works from a checkout:

```bash
node integrations/install.mjs --url https://skilldesk.dev --key sd_live_...
# or, after linking the CLI yourself:
skilldesk setup --url https://skilldesk.dev --key sd_live_...
```

If a harness will be installed later, preinstall for all supported targets now:

```bash
skilldesk setup --all
# or target specific harnesses:
skilldesk setup --targets claude,cursor,codex
```

Re-run `skilldesk setup` after installing a new harness or updating the CLI; it is fully idempotent. Other options:

| Option | Purpose |
| --- | --- |
| `--project DIR` | Also upsert the agent block into `DIR/AGENTS.md` (T3 Code or any project); repeatable |
| `--copy` / `--link` | Copy skill files (default) or symlink target skill dirs to the canonical asset |
| `--targets auto\|all\|LIST` | Detect installed harnesses (default), preinstall all, or select a comma-separated subset (`dsh` is accepted as an alias for `deepseek`) |
| `--dry-run` | Print planned changes without writing |
| `--remove` | Remove installed skill dirs, Cursor rule file and all marked instruction blocks |
| `--skip-cli` | Do not create `~/.local/bin/skilldesk` |

The installer is idempotent and preserves existing instruction content. It never overwrites an unrelated `skilldesk` binary in
`~/.local/bin`.

### Installed targets

| Harness | Detection | Skill location | Instructions / rule |
| --- | --- | --- | --- |
| **Universal** | always | `~/.agents/skills/skilldesk-router/SKILL.md` | shared by skill-aware agents (OpenCode, Codex, Cursor, Gemini, Pi, DeepSeek, …) |
| **OpenCode** | `~/.config/opencode` | universal skill | `~/.config/opencode/AGENTS.md` marked block |
| **Codex CLI** | `~/.codex` | universal skill | `~/.codex/AGENTS.md` marked block |
| **Claude Code** | `~/.claude` | `~/.claude/skills/skilldesk-router/SKILL.md` | `~/.claude/CLAUDE.md` marked block |
| **Cursor** | `~/.cursor` | `~/.cursor/skills/skilldesk-router/SKILL.md` | `~/.cursor/rules/skilldesk-router.mdc` (`alwaysApply: true`) |
| **Hermes** | `~/.hermes` | `~/.hermes/skills/productivity/skilldesk-router/SKILL.md` | `~/.hermes/SOUL.md` marked block |
| **Pi** | `~/.pi` (or `PI_CODING_AGENT_DIR`) | universal skill (`~/.agents/skills` alias) | `~/.pi/agent/AGENTS.md` marked block |
| **DeepSeek Harness (`dsh`)** | `~/.dsh` (or `DSH_HOME`) | `~/.dsh/skills/skilldesk-router/SKILL.md` | `~/.dsh/AGENTS.md` marked block |
| **Gemini CLI** | `~/.gemini` | universal skill (`~/.agents/skills` alias) | `~/.gemini/GEMINI.md` marked block |
| **Windsurf** | `~/.codeium/windsurf` | — | `~/.codeium/windsurf/memories/global_rules.md` marked block |
| **T3 Code** | `--project DIR` or global provider | inherits provider's global skill | `<project>/AGENTS.md` marked block via `--project` |

The canonical skill asset is also materialized at `~/.local/share/skilldesk/agent/skilldesk-router/SKILL.md`, so `--link` and
standalone CLI installs work without a repository checkout. The skill frontmatter name is `skilldesk-router`.

## Cost control: only route when it is worth it

A route call should be the exception for simple work, not a tax on every message. SkillDesk uses four layers:

| Layer | Where | What it prevents | Default |
| --- | --- | --- | --- |
| **One route per task** | Agent contract | Re-routing every message, tool call or sub-step | Instruction in skill + AGENTS/SOUL block |
| **Local gate** | `cli/gate.mjs` in the CLI | Network calls for greetings, simple shell/file ops, short factual questions, typo/rename edits, tiny vague requests | On, threshold 34 |
| **Local route cache** | `~/.cache/skilldesk/routes.json` | Repeated API calls for the same task/context/filters | 6 hours (21,600s), up to 200 entries / 4 MB |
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
proceed directly. The gate only skips clearly small tasks: trivial-operation patterns require shell/command or tiny-edit shape,
verbs match common English/German inflections (stem-based) and the domain vocabulary spans all 15 task types. Explicit filters (`--category`, `--domain`, `--tag`, `--tool`,
`--risk`), `--force`, `SKILLDESK_GATE=off` or `skilldesk config --gate off` bypass it. Tune with
`SKILLDESK_GATE_THRESHOLD` or `skilldesk config --min-gate-score N` (5–95). Passing substantial `--context` raises the score, so
short task titles with rich context still route. Run `npm run benchmark:gate` to check the gate against the 107 routing
benchmark tasks (must all route) and the 79-case trivial corpus (must all skip).

### Local cache and stats

Identical normalized task + context + filters reuse the previous response with `cached: true`, `cache.source: "local"` and no
network call. Normalization folds case, whitespace, punctuation, diacritics (`Prüfe` = `prufe`) and `ß` → `ss`. Flags:
`--refresh` (force a new route), `--no-cache` (disable read/write), `--cache-ttl SECONDS`, `SKILLDESK_CACHE_TTL=0` (disable),
`SKILLDESK_CACHE_DIR` (alternative directory). The cache is bounded to 200 entries and 4 MB
(`SKILLDESK_CACHE_MAX_ENTRIES`, `SKILLDESK_CACHE_MAX_BYTES`); oldest entries are pruned first, expired entries are ignored lazily
on read. `skilldesk stats --json` reports `cacheEntries`, `cacheBytes` and the configured limits. The cache stores only route
results and a hash of the API key prefix — never the key itself. Feedback sent through the CLI marks cached entries, so later cached responses set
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

## Per-app details

### OpenCode (V2)

- Skill discovery: `~/.agents/skills/skilldesk-router/SKILL.md` is auto-discovered, alongside `~/.config/opencode/skills` and
  project `.opencode/skills`.
- Persistent guidance: `~/.config/opencode/AGENTS.md` is loaded in every session; config changes are picked up live.
- Usage: the agent calls `skilldesk route ... --print json` via its shell/tool, or invoke `@skilldesk-router` explicitly.

### Codex CLI

- Skill discovery: `$HOME/.agents/skills` is the official user skill location; project `.agents/skills` also works.
- Persistent guidance: Codex reads `~/.codex/AGENTS.md` globally and project `AGENTS.md` from the repo root down. Restart Codex
  after installing/changing skills if they do not appear; `codex debug prompt-input` renders the prompt input offline for
  verification.
- Codex 0.176+ omits skill descriptions from the initial skill list by default; the AGENTS.md block + explicit `skilldesk-router`
  name keep the behaviour independent of description text.

### Claude Code

- Personal skills: `~/.claude/skills/skilldesk-router/SKILL.md`; Claude also reads `~/.claude/CLAUDE.md` in every session.
- The installer upserts a marked block into `~/.claude/CLAUDE.md` and preserves existing content.
- Invoke `/skilldesk-router` or let Claude auto-load the skill when a task matches its description.

### Cursor

- User skills: `~/.cursor/skills/skilldesk-router/SKILL.md` (Cursor also reads `~/.agents/skills`).
- Rule: `~/.cursor/rules/skilldesk-router.mdc` with `alwaysApply: true` frontmatter, so Cursor includes the routing policy in
  every session. User Rules UI remains untouched.
- Project rules can still be added in `.cursor/rules/*.mdc`; `AGENTS.md` works alongside them.

### Pi

- Agent directory: `~/.pi/agent` (override with `PI_CODING_AGENT_DIR`; `skilldesk setup` honors it for detection and target paths).
- Skill: the universal `~/.agents/skills/skilldesk-router/SKILL.md` is discovered via Pi's `~/.agents/skills` support, so the installer
  does not create a duplicate under `~/.pi/agent/skills` (which would cause a name-collision warning).
- Instructions: marked block in `~/.pi/agent/AGENTS.md`. If an `AGENTS.override.md` exists in the agent directory, Pi uses that
  instead — move or copy the block there, or remove the override.
- Pi loads user skills at startup; run `/reload` in an active session or use `/skill:skilldesk-router` to force it.

### DeepSeek Harness (`dsh`)

- Harness home: `~/.dsh` (override with `DSH_HOME`; `skilldesk setup` honors it).
- Skill: `~/.dsh/skills/skilldesk-router/SKILL.md`; DSH also discovers the shared `~/.agents/skills` root.
- Instructions: marked block in `~/.dsh/AGENTS.md` (DSH's user-global instruction file; it also reads
  `~/.agents/AGENTS.md`). Existing content is preserved.
- `deepseek` and `dsh` are interchangeable target names in `--targets`.

### Gemini CLI

- Context file: `~/.gemini/GEMINI.md` marked block.
- Skill: the universal `~/.agents/skills/skilldesk-router/SKILL.md` is discovered via the `~/.agents/skills` alias, so no duplicate
  copy is needed under `~/.gemini/skills`. Use `/skills list` to confirm.

### Windsurf

- Global rules: `~/.codeium/windsurf/memories/global_rules.md` (always on, no frontmatter). The installer appends its marker block
  and preserves existing rules; the snippet stays well below Windsurf's 6,000-character limit.

### Hermes

- Skill discovery: `~/.hermes/skills/productivity/skilldesk-router/SKILL.md`; verify with `hermes skills list | grep skilldesk`.
- Persistent guidance: `~/.hermes/SOUL.md` marked block. New sessions see it automatically; use `/reset` if needed.

### T3 Code

- T3 Code injects project `AGENTS.md` instructions into threads; the current SkillDesk thread itself receives them.
- Global skill/instructions come from the provider T3 Code uses (OpenCode, Codex, Claude, Pi, DeepSeek, …). Add the project block with
  `skilldesk setup --project /path/to/project` or `node integrations/install.mjs --project /path/to/project`.
- No T3-specific plugin or MCP server is needed: the agent already has shell/tool access in T3 threads.

## Any other agent

Any agent that can run a shell command can use `skilldesk route` directly. For harnesses not listed above, run
`skilldesk setup --project DIR` to write the marked block into a project `AGENTS.md`, or point the agent at
`~/.agents/skills/skilldesk-router/SKILL.md`. The embedded instruction block is also available at
`~/.local/share/skilldesk/agent/agents-snippet.md`.

## Manual setup (without the installer)

```bash
# 1. Link CLI on PATH (or copy the four cli/*.mjs files)
ln -s /path/to/skilldesk/cli/skilldesk.mjs ~/.local/bin/skilldesk

# 2. Configure URL + workspace key and install skill/instructions
skilldesk setup --url https://skilldesk.dev --key sd_live_... --all
skilldesk setup --project /path/to/project
```

## Verification

```bash
skilldesk config
# URL, API key prefix, local gate/cache settings and config path (never the full key)

skilldesk setup --dry-run
skilldesk route "hi" --print json
# decision: skipped, no network, usage.next: proceed_without_skill

skilldesk route "Our Godot 4 enemy stops chasing after losing sight of the player" --print json
skilldesk feedback <feedbackToken> --quick solved          # or --outcome solved --rating 5 ...
skilldesk feedback <feedbackToken> --quick failed --correct <alternative-slug>   # correction from review alternatives
skilldesk stats --json
hermes skills list | grep skilldesk                     # when Hermes is installed
codex debug prompt-input "hello" | grep -i skilldesk    # optional offline prompt check
```

## Why not MCP or hooks first?

- **CLI + embedded skill** works identically across harnesses, requires no OAuth/MCP registration, and keeps the agent in control of
  when to route. The local gate and cache keep latency and API usage low.
- A local **MCP server** (`route_task`, `submit_feedback` tools) is a good phase-2 option for apps where shell access is restricted
  or for stricter tool schemas; it would wrap the same two endpoints.
- **Hooks** that auto-route every prompt are not recommended as the default: they add latency, make feedback correlation harder and
  can route tasks the agent shouldn't outsource. The installed skill/rule and CLI gate make routing proactive without intercepting
  the prompt pipeline.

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
11. Setup: `skilldesk setup --all` in a temp `HOME` creates every target file, `--dry-run` writes nothing, second run is
    idempotent, and `--remove` deletes only SkillDesk blocks.
