---
name: Prototype
slug: prototype-2
category: Build & Implement
domain: Software Engineering
summary: Build a throwaway prototype to answer a design question. Use when the user wants to sanity-check whether a state model or logic feels right, or explore what a UI should look like.
description: Build a throwaway prototype to answer a design question. Use when the user wants to sanity-check whether a state model or logic feels right, or explore what a UI should look like.
whenToUse: the user wants to sanity-check whether a state model or logic feels right, or explore what a UI should look like. Build a throwaway prototype to answer a design question.
whenNotToUse: ""
tags:
  - python
  - prototype
  - answer
  - check
  - design
  - explore
  - feels
tools:
  - Python
triggers:
  - the user wants to sanity-check whether a state model or logic feels right, or explore what a UI should look like.
  - Build a throwaway prototype to answer a design question.
  - Help with Prototype
  - Prototype for my project
  - Prototype guidance for Design & UX
  - Prototype workflow
examples:
  - task: "Help me with Prototype: Build a throwaway prototype to answer a design question. Use when the user wants to sanity-check whether a state model or logic feels right, or explore what a UI should look like."
    context: "Task type: Design & UX · Domain: Software Engineering"
  - task: I need a practical plan for Prototype.
    context: the user wants to sanity-check whether a state model or logic feels right, or explore what a UI should look like.
  - task: Apply Prototype to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/engineering/prototype/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/engineering/prototype/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/engineering/prototype/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: prototype
    sourceKey: mattpocock
  taskTypeSlug: build
  domainSlug: software-engineering
---


# Prototype

A prototype is **throwaway code that answers a question**. The question decides the shape.

## Pick a branch

Identify which question is being answered, using the user's prompt, the surrounding code, or by asking if the user is around:

- **"Does this logic / state model feel right?"** → read [LOGIC.md](LOGIC.md).
- **"What should this look like?"** → read [UI.md](UI.md).

The two branches produce very different artifacts, so getting this wrong wastes the whole prototype. If the question is genuinely ambiguous and the user isn't reachable, default to whichever branch better matches the surrounding code (a backend module → logic; a page or component → UI) and state the assumption at the top of the prototype.

## Rules that apply to both

1. **Throwaway from day one, and clearly marked as such.** Locate the prototype code close to where it will actually be used (next to the module or page it's prototyping for) so context is obvious, but name it so a casual reader can see it's a prototype, not production. For throwaway UI routes, obey whatever routing convention the project already uses; don't invent a new top-level structure.
2. **Trivial to run.** A UI prototype starts from one command in the project's task runner: `pnpm <name>`, `python <path>`, `bun <path>`, etc. A logic demo is a single HTML file the user double-clicks. Either way, no thinking required to start it.
3. **No persistence by default.** State lives in memory. Persistence is the thing the prototype is _checking_, not something it should depend on. If the question explicitly involves a database, hit a scratch DB or a local file with a clear "PROTOTYPE, wipe me" name.
4. **Skip the polish.** No tests, no error handling beyond what makes the prototype _runnable_, no abstractions. The point is to learn something fast.
5. **Surface the state.** After every action (logic) or on every variant switch (UI), print or render the full relevant state so the user can see what changed.
6. **Capture it when done.** Fold any validated decision into the real code, then capture the prototype itself as a **primary source**: commit it to a throwaway branch, out of main, and leave a context pointer to that branch on the implementation issue. Capture the answer too (the verdict and the question it settled) in the issue or a commit. The main branch keeps only the validated decision.
