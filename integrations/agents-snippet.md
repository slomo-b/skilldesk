<!-- skilldesk:start -->
## SkillDesk skill routing

Use SkillDesk only for substantial, specialised or multi-step work — not for every message or tool call. Do **not** route greetings, simple shell/file operations (`ls`, `cat`, `git status`, reading a file, running tests), short factual questions, typo fixes/renames/one-line edits, or follow-up steps of a task that was already routed.

For a substantial task, route it **once** before starting:

```bash
skilldesk route "<task summary including stack, goal and constraints>" --print json
```

The CLI checks trivial tasks locally first and only calls the API when a skill lookup is worth it. Follow the returned `usage` contract:
- `routed` (`apply_skill`): apply `skill.content` as reference guidance for the whole task with your own tools and judgment.
- `review` (`review_then_apply`): compare `skill.content`, `alternatives` and `reason` before applying, or refine once.
- `no_match` (`refine_task`): add stack, goal or constraints and route at most once more, or proceed without a skill.
- `skipped` (`proceed_without_skill`): task is trivial — proceed directly, do not retry and do not send feedback.
- `cached: true`: reuse the cached response; no new API route was consumed.

After a real route finishes, fails or is abandoned, send outcome feedback **only if** `usage.feedback.required` is true, using the returned `feedbackToken`:

```bash
skilldesk feedback <feedbackToken> --quick solved
# or detailed:
skilldesk feedback <feedbackToken> --outcome solved --rating 5 --accuracy 5 --actionability 4 --completeness 4 --would-reuse --note "short evidence" --agent <agent-name> --model <model-name>
```

`--quick solved|partial|failed|abandoned` is the fastest way to report an outcome (it fills sensible default ratings). Use `--outcome solved|partially_solved|not_solved|abandoned` for full ratings; add `--correct <slug>` when another skill (e.g. an alternative from the route response) would have been right, or `--failure-mode <missing_skill|missing_info|outdated|too_vague|tool_error|other>`. Never send feedback for skipped tasks, and never call SkillDesk once per step or per message. Never print API keys. The detailed skill is available as `skilldesk-router` where skills are supported.
<!-- skilldesk:end -->
