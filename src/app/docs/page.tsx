import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight } from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { TASK_TYPES, DOMAINS } from "@/lib/taxonomy";

export const metadata = {
  title: "Docs",
  description: "SkillDesk API, CLI and feedback contract documentation: routing, search, skills, outcome feedback and the decision model.",
};

const NAV = [
  { href: "#quickstart", label: "Quickstart" },
  { href: "#route", label: "Route a task" },
  { href: "#response", label: "Usage contract" },
  { href: "#feedback", label: "Outcome feedback" },
  { href: "#search", label: "Search & skills" },
  { href: "#cli", label: "CLI" },
  { href: "#integrations", label: "Agent integrations" },
  { href: "#model", label: "Decision model" },
  { href: "#taxonomy", label: "Task types & fields" },
  { href: "#attribution", label: "Sources & licenses" },
  { href: "#errors", label: "Errors & quotas" },
  { href: "#endpoints", label: "All endpoints" },
];

function Code({ children }: { children: string }) {
  return <pre tabIndex={0} className="code-block code-block-wrap">{children}</pre>;
}

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader active="docs" />
      <main className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-14">
        <aside className="hidden lg:block">
          <nav className="sticky top-24 space-y-1" aria-label="Docs sections">
            <p className="mb-3 px-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">Documentation</p>
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-white hover:text-ink"
              >
                <ChevronRight className="h-3 w-3 text-brand-500" /> {item.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <p className="text-sm font-medium text-brand-600">API &amp; CLI reference</p>
          <h1 className="mt-3 text-balance text-4xl font-bold leading-[1.03] tracking-[-0.04em] text-ink sm:text-5xl">
            Route tasks. Apply skills. Report outcomes.
          </h1>
          <p className="mt-4 max-w-[68ch] text-base leading-relaxed text-muted">
            SkillDesk is a single routing API for AI agents. Send a task in plain language and receive the best reviewed skill,
            clear confidence signals, a versioned usage contract and a route ID for outcome feedback.
          </p>

          <div className="prose-skill mt-10 max-w-none">
            <h2 id="quickstart">Quickstart</h2>
            <p>
              Create a free account with GitHub or email (a workspace is created automatically), generate an API key in the console
              and store it in your agent&apos;s environment as <code>SKILLDESK_API_KEY</code>, or run{" "}
              <code>skilldesk auth</code> to paste the key into the CLI. The public base URL is <code>https://skilldesk.dev</code>{" "}
              (the legacy sslip.io host remains reachable as a fallback).
            </p>
            <Code>{`# 1. Route a task
curl -sS https://skilldesk.dev/api/v1/route \\
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"task": "Our Godot 4 enemy stops chasing after losing sight of the player"}'

# 2. Read decision, skill.content and usage instructions from the response
# 3. After the task finishes, send outcome feedback with the returned routeId
curl -sS https://skilldesk.dev/api/v1/feedback \\
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"routeId":"<routeId>","outcome":"solved","helpfulness":5,"accuracy":5,"actionability":4,"wouldReuse":true}'`}</Code>
            <p>
              Keys use the prefix <code>sd_live_</code> and are scoped. Regular workspaces can use <code>route</code>,{" "}
              <code>search</code> and <code>read</code>. The <code>ingest</code> and <code>manage</code> scopes are reserved for
              platform admin keys.
            </p>

            <h2 id="route">Route a task</h2>
            <p>
              <code>POST /api/v1/route</code> — requires scope <code>route</code>. Optional fields: <code>context</code> (extra
              constraints or stack), <code>topK</code> (1–10 total candidates including the selected skill; default 3, so up to 2 alternatives), <code>includeContent</code> (default true), and{" "}
              <code>filters</code> with <code>category</code> (task type), <code>domain</code> (field), <code>tags</code>,{" "}
              <code>tools</code> or <code>risks</code>.
            </p>
            <Code>{`{
  "task": "Audit our checkout form for WCAG 2.2 AA",
  "context": "Next.js 15 app router, custom inputs",
  "topK": 3,
  "includeContent": true,
  "filters": { "domain": "Web Development" }
}`}</Code>
            <p>
              The response contains a <code>decision</code>: <code>routed</code> (apply the skill), <code>review</code> (a candidate
              exists but confidence is medium — check alternatives) or <code>no_match</code> (refine the task or use no skill). Each
              response includes <code>confidence</code>, <code>reason</code>, <code>signals</code>, <code>alternatives</code>,{" "}
              <code>warnings</code>, <code>timings</code>, <code>feedbackToken</code> and <code>usage</code>.
            </p>

            <h2 id="response">The usage contract</h2>
            <p>
              Every route response includes a machine-readable <code>usage</code> object that tells the agent exactly what to do next
              and how to report the result. This is the core of the agent-facing contract.
            </p>
            <Code>{`{
  "decision": "routed",
  "confidence": 0.94,
  "skill": {
    "slug": "game-ai",
    "name": "Game AI",
    "taskType": "Build & Implement",
    "domain": "Game Development",
    "content": "# Game AI\\n…",
    "qualityScore": 0.78,
    "feedbackCount": 12
  },
  "usage": {
    "version": "2026-12",
    "next": "apply_skill",
    "instructions": [
      "Read skill.content and apply it to the task with your own tools.",
      "After finishing, report the outcome with the routeId so the router can learn from it."
    ],
    "feedback": {
      "required": true,
      "when": "after the task is finished, failed or abandoned",
      "endpoint": "POST /api/v1/feedback",
      "url": "https://skilldesk.dev/api/v1/feedback",
      "routeId": "9b0f3c7e-…",
      "schemaVersion": 2,
      "fields": { "outcome": "solved | partially_solved | not_solved | abandoned", "…": "…" },
      "example": { "routeId": "9b0f3c7e-…", "outcome": "solved", "helpfulness": 5 }
    }
  }
}`}</Code>
            <ul>
              <li>
                <strong>routed</strong>: apply <code>skill.content</code> directly, then report feedback.
              </li>
              <li>
                <strong>review</strong>: inspect <code>alternatives</code> and the confidence reason before applying, or refine the task.
              </li>
              <li>
                <strong>no_match</strong>: do not force a skill; add technology, goal or constraints and route again.
              </li>
            </ul>

            <h2 id="feedback">Outcome feedback</h2>
            <p>
              <code>POST /api/v1/feedback</code> — requires scope <code>route</code>. Feedback is immutable: one report per route ID
              (duplicates return HTTP 409). It powers skill quality priors, feedback intelligence and the next training run.
            </p>
            <Code>{`{
  "routeId": "9b0f3c7e-…",
  "outcome": "solved",
  "helpfulness": 5,
  "accuracy": 5,
  "actionability": 4,
  "completeness": 4,
  "clarity": 4,
  "wouldReuse": true,
  "note": "Perception layer fixed the chase bug in 20 minutes.",
  "improvement": "Add a navmesh example.",
  "agent": { "name": "opencode", "model": "gpt-5-codex", "version": "1.2" },
  "execution": { "durationMs": 1420000, "steps": 9, "toolCalls": 14, "tokens": 41000, "retries": 1 }
}`}</Code>
            <ul>
              <li>
                <strong>Required:</strong> <code>routeId</code> and <code>outcome</code> (<code>solved</code>,{" "}
                <code>partially_solved</code>, <code>not_solved</code>, <code>abandoned</code>) with{" "}
                <code>helpfulness</code> (1–5; required together with <code>outcome</code> in the API, defaulted by the CLI).
              </li>
              <li>
                <strong>Optional quality dimensions:</strong> <code>accuracy</code>, <code>actionability</code>,{" "}
                <code>completeness</code>, <code>clarity</code> (1–5), <code>wouldReuse</code> (boolean).
              </li>
              <li>
                <strong>Corrections:</strong> <code>failureMode</code> (<code>wrong_skill</code>, <code>missing_skill</code>,{" "}
                <code>missing_info</code>, <code>outdated</code>, <code>too_vague</code>, <code>tool_error</code>, <code>other</code>) and{" "}
                <code>correctSkillSlug</code> (the skill that would have been right). <code>failureMode=wrong_skill</code> requires{" "}
                <code>correctSkillSlug</code>.
              </li>
              <li>
                <strong>Evidence:</strong> <code>note</code>, <code>improvement</code>, plus <code>agent</code> and{" "}
                <code>execution</code> metadata.
              </li>
              <li>
                <strong>Legacy v1 fields</strong> (<code>helpful</code> boolean or <code>label</code>:{" "}
                <code>helpful | not_helpful | wrong_skill</code>) remain accepted and are mapped onto outcome feedback.
              </li>
            </ul>
            <p>
              The response returns the normalized feedback, the legacy label and a <code>learning</code> block: whether the report was
              recorded as a correction, the recomputed skill quality score and how many weighted training examples the skill now has.
              A correction is stored as a high-weight positive example for the correct skill and a negative example for the routed
              skill.
            </p>

            <h2 id="search">Search &amp; skills</h2>
            <p>
              <code>GET /api/v1/search?q=…</code> (scope <code>search</code>) runs hybrid search (Postgres full-text, trigram and
              concept expansion) with optional <code>category</code>, <code>domain</code>, <code>tag</code>, <code>tool</code>,{" "}
              <code>risk</code>, <code>mode</code> (<code>hybrid|keyword|semantic</code>), <code>limit</code> and <code>offset</code>.
            </p>
            <p>
              <code>GET /api/v1/skills</code> lists and filters skills; <code>GET /api/v1/skills/:slug</code> returns one skill with
              full metadata and content. <code>POST /api/v1/skills</code> (scope <code>ingest</code>, platform admin) creates or updates a
              skill from SKILL.md or JSON. <code>PUT</code> replaces a skill by slug and <code>DELETE</code> archives it.
            </p>

            <h2 id="cli">CLI</h2>
            <p>
              The zero-dependency Node.js CLI installs standalone in one command and configures every detected agent harness on the
              machine. The local gate inside the CLI skips trivial tasks without a network call, caches identical routes for six
              hours, and lets the server dedupe repeats without consuming quota.
            </p>
            <Code>{`# One command: standalone CLI + skill + instructions for every harness
curl -fsSL https://raw.githubusercontent.com/slomo-b/skilldesk/master/install.sh | sh -s -- \\
  --url https://skilldesk.dev --key sd_live_...

skilldesk auth                                  # paste API key from the console (hidden)
skilldesk route "Godot 4 enemy stops chasing after losing sight of the player"
skilldesk route "hi" --print json        # decision: skipped, no API call
skilldesk route "Audit our checkout form for WCAG 2.2 AA" --print slug
skilldesk route "Plan a zero-downtime Postgres migration" --install .skills

skilldesk feedback <routeId> --outcome solved --rating 5 \\
  --accuracy 5 --actionability 4 --would-reuse \\
  --correct game-ai --note "Fixed the perception layer"

skilldesk search "docker hardening" --domain "DevOps & Cloud"
skilldesk get game-ai --meta
skilldesk install game-ai --dir .skills
skilldesk stats --json`}</Code>
            <p>
              On a routed task the human-readable output prints the skill metadata, the route ID and the exact feedback command to run
              when the task is done. Flags map 1:1 to the feedback API fields (<code>--outcome</code>, <code>--rating</code>,{" "}
              <code>--accuracy</code>, <code>--actionability</code>, <code>--completeness</code>, <code>--clarity</code>,{" "}
              <code>--would-reuse</code>, <code>--failure-mode</code>, <code>--correct</code>, <code>--improvement</code>,{" "}
              <code>--agent</code>, <code>--model</code>, <code>--duration-ms</code>, <code>--steps</code>, <code>--tool-calls</code>,{" "}
              <code>--tokens</code>, <code>--retries</code>).
            </p>

            <h2 id="integrations">Agent integrations</h2>
            <p>
              OpenCode, Codex, Claude Code, Cursor, Hermes, Pi, DeepSeek Harness, Gemini CLI, Windsurf and project-scoped agents (T3 Code) integrate with
              one command, one embedded skill and one instruction block — no per-app SDK or proxy. <code>skilldesk setup</code>{" "}
              detects installed harnesses, writes the universal <code>~/.agents/skills/skilldesk-router/SKILL.md</code>, installs
              harness-specific skill directories and upserts marked instruction blocks or a Cursor <code>alwaysApply</code> rule.
            </p>
            <Code>{`# Preinstall for all harnesses, or target specific ones
skilldesk setup --all
skilldesk setup --targets claude,cursor,codex

# Project block for T3 Code or any project-scoped agent
skilldesk setup --project /path/to/project

# Verify and preview
skilldesk setup --dry-run
skilldesk route "Our Godot 4 enemy stops chasing after losing sight of the player" --print json
skilldesk stats --json`}</Code>
            <ul>
              <li>
                <strong>OpenCode</strong> loads <code>~/.agents/skills/skilldesk-router/SKILL.md</code> and the global{" "}
                <code>~/.config/opencode/AGENTS.md</code> block live without restarting.
              </li>
              <li>
                <strong>Codex</strong> reads user skills from <code>~/.agents/skills</code> and global instructions from{" "}
                <code>~/.codex/AGENTS.md</code> (restart an open Codex session after installing).
              </li>
              <li>
                <strong>Claude Code</strong> gets <code>~/.claude/skills/skilldesk-router/SKILL.md</code> and a block in{" "}
                <code>~/.claude/CLAUDE.md</code>.
              </li>
              <li>
                <strong>Cursor</strong> gets <code>~/.cursor/skills/skilldesk-router/SKILL.md</code> and an always-apply rule at{" "}
                <code>~/.cursor/rules/skilldesk-router.mdc</code>.
              </li>
              <li>
                <strong>Hermes</strong> discovers <code>~/.hermes/skills/productivity/skilldesk-router/SKILL.md</code> and reads the
                block appended to <code>~/.hermes/SOUL.md</code>.
              </li>
              <li>
                <strong>Pi</strong> gets a block in <code>~/.pi/agent/AGENTS.md</code> (honors{" "}
                <code>PI_CODING_AGENT_DIR</code>) and uses the universal skill alias;{" "}
                <strong>DeepSeek Harness</strong> (<code>dsh</code>) gets <code>~/.dsh/skills/skilldesk-router/SKILL.md</code> and{" "}
                <code>~/.dsh/AGENTS.md</code> (honors <code>DSH_HOME</code>).
              </li>
              <li>
                <strong>Gemini CLI</strong> reads the block in <code>~/.gemini/GEMINI.md</code> and the universal skill alias;{" "}
                <strong>Windsurf</strong> reads <code>~/.codeium/windsurf/memories/global_rules.md</code>.
              </li>
              <li>
                <strong>T3 Code</strong> injects project <code>AGENTS.md</code> into threads and uses the provider&apos;s global
                skill/instructions; run <code>skilldesk setup --project DIR</code> to add the block.
              </li>
            </ul>
            <p>
              The skill and instruction block tell the agent to call <code>skilldesk route &quot;…&quot; --print json</code>{" "}
              <strong>once per substantial task</strong> (not per message or sub-step), honor <code>decision: skipped</code> and{" "}
              <code>cached: true</code>, apply <code>skill.content</code> according to <code>usage.next</code>, and submit outcome
              feedback only when <code>usage.feedback.required</code> is true. Full guide: <code>docs/integrations.md</code> in the
              repository.
            </p>

            <h2 id="model">Decision model</h2>
            <p>
              SkillRank is trained and served on SkillDesk&apos;s servers with no external inference calls. It combines two components:
            </p>
            <ul>
              <li>
                <strong>Intent classifier</strong> — a hashed linear classifier over task text, enriched with task type, field,
                concepts and engineering metadata, producing class probabilities for candidate skills.
              </li>
              <li>
                <strong>Listwise reranker</strong> — a small MLP scoring every candidate with 14 features: lexical, trigger, concept,
                fuzzy, tag/tool, name, classifier probability, classifier rank, retrieval rank, Bayesian outcome quality prior,
                feedback volume, solved rate, popularity and exact-name match. Softmax over candidates yields calibrated confidence.
              </li>
            </ul>
            <p>
              When classifier confidence is low, a gated ensemble falls back to hybrid retrieval. Training builds synthetic tasks from
              skill metadata and mixes in real outcome feedback with weights: corrections x4, solved x2.6, partially solved x1.3,
              not solved and abandoned as negative examples. Each run is validated on a held-out split and reported with Top-1, Top-3,
              MRR and log loss; the active model is swapped atomically and every version is kept in the console.
            </p>
            <p>
              <strong>How feedback changes routing:</strong> each feedback report immediately updates the skill&apos;s Bayesian quality
              prior and run counters. At the next training run, corrections, quality dimensions and solved/unsolved outcomes reweight
              the classifier examples and the reranker training objective, so skills that repeatedly solve tasks rise and ones that
              mislead fall. Automatic retraining runs from the maintenance cron once enough new feedback events accumulate.
            </p>
            <p>
              <strong>Optimization roadmap:</strong> hold out real-feedback tasks in addition to synthetic ones, optimize listwise
              log loss directly against outcome labels, mine hard negatives from <code>wrong_skill</code> corrections, calibrate
              P(solved) with isotonic/Platt scaling and track ECE and Brier score, learn dimensional weights from{" "}
              <code>accuracy</code>/<code>actionability</code>/<code>completeness</code>, and roll out candidate models through shadow
              evaluation and canary traffic before promotion.
            </p>

            <h2 id="taxonomy">Task types &amp; fields</h2>
            <p>
              Every skill has exactly one <strong>task type</strong> (what kind of work it helps with, stored in{" "}
              <code>category</code>) and one <strong>field</strong> (where the work happens, stored in <code>domain</code>). Source,
              author and license are attribution only — origin is never a category, tag, filter or slug prefix.
            </p>
            <div className="not-prose mt-4 grid gap-2 sm:grid-cols-2">
              {TASK_TYPES.map((type) => (
                <div key={type.slug} className="rounded-lg border border-line bg-white px-3 py-2">
                  <p className="text-sm font-semibold text-ink">{type.name}</p>
                  <p className="text-xs text-muted">{type.description}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-muted">Fields: {DOMAINS.map((d) => d.name).join(" · ")}</p>

            <h2 id="attribution">Sources &amp; licenses</h2>
            <p>
              The catalog is built from a curated list of open GitHub repositories (see <code>catalog/sources.json</code>). Only the{" "}
              <code>SKILL.md</code> file is mirrored into <code>content/catalog/&lt;task-type&gt;/&lt;slug&gt;/SKILL.md</code>; scripts and
              assets stay upstream. Each skill records its repository, path, commit and license, and links to the original file at that
              pinned commit. Skill content remains under its upstream license.
            </p>

            <h2 id="errors">Errors &amp; quotas</h2>
            <p>Errors use a consistent JSON shape:</p>
            <Code>{`{
  "error": {
    "code": "monthly_quota_exceeded",
    "message": "Monthly route quota reached for this workspace.",
    "details": [{ "path": "workspace", "message": "Resets on 1 Jan 2027, 00:00 UTC" }]
  }
}`}</Code>
            <ul>
              <li>
                <code>400 invalid_request</code> / <code>422 validation_error</code> — missing or invalid input.
              </li>
              <li>
                <code>401 missing_api_key</code> / <code>invalid_api_key</code> — missing, wrong or revoked key.
              </li>
              <li>
                <code>403 insufficient_scope</code> — key lacks the required scope.
              </li>
              <li>
                <code>404 not_found</code> — unknown skill or route ID (or belongs to another workspace).
              </li>
              <li>
                <code>409 duplicate_feedback</code> — feedback already exists for this route.
              </li>
              <li>
                <code>413 payload_too_large</code> / <code>429 rate_limited</code> / <code>429 monthly_quota_exceeded</code> / <code>429 monthly_request_quota_exceeded</code> — request limits.
                Rate limit headers <code>X-RateLimit-Limit</code>, <code>X-RateLimit-Remaining</code> and <code>X-RateLimit-Reset</code>{" "}
                are sent on API responses.
              </li>
            </ul>

            <h2 id="endpoints">All endpoints</h2>
            <div className="not-prose overflow-x-auto rounded-xl border border-line bg-white">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-paper/60 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-4 py-2.5 font-bold">Method &amp; path</th>
                    <th className="px-4 py-2.5 font-bold">Scope</th>
                    <th className="px-4 py-2.5 font-bold">Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["POST /api/v1/route", "route", "Route a task to a skill and return the usage contract"],
                    ["POST /api/v1/feedback", "route", "Submit outcome feedback for a route ID"],
                    ["GET /api/v1/search", "search", "Hybrid search across the library"],
                    ["GET /api/v1/skills", "read", "List or filter active skills"],
                    ["GET /api/v1/skills/:slug", "read", "Fetch one skill with full content"],
                    ["POST /api/v1/skills", "ingest", "Create or update a skill (platform admin)"],
                    ["PUT /api/v1/skills/:slug", "ingest", "Replace or create a skill by slug (platform admin)"],
                    ["DELETE /api/v1/skills/:slug", "ingest", "Archive a skill (platform admin)"],
                    ["GET /api/v1/models", "read", "Active and past decision model versions"],
                    ["POST /api/v1/models/train", "manage", "Start a training run (platform admin)"],
                    ["POST /api/demo/route", "public", "Rate-limited landing demo without persistence"],
                    ["GET /api/health", "public", "Health and readiness check"],
                    ["POST /api/cron/maintenance", "secret", "Retention cleanup and auto-retrain check"],
                  ].map((row) => (
                    <tr key={row[0]} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-ink">{row[0]}</td>
                      <td className="px-4 py-2.5 text-xs text-muted">{row[1]}</td>
                      <td className="px-4 py-2.5 text-sm text-muted">{row[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card-dark mt-12 flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-white">
                <BookOpen className="h-4 w-4 text-brand-400" /> Ready to call the API?
              </p>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/60">
                Create a free workspace, generate a key and route your first task. 1,000 routes included every month.
              </p>
            </div>
            <Link href="/signup" className="btn btn-accent">
              Start free <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
