---
name: Loop ME
slug: loop-me
category: Build & Implement
domain: Software Engineering
summary: Grill me about specs for the workflows I want to build, within this workspace.
description: Grill me about specs for the workflows I want to build, within this workspace.
whenToUse: Grill me about specs for the workflows I want to build, within this workspace.
whenNotToUse: ""
tags:
  - grill
  - loop
  - specs
  - workspace
tools: []
triggers:
  - Grill me about specs for the workflows I want to build, within this workspace.
  - Help with Loop ME
  - Loop ME for my project
  - Loop ME guidance for Build & Implement
  - Loop ME workflow
examples:
  - task: "Help me with Loop ME: Grill me about specs for the workflows I want to build, within this workspace."
    context: "Task type: Build & Implement · Domain: Software Engineering"
  - task: I need a practical plan for Loop ME.
    context: Grill me about specs for the workflows I want to build, within this workspace.
  - task: Apply Loop ME to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/in-progress/loop-me/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/in-progress/loop-me/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/in-progress/loop-me/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: loop-me
    sourceKey: mattpocock
  taskTypeSlug: build
  domainSlug: software-engineering
  originalFrontmatter:
    argument-hint: A workflow to design, or nothing to go find one
---

Run a stateful `/grilling` session whose only output is **workflow** specs. Use the grilling discipline (relentless, a round of questions at a time, a recommended answer attached to each) aimed at the vocabulary and goal below. Create, edit, and delete specs as the grilling resolves things.

## The loop lens

A **loop** is a recurring pattern in the user's life: their career, their week, their morning, a single repeated activity. Picturing a life as loops within loops reveals how predictable its activities really are, which is what makes them worth **delegating**. Use the lens to find loops worth specifying, and propose ones the user hasn't noticed.

A **workflow** is the spec of one loop, made real. You run a workflow on a loop: the loop is its running instantiation. Workflows live in `workflows/*.md` and are the source of truth.

## Vocabulary

A shared language, reached for only when a workflow calls for it: never a checklist. **Mandate nothing structural**: a workflow needs no AI, no checkpoint, and no schedule unless the grilling shows it does.

- **Trigger**: what fires each run, an **event** (a new email, a new issue) or a **schedule** (every morning). Event-triggering is usually the more efficient.
- **Checkpoint**: a human-in-the-loop point where the user is asked to verify or decide. Some workflows have none and run autonomously; some use no AI at all.
- **Push right**: defer the checkpoint as far as it will go. Do maximal work before involving the human, so they are asked once, late, with everything prepared.
- **Brief**: what a checkpoint presents, a tight, decision-ready summary (what was produced, why, and a link down to the asset itself), never the raw output. The user reads a brief, not a draft. Speed of review is imperative.

## Definition of done

A workflow spec is done when an implementer agent could build it without asking a single question. Grill until then; nothing is done while a question remains.

## The workspace

- `workflows/*.md`: one spec per workflow.
- `NOTES.md`: raw notes on the user's world, the tools they use, the channels they process, and their own terminology for both. When it is empty or thin, interview them about their world before specifying anything. Sharpen fuzzy terms into canonical ones as they surface, and record them here.
