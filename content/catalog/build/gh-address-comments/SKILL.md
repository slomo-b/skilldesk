---
name: GH Address Comments
slug: gh-address-comments
category: Build & Implement
domain: Software Engineering
summary: Help address review/issue comments on the open GitHub PR for the current branch using gh CLI; verify gh auth first and prompt the user to authenticate if not logged in.
description: Help address review/issue comments on the open GitHub PR for the current branch using gh CLI; verify gh auth first and prompt the user to authenticate if not logged in.
whenToUse: Help address review/issue comments on the open GitHub PR for the current branch using gh CLI verify gh auth first and prompt the user to authenticate if not logged in.
whenNotToUse: ""
tags:
  - address
  - comments
  - auth
  - authenticate
  - branch
  - current
tools: []
triggers:
  - Help address review/issue comments on the open GitHub PR for the current branch using gh CLI
  - verify gh auth first and prompt the user to authenticate if not logged in.
  - Help with GH Address Comments
  - GH Address Comments for my project
  - GH Address Comments guidance for Review & Improve
  - GH Address Comments workflow
examples:
  - task: "Help me with GH Address Comments: Help address review/issue comments on the open GitHub PR for the current branch using gh CLI; verify gh auth first and prompt the user to authenticate if not logged in."
    context: "Task type: Review & Improve · Domain: Software Engineering"
  - task: I need a practical plan for GH Address Comments.
    context: Help address review/issue comments on the open GitHub PR for the current branch using gh CLI
  - task: Apply GH Address Comments to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: OpenAI
license: Apache-2.0
sourceUrl: https://github.com/openai/skills/blob/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/gh-address-comments/SKILL.md
sourceRepo: openai/skills
sourcePath: skills/.curated/gh-address-comments/SKILL.md
sourceCommit: 49f948faa9258a0c61caceaf225e179651397431
source: github
extra:
  github:
    repo: openai/skills
    path: skills/.curated/gh-address-comments/SKILL.md
    commit: 49f948faa9258a0c61caceaf225e179651397431
    stars: 30500
    originalName: gh-address-comments
    sourceKey: openai
  taskTypeSlug: build
  domainSlug: software-engineering
  originalFrontmatter:
    metadata:
      short-description: Address comments in a GitHub PR review
---


# PR Comment Handler

Guide to find the open PR for the current branch and address its comments with gh CLI. Run all `gh` commands with elevated network access.

Prereq: ensure `gh` is authenticated (for example, run `gh auth login` once), then run `gh auth status` with escalated permissions (include workflow/repo scopes) so `gh` commands succeed. If sandboxing blocks `gh auth status`, rerun it with `sandbox_permissions=require_escalated`.

## 1) Inspect comments needing attention
- Run scripts/fetch_comments.py which will print out all the comments and review threads on the PR

## 2) Ask the user for clarification
- Number all the review threads and comments and provide a short summary of what would be required to apply a fix for it
- Ask the user which numbered comments should be addressed

## 3) If user chooses comments
- Apply fixes for the selected comments

Notes:
- If gh hits auth/rate issues mid-run, prompt the user to re-authenticate with `gh auth login`, then retry.
