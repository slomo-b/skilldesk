---
name: Requesting Code Review
slug: requesting-code-review
category: Review & Improve
domain: Software Engineering
summary: Use when completing tasks, implementing major features, or before merging to verify work meets requirements
description: Use when completing tasks, implementing major features, or before merging to verify work meets requirements
whenToUse: completing tasks, implementing major features, or before merging to verify work meets requirements
whenNotToUse: ""
tags:
  - completing
  - features
  - implementing
  - major
  - meets
  - merging
tools: []
triggers:
  - completing tasks, implementing major features, or before merging to verify work meets requirements
  - Help with Requesting Code Review
  - Requesting Code Review for my project
  - Requesting Code Review guidance for Review & Improve
  - Requesting Code Review workflow
examples:
  - task: "Help me with Requesting Code Review: Use when completing tasks, implementing major features, or before merging to verify work meets requirements"
    context: "Task type: Review & Improve · Domain: Software Engineering"
  - task: I need a practical plan for Requesting Code Review.
    context: completing tasks, implementing major features, or before merging to verify work meets requirements
  - task: Apply Requesting Code Review to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: obra
license: MIT
sourceUrl: https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/skills/requesting-code-review/SKILL.md
sourceRepo: obra/superpowers
sourcePath: skills/requesting-code-review/SKILL.md
sourceCommit: 522986dabe61efd8bee711a6ffe30df679cf6195
source: github
extra:
  github:
    repo: obra/superpowers
    path: skills/requesting-code-review/SKILL.md
    commit: 522986dabe61efd8bee711a6ffe30df679cf6195
    stars: 340801
    originalName: requesting-code-review
    sourceKey: superpowers
  taskTypeSlug: review
  domainSlug: software-engineering
---

# Requesting Code Review

Dispatch a code reviewer subagent to catch issues before they cascade. The reviewer gets precisely crafted context for evaluation — never your session's history.

**Core principle:** Review early, review often.

## When to Request Review

**Mandatory:**
- After completing major feature
- Before merge to main

**Optional but valuable:**
- When stuck (fresh perspective)
- Before refactoring (baseline check)
- After fixing complex bug

**Executing a plan?** superpowers:subagent-driven-development reviews each task with its own task reviewer, and both it and superpowers:executing-plans end with one whole-branch review using [code-reviewer.md](code-reviewer.md). Follow their review steps; don't add a review of your own after each task.

## How to Request

**1. Get git SHAs:**
```bash
BASE_SHA=$(git rev-parse HEAD~1)  # or: git merge-base origin/main HEAD
HEAD_SHA=$(git rev-parse HEAD)
```

**2. Dispatch code reviewer subagent:**

Dispatch a `general-purpose` subagent, filling the template at [code-reviewer.md](code-reviewer.md)

**Placeholders:**
- `[DESCRIPTION]` - Brief summary of what you built
- `[PLAN_OR_REQUIREMENTS]` - What it should do
- `[BASE_SHA]` - Starting commit
- `[HEAD_SHA]` - Ending commit

**3. Act on feedback:**
- Fix Critical issues immediately
- Fix Important issues before proceeding
- Note Minor issues for later
- Push back if reviewer is wrong (with reasoning)

## Common Rationalizations

| Excuse | Reality |
|--------|---------|
| "I'll just review the diff myself instead of dispatching a reviewer" | You're the coordinator — reviewing the diff inline burns the context window you need to keep driving the work. Dispatch a reviewer subagent: the diff and the evaluation live in its context, and only the findings come back to you. |
| "The reviewer needs my whole session history to understand the change" | Hand it precisely crafted context, never your session's history. That keeps the reviewer on the work product, not your thought process. |

## Red Flags

**Never:**
- Skip review because "it's simple"
- Ignore Critical issues
- Proceed with unfixed Important issues
- Argue with valid technical feedback

**If reviewer wrong:**
- Push back with technical reasoning
- Show code/tests that prove it works
- Request clarification

See template at: [code-reviewer.md](code-reviewer.md)
