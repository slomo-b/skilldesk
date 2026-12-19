---
name: Settings
slug: game-studios-settings
category: Game Development
summary: Old name of /project-settings. Prints one line, then runs /project-settings.
description: Old name of /project-settings. Prints one line, then runs /project-settings.
whenToUse: Old name of /project-settings. Prints one line, then runs /project-settings.
whenNotToUse: ""
tags:
  - game-development
  - game-studios
  - settings
  - line
  - name
  - prints
  - runs
tools: []
triggers:
  - Old name of /project-settings.
  - Prints one line, then runs /project-settings.
  - Hilfe bei Settings
  - Settings für mein Projekt
  - Unterstützung für Settings im Bereich Game Development
  - Settings workflow
examples:
  - task: "Unterstütze mich bei Settings: Old name of /project-settings. Prints one line, then runs /project-settings."
    context: "Domäne: Game Development"
  - task: Ich brauche einen Umsetzungsplan für Settings.
    context: Old name of /project-settings.
  - task: Apply Settings to my current project and guide me step by step.
    context: "Domain: Game Development"
riskLevel: low
version: 1.0.0
author: Donchitos
license: MIT
sourceUrl: https://github.com/Donchitos/Claude-Code-Game-Studios/blob/abc0de79d6ceb0b5d7aa693945849b3937afbe6a/.claude/skills/settings/SKILL.md
sourceRepo: Donchitos/Claude-Code-Game-Studios
sourcePath: .claude/skills/settings/SKILL.md
sourceCommit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
source: github
extra:
  github:
    repo: Donchitos/Claude-Code-Game-Studios
    path: .claude/skills/settings/SKILL.md
    commit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
    stars: 43741
    originalName: settings
    sourceKey: game-studios
  originalFrontmatter:
    allowed-tools: Skill(project-settings)
    argument-hint: "[key | key=value | --local key=value]"
    model: sonnet
---

# /settings — old name of /project-settings

Several AI tools keep `/settings` for a command of their own, so this skill is now
`/project-settings`.

1. Print this line exactly, as the first line of your reply:

   /settings is now /project-settings. Running /project-settings.

2. Run the `project-settings` skill with the Skill tool, passing these arguments unchanged
   (none, if this is empty): $ARGUMENTS

Do nothing else here: `/project-settings` does the work.
