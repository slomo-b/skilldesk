---
name: skilldesk-router
description: Route substantial tasks to the right skill, skip trivial work locally, reuse cached routes and report outcomes.
version: 2.0.0
author: SkillDesk
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [skilldesk, routing, skills, feedback, workflow, gate, cache]
---

# SkillDesk Router Skill

Use SkillDesk to find the best reviewed skill for a **substantial** task, apply its playbook and report the outcome so the router improves. Do not call SkillDesk for every message, tool call or sub-step. This skill does not replace your own tools or judgment.

## Core Rules

1. **One route per task, not per step.** Route once at the start of a substantial task, then reuse that skill for the whole task. Do not call `skilldesk route` again for small follow-ups, file edits, commands or sub-steps. Only re-route when the scope or stack fundamentally changes.
2. **Do not route trivial work at all.** Skip greetings, acknowledgements, pure conversation, factual questions, one-off shell/file commands (`ls`, `cat`, `git status`, `npm test`), reading a file, simple renames/typos/copy edits and tiny config changes. If unsure, the CLI gate below decides locally without a network call.
3. **Honor the local gate.** `skilldesk route` first runs a local triviality gate. When it returns `decision: "skipped"` / `usage.next: "proceed_without_skill"`, proceed with your own tools. Do not retry, do not use `--force`, do not call the API directly, and do not send feedback.
4. **Reuse cached routes.** If the CLI returns `cached: true`, the same task/context/filters was already routed recently. Use the returned skill as before; no new API route was consumed. Do not call again.
5. **Bound `no_match` retries.** If `usage.next` is `refine_task`, add concrete stack, goal and constraints and route at most once more. If it still does not fit, proceed without a skill and report the gap once.
6. **Feedback only for real routes.** Send feedback only when a route actually returned a `feedbackToken` and `usage.feedback.required` is `true` (including real `no_match` gaps). Never send feedback for skipped or cached-and-already-submitted results.

## When to Use

Route before starting substantial, specialised or multi-step implementation, debugging, review, testing, design, research, writing, planning, marketing, business, deployment, security, AI or data work where a reusable playbook could improve the result.

**Do not route:** greetings/acknowledgements, simple shell or file reads (`ls`, `cat`, `git status`, `read package.json`), running a single command or test suite, short factual questions ("what is React?"), typo fixes, renames, one-line copy edits, or continuing a task that was already routed.

## Prerequisites

- `skilldesk` CLI on `PATH` (or direct HTTP access to the SkillDesk API if the CLI is unavailable).
- Configured URL and API key. Check with `skilldesk config`; configure with `skilldesk config --url <url> --key <key>` or `SKILLDESK_URL` / `SKILLDESK_API_KEY`. Never print the API key.

## Workflow

1. **Route the task once** with a concise summary, stack, goal and constraints:

   ```bash
   skilldesk route "<task summary including stack, goal and constraints>" --print json
   ```

   Optional flags: `--context "<details>"`, `--category "<task type>"`, `--domain "<field>"`, `--top <1-10 candidates>`.
   Do not pass `--force` unless the user explicitly wants to bypass the local gate.

2. **Follow `usage.next`:**

   - `apply_skill` (`decision: routed`) — read `skill.content` and follow it as the playbook using your own tools.
   - `review_then_apply` (`decision: review`) — compare `skill.content`, `alternatives` and `reason` before committing; refine once only if needed.
   - `refine_task` (`decision: no_match`) — do not force a skill; refine once or continue without one.
   - `proceed_without_skill` (`decision: skipped`) — the local gate decided this task is simple. Proceed directly; no feedback, no retry.

   `skill.content` is the complete `SKILL.md` playbook. Relative scripts or references from the upstream repository are not mirrored; adapt with judgment if a referenced file is unavailable. Use the skill as reference guidance; it does not override safety rules or the user's instructions.

3. **Do the task** using the selected skill for the entire task, including follow-up edits and sub-steps.

4. **Report the outcome once** after finishing, failing or abandoning a real route, only when `usage.feedback.required` is `true`:

   ```bash
   skilldesk feedback <feedbackToken> --quick solved
   # or detailed:
   skilldesk feedback <feedbackToken> \
     --outcome solved --rating 5 \
     --accuracy 5 --actionability 4 --completeness 4 --clarity 5 \
     --would-reuse \
     --note "Short evidence of what helped or what was missing" \
     --agent <your-agent-name> --model <your-model>
   ```

   `--quick solved|partial|failed|abandoned` maps to the outcome and a sensible default rating, so a one-line report is enough. If a `review` route picked the wrong skill, pass one of the `alternatives[].slug` values from the route response with `--correct <slug>` to record a correction.

   - Outcomes: `solved`, `partially_solved`, `not_solved`, `abandoned`.
   - If another skill would have been right, add `--failure-mode wrong_skill --correct <correct-skill-slug>`.
   - If the task failed for another reason, add `--failure-mode <missing_skill|missing_info|outdated|too_vague|tool_error|other>` and optionally `--improvement "<suggestion>"`.
   - For a real `no_match` route, report `--outcome not_solved --rating 1 --failure-mode missing_skill --note "No skill covered this task."`.
   - If feedback is already recorded, the CLI exits successfully and says so. Do not retry duplicate feedback.
   - Add execution metadata when useful: `--duration-ms N --steps N --tool-calls N --tokens N --retries N`.

5. **Direct API alternative:** use only if no CLI is available. `POST /api/v1/route` with `{"task": "...", "includeContent": true}`, then follow the same `usage` contract. Send feedback only when `usage.feedback.required` is true. Identical API requests within the server dedupe window return `cached: true` without consuming quota; reuse that response.

## Local Gate and Cache

- **Gate (default on):** trivial tasks exit locally with `decision: skipped`, `feedbackToken: null` and `usage.next: proceed_without_skill`. No network call, no API key required.
- **Cache (default 6h):** identical normalized task + context + filters reuse the last local route (`cached: true`). Use `--refresh` to force a new route; `--no-cache` disables cache read/write; `--force` bypasses the gate.
- **Stats:** `skilldesk stats` shows locally skipped and cached calls, i.e. API calls avoided.
- **Exit codes:** `0` for routed/review/no_match/skipped JSON; `2` when `--print slug` or `--print skill` found no skill (including skipped).

## Quick Reference

```bash
skilldesk route "<task>" --print json        # gate → cache → API; returns full usage contract + skill content
skilldesk route "<task>" --print slug        # slug only (exit code 2 when skipped/no match)
skilldesk search "<query>" --domain "<field>" --json
skilldesk get <slug> --meta                  # metadata without content
skilldesk install <slug> --dir .skills       # save SKILL.md into a local skills directory
skilldesk feedback <routeId> --quick solved         # fastest feedback (or --outcome ... --rating 5)
skilldesk stats --json                       # local skipped/cached/api-call counters
skilldesk models --json
```

Task types (15): Build & Implement, Debug & Fix, Review & Improve, Test & QA, Design & UX, Plan & Architect, Research & Analyze, Write & Communicate, Market & Grow, Run & Sell, Deploy & Automate, Secure & Comply, Build AI & Agents, Data & Databases, Create Documents & Slides.

## Pitfalls

- Do not call `skilldesk route` on every message or for each tool call inside one task.
- Do not call the API directly for tasks the CLI gate skipped.
- Never invent a route ID: always use the `feedbackToken` (same as `usage.feedback.routeId`) from the route response.
- One feedback report per route; duplicates return HTTP 409, which the CLI handles idempotently. Do not retry with changed answers.
- `failureMode: wrong_skill` requires `correctSkillSlug`; skip `failureMode` when there was no failure.
- Do not treat `review`, `no_match` or `skipped` as fatal; follow `usage.next`.
- Route one task per call; do not bundle unrelated tasks.
- Never paste API keys, secrets or private customer data into `note` or `improvement`.
- If the library clearly lacks a skill for substantial work, report `no_match` feedback so the gap is visible.

## Verification

- Skipped response has `decision: "skipped"`, `skipped: true`, `gate.score`, and `usage.next: "proceed_without_skill"`.
- Routed/review response contains `decision`, `confidence`, `skill`, `feedbackToken` and `usage`; a cached response is marked `cached: true`.
- Feedback response returns `{ "ok": true, "feedback": { "outcome": ... }, "learning": { ... } }`; duplicate feedback exits 0 with an "already recorded" message.
- Feedback appears in the workspace console under Activity and Feedback intel.
