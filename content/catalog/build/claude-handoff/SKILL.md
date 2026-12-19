---
name: Claude Handoff
slug: claude-handoff
category: Build & Implement
domain: Software Engineering
summary: Hand the current conversation off to a fresh background agent that picks up the work immediately.
description: Hand the current conversation off to a fresh background agent that picks up the work immediately.
whenToUse: Hand the current conversation off to a fresh background agent that picks up the work immediately.
whenNotToUse: ""
tags:
  - background
  - conversation
  - current
  - fresh
  - hand
  - handoff
tools: []
triggers:
  - Hand the current conversation off to a fresh background agent that picks up the work immediately.
  - Help with Claude Handoff
  - Claude Handoff for my project
  - Claude Handoff guidance for Build AI & Agents
  - Claude Handoff workflow
examples:
  - task: "Help me with Claude Handoff: Hand the current conversation off to a fresh background agent that picks up the work immediately."
    context: "Task type: Build AI & Agents · Domain: Software Engineering"
  - task: I need a practical plan for Claude Handoff.
    context: Hand the current conversation off to a fresh background agent that picks up the work immediately.
  - task: Apply Claude Handoff to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/in-progress/claude-handoff/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/in-progress/claude-handoff/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/in-progress/claude-handoff/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: claude-handoff
    sourceKey: mattpocock
  taskTypeSlug: build
  domainSlug: software-engineering
  originalFrontmatter:
    argument-hint: What will the next session be used for?
---


Write a handoff summary of the current conversation so a fresh agent can continue the work. Save it to the temporary directory of the user's OS, then launch a background agent seeded with it as its prompt: `claude --bg --name "<descriptive name>" -- "$(cat <summary file>)"`. Passing the file keeps the shell from running backticks or expanding `$` in the summary. It starts in the current working directory and returns immediately; the user manages it with `claude agents`.

Always pass `-n`/`--name` with a descriptive name (e.g. `--name "Fix login bug"`); it sets the display name shown in the job list, session picker, and terminal title.

Include a "suggested skills" section in the summary, naming which skills the next agent should call the Skill tool for.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information, since the summary becomes the agent's prompt.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the summary accordingly.
