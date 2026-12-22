---
name: /help — old name of /next-step
slug: help
category: Build & Implement
domain: Game Development
summary: Old name of /next-step. Prints one line, then runs /next-step.
description: Old name of /next-step. Prints one line, then runs /next-step.
whenToUse: Prints one line, then runs /next-step.
whenNotToUse: ""
tags:
  - next
  - step
  - line
  - name
  - prints
  - runs
tools: []
triggers:
  - Prints one line, then runs /next-step.
  - Help with Help
  - Help for my project
  - Help guidance for Build & Implement
  - Help workflow
examples:
  - task: "Help me with Help: Old name of /next-step. Prints one line, then runs /next-step."
    context: "Task type: Build & Implement · Domain: Game Development"
  - task: I need a practical plan for Help.
    context: Prints one line, then runs /next-step.
  - task: Apply Help to my current project and guide me step by step.
    context: "Domain: Game Development"
riskLevel: low
version: 1.0.0
author: Donchitos
license: MIT
sourceUrl: https://github.com/Donchitos/Claude-Code-Game-Studios/blob/abc0de79d6ceb0b5d7aa693945849b3937afbe6a/.claude/skills/help/SKILL.md
sourceRepo: Donchitos/Claude-Code-Game-Studios
sourcePath: .claude/skills/help/SKILL.md
sourceCommit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
source: github
extra:
  github:
    repo: Donchitos/Claude-Code-Game-Studios
    path: .claude/skills/help/SKILL.md
    commit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
    stars: 43741
    originalName: help
    sourceKey: game-studios
  taskTypeSlug: build
  domainSlug: game-development
  originalFrontmatter:
    allowed-tools: Skill(next-step)
    argument-hint: "[optional: what you just finished, e.g. 'finished design-review' or 'stuck on ADRs']"
    model: haiku
---

# /help — old name of /next-step

Most AI tools keep `/help` for a command of their own, so this skill is now
`/next-step`.

1. Print this line exactly, as the first line of your reply:

   /help is now /next-step. Running /next-step.

2. Run the `next-step` skill with the Skill tool, passing these arguments unchanged
   (none, if this is empty): $ARGUMENTS

Do nothing else here: `/next-step` does the work.
