<!-- skilldesk:start -->
## SkillDesk skill routing

For every non-trivial implementation, debugging, review, test, design, research, writing, planning, marketing, business, deployment, security, AI or data task, route it through SkillDesk before starting work:

```bash
skilldesk route "<task summary including stack, goal and constraints>" --print json
```

Follow the returned `usage` contract:
- `routed` (`apply_skill`): apply `skill.content` as reference guidance with your own tools and judgment.
- `review` (`review_then_apply`): compare `skill.content`, `alternatives` and `reason` before applying, or refine the task.
- `no_match` (`refine_task`): add stack, goal or constraints and route again, or proceed without a skill if none fits.

After the task finishes, fails or is abandoned, send outcome feedback with the returned `feedbackToken`:

```bash
skilldesk feedback <feedbackToken> --outcome solved --rating 5 --accuracy 5 --actionability 4 --completeness 4 --would-reuse --note "short evidence" --agent <agent-name> --model <model-name>
```

Use `--outcome solved|partially_solved|not_solved|abandoned`; add `--failure-mode wrong_skill --correct <slug>` when another skill would have been right, or another failure mode such as `missing_skill`, `missing_info`, `outdated`, `too_vague`, `tool_error`, `other`. Do not skip feedback for routed or review decisions. Never print API keys. The detailed skill is available as `skilldesk-router` where skills are supported.
<!-- skilldesk:end -->
