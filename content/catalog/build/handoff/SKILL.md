---
name: Handoff
slug: handoff
category: Build & Implement
domain: Software Engineering
summary: Compact the current conversation into a handoff document for another agent to pick up.
description: Compact the current conversation into a handoff document for another agent to pick up.
whenToUse: Compact the current conversation into a handoff document for another agent to pick up.
whenNotToUse: ""
tags:
  - another
  - compact
  - conversation
  - current
  - document
tools: []
triggers:
  - Compact the current conversation into a handoff document for another agent to pick up.
  - Help with Handoff
  - Handoff for my project
  - Handoff guidance for Build & Implement
  - Handoff workflow
examples:
  - task: "Help me with Handoff: Compact the current conversation into a handoff document for another agent to pick up."
    context: "Task type: Build & Implement · Domain: Software Engineering"
  - task: I need a practical plan for Handoff.
    context: Compact the current conversation into a handoff document for another agent to pick up.
  - task: Apply Handoff to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/productivity/handoff/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/productivity/handoff/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/productivity/handoff/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: handoff
    sourceKey: mattpocock
  taskTypeSlug: build
  domainSlug: software-engineering
  originalFrontmatter:
    argument-hint: What will the next session be used for?
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save to the temporary directory of the user's OS (`$TMPDIR`, else `/tmp`; `%TEMP%` on Windows) - not the current workspace.

Start the document with the date and time you wrote it, and tell the next agent that every claim was true then but may have moved on: check any state (branches, PRs, issues) before acting on it.

Include a "suggested skills" section in the document, naming which skills the next agent should call the Skill tool for.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.
