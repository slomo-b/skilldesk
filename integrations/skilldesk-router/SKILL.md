---
name: SkillDesk Router
description: Route tasks to the right skill and report outcomes.
version: 1.0.0
author: SkillDesk
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [skilldesk, routing, skills, feedback, workflow]
---

# SkillDesk Router Skill

Use SkillDesk to find the best reviewed skill for a task, apply its playbook and report the outcome so the router improves. This skill does not replace your own tools or judgment.

## When to Use

Use before starting any non-trivial implementation, debugging, review, test, design, planning, research, writing, marketing, business, deployment, security, AI, data or office task where a reusable playbook could improve the result.

Skip trivial shell or file operations, pure conversation, and tasks with no meaningful workflow.

## Prerequisites

- `skilldesk` CLI on `PATH` (or direct HTTP access to the SkillDesk API).
- Configured URL and API key. Check with `skilldesk config`; configure with `skilldesk config --url <url> --key <key>` or environment variables `SKILLDESK_URL` and `SKILLDESK_API_KEY`. Never print the API key.

## Workflow

1. **Route the task** with a concise summary, stack, goal and constraints:

   ```bash
   skilldesk route "<task summary>" --print json
   ```

   Optional flags: `--context "<details>"`, `--category "<task type>"`, `--domain "<field>"`, `--top <1-10 candidates>`.

2. **Follow the returned `usage` contract:**

   - `decision: routed` / `usage.next: apply_skill` — read `skill.content` and follow it as the playbook using your own tools.
   - `decision: review` / `usage.next: review_then_apply` — compare `skill.content` with `alternatives` and `reason` before committing; refine the task and route again if neither fits.
   - `decision: no_match` / `usage.next: refine_task` — do not force a skill; add stack, goal or constraints and route again, or continue without one.

   `skill.content` is the complete `SKILL.md` playbook. Relative scripts or references from the upstream repository are not mirrored; adapt with judgment if a referenced file is unavailable.

3. **Do the task** using the skill as reference guidance. It does not override your safety rules or the user's instructions.

4. **Report the outcome** after finishing, failing or abandoning the task. Always send feedback for a route that returned a `feedbackToken`:

   ```bash
   skilldesk feedback <feedbackToken> \
     --outcome solved --rating 5 \
     --accuracy 5 --actionability 4 --completeness 4 --clarity 5 \
     --would-reuse \
     --note "Short evidence of what helped or what was missing" \
     --agent <your-agent-name> --model <your-model>
   ```

   - Outcomes: `solved`, `partially_solved`, `not_solved`, `abandoned`.
   - If another skill would have been right, add `--failure-mode wrong_skill --correct <correct-skill-slug>`.
   - If the task failed for another reason, add `--failure-mode <missing_skill|missing_info|outdated|too_vague|tool_error|other>` and optionally `--improvement "<suggestion>"`.
   - For a `no_match` route, report `--outcome not_solved --rating 1 --failure-mode missing_skill --note "No skill covered this task."`.
   - Add execution metadata when useful: `--duration-ms N --steps N --tool-calls N --tokens N --retries N`.

5. **Direct API alternative:** if no CLI is available, call `POST /api/v1/route` with `{"task": "...", "includeContent": true}` and use the returned `usage.feedback.url` / `usage.feedback.fields` to submit the same JSON feedback with `Authorization: Bearer $SKILLDESK_API_KEY`.

## Quick Reference

```bash
skilldesk route "<task>" --print json        # route and return full usage contract + skill content
skilldesk route "<task>" --print slug        # slug only (exit code 2 when no match)
skilldesk search "<query>" --domain "<field>" --json
skilldesk get <slug> --meta                  # metadata without content
skilldesk install <slug> --dir .skills       # save SKILL.md into a local skills directory
skilldesk feedback <routeId> --outcome solved --rating 5 --would-reuse
skilldesk models --json
```

Task types (15): Build & Implement, Debug & Fix, Review & Improve, Test & QA, Design & UX, Plan & Architect, Research & Analyze, Write & Communicate, Market & Grow, Run & Sell, Deploy & Automate, Secure & Comply, Build AI & Agents, Data & Databases, Create Documents & Slides.

## Pitfalls

- Never invent a route ID: always use the `feedbackToken` (same as `usage.feedback.routeId`) from the route response.
- One feedback report per route; duplicates return HTTP 409. Do not retry a duplicate with changed answers.
- `failureMode: wrong_skill` requires `correctSkillSlug`; skip `failureMode` when there was no failure.
- Do not treat `review` or `no_match` as fatal; follow `usage.next`.
- Route one task per call; do not bundle unrelated tasks.
- Never paste API keys, secrets or private customer data into `note` or `improvement`.
- If the library clearly lacks a skill for the work, report `no_match` feedback so the gap is visible.

## Verification

- Route response contains `decision`, `confidence`, `skill` (unless `no_match`), `feedbackToken` and `usage`.
- Feedback response returns `{ "ok": true, "feedback": { "outcome": ... }, "learning": { ... } }`.
- Feedback appears in the workspace console under Activity and Feedback intel.
