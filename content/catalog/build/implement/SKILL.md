---
name: Implement
slug: implement
category: Build & Implement
domain: Software Engineering
summary: Implement a piece of work based on a spec or set of tickets.
description: Implement a piece of work based on a spec or set of tickets.
whenToUse: Implement a piece of work based on a spec or set of tickets.
whenNotToUse: ""
tags:
  - piece
  - spec
  - tickets
tools: []
triggers:
  - Implement a piece of work based on a spec or set of tickets.
  - Help with Implement
  - Implement for my project
  - Implement guidance for Build & Implement
  - Implement workflow
examples:
  - task: "Help me with Implement: Implement a piece of work based on a spec or set of tickets."
    context: "Task type: Build & Implement · Domain: Software Engineering"
  - task: I need a practical plan for Implement.
    context: Implement a piece of work based on a spec or set of tickets.
  - task: Apply Implement to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/engineering/implement/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/engineering/implement/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/engineering/implement/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: implement
    sourceKey: mattpocock
  taskTypeSlug: build
  domainSlug: software-engineering
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Once done, commit your work to the current branch.

Then call the Skill tool with "code-review" to review all commits made in this session. Commit any fixes on top.
