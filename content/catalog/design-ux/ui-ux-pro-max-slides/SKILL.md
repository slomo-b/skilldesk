---
name: Slides
slug: ui-ux-pro-max-slides
category: Design & UX
summary: Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies.
description: Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies.
whenToUse: Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies.
whenNotToUse: ""
tags:
  - design-ux
  - ui-ux-pro-max
  - chart
  - contextual
  - copywriting
  - design
  - formulas
tools: []
triggers:
  - Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies.
  - Hilfe bei Slides
  - Slides für mein Projekt
  - Unterstützung für Slides im Bereich Design & UX
  - Slides workflow
examples:
  - task: "Unterstütze mich bei Slides: Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies."
    context: "Domäne: Design & UX"
  - task: Ich brauche einen Umsetzungsplan für Slides.
    context: Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies.
  - task: Apply Slides to my current project and guide me step by step.
    context: "Domain: Design & UX"
riskLevel: low
version: 1.0.0
author: nextlevelbuilder
license: MIT
sourceUrl: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/8e8e3f93225267bf1e3fc11809c111a8e289f943/.claude/skills/slides/SKILL.md
sourceRepo: nextlevelbuilder/ui-ux-pro-max-skill
sourcePath: .claude/skills/slides/SKILL.md
sourceCommit: 8e8e3f93225267bf1e3fc11809c111a8e289f943
source: github
extra:
  github:
    repo: nextlevelbuilder/ui-ux-pro-max-skill
    path: .claude/skills/slides/SKILL.md
    commit: 8e8e3f93225267bf1e3fc11809c111a8e289f943
    stars: 165631
    originalName: slides
    sourceKey: ui-ux-pro-max
  originalFrontmatter:
    metadata:
      author: claudekit
      version: 1.0.0
    argument-hint: "[topic] [slide-count]"
---

# Slides

Strategic HTML presentation design with data visualization.

## When to Use

- Marketing presentations and pitch decks
- Data-driven slides with Chart.js
- Strategic slide design with layout patterns
- Copywriting-optimized presentation content

## Subcommands

| Subcommand | Description | Reference |
|------------|-------------|-----------|
| `create` | Create strategic presentation slides | `references/create.md` |

## Script Paths

Script paths in this skill and its `references/` are relative to the directory that contains this SKILL.md, not to the project: `scripts/<file>` is this skill's own `scripts/` folder, and `../<skill>/scripts/<file>` is a sibling sub-skill installed alongside it. Build the full path from that directory (Claude Code reports it as the skill's base directory when the skill loads) and keep the working directory at the project root — the scripts read and write project files such as `docs/brand-guidelines.md`, `assets/design-tokens.json` or `src/` relative to it.

## References (Knowledge Base)

| Topic | File |
|-------|------|
| Layout Patterns | `references/layout-patterns.md` |
| HTML Template | `references/html-template.md` |
| Copywriting Formulas | `references/copywriting-formulas.md` |
| Slide Strategies | `references/slide-strategies.md` |

## Routing

1. Parse subcommand from `$ARGUMENTS` (first word)
2. Load corresponding `references/{subcommand}.md`
3. Execute with remaining arguments
