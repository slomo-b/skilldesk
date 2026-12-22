---
name: /changelog — old name of /write-changelog
slug: changelog
category: Write & Communicate
domain: Game Development
summary: Old name of /write-changelog. Prints one line, then runs /write-changelog.
description: Old name of /write-changelog. Prints one line, then runs /write-changelog.
whenToUse: Old name of /write-changelog. Prints one line, then runs /write-changelog.
whenNotToUse: ""
tags:
  - line
  - name
  - prints
  - runs
tools: []
triggers:
  - Old name of /write-changelog.
  - Prints one line, then runs /write-changelog.
  - Help with Changelog
  - Changelog for my project
  - Changelog guidance for Write & Communicate
  - Changelog workflow
examples:
  - task: "Help me with Changelog: Old name of /write-changelog. Prints one line, then runs /write-changelog."
    context: "Task type: Write & Communicate · Domain: Game Development"
  - task: I need a practical plan for Changelog.
    context: Old name of /write-changelog.
  - task: Apply Changelog to my current project and guide me step by step.
    context: "Domain: Game Development"
riskLevel: low
version: 1.0.0
author: Donchitos
license: MIT
sourceUrl: https://github.com/Donchitos/Claude-Code-Game-Studios/blob/abc0de79d6ceb0b5d7aa693945849b3937afbe6a/.claude/skills/changelog/SKILL.md
sourceRepo: Donchitos/Claude-Code-Game-Studios
sourcePath: .claude/skills/changelog/SKILL.md
sourceCommit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
source: github
extra:
  github:
    repo: Donchitos/Claude-Code-Game-Studios
    path: .claude/skills/changelog/SKILL.md
    commit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
    stars: 43741
    originalName: changelog
    sourceKey: game-studios
  taskTypeSlug: write
  domainSlug: game-development
  originalFrontmatter:
    allowed-tools: Skill(write-changelog)
    argument-hint: "[version|sprint-number]"
    model: sonnet
---

# /changelog — old name of /write-changelog

Several AI tools keep `/changelog` for a command of their own, so this skill is now
`/write-changelog`.

1. Print this line exactly, as the first line of your reply:

   /changelog is now /write-changelog. Running /write-changelog.

2. Run the `write-changelog` skill with the Skill tool, passing these arguments unchanged
   (none, if this is empty): $ARGUMENTS

Do nothing else here: `/write-changelog` does the work.
