---
name: Research
slug: mattpocock-research
category: Software Engineering
summary: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
description: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
whenToUse: the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent. Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo.
whenNotToUse: ""
tags:
  - software-engineering
  - mattpocock
  - background
  - capture
  - delegated
  - docs
  - facts
tools: []
triggers:
  - the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
  - Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo.
  - Hilfe bei Research
  - Research für mein Projekt
  - Unterstützung für Research im Bereich Software Engineering
  - Research workflow
examples:
  - task: "Unterstütze mich bei Research: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts ga…"
    context: "Domäne: Software Engineering"
  - task: Ich brauche einen Umsetzungsplan für Research.
    context: the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
  - task: Apply Research to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/engineering/research/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/engineering/research/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/engineering/research/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: research
    sourceKey: mattpocock
---

Spin up a **background agent** to do the research, so you keep working while it reads. Start it with a fresh context window.

Its job:

1. Investigate the question against **primary sources** (official docs, source code, specs, first-party APIs), not a secondary write-up of them. Follow every claim back to the source that owns it.
2. Write the findings to a single Markdown file, citing each claim's source.
3. Save it where the repo already keeps such notes; match the existing convention, and if there is none, put it somewhere sensible and say where.
