---
name: Wiki Changelog
slug: wiki-changelog
category: Write & Communicate
domain: Software Engineering
summary: Analyzes git commit history and generates structured changelogs categorized by change type. Use when the user asks about recent changes, wants a changelog, or needs to understand what changed in the repository.
description: Analyzes git commit history and generates structured changelogs categorized by change type. Use when the user asks about recent changes, wants a changelog, or needs to understand what changed in the repository.
whenToUse: the user asks about recent changes, wants a changelog, or needs to understand what changed in the repository. Analyzes git commit history and generates structured changelogs categorized by change type.
whenNotToUse: ""
tags:
  - azure
  - changelog
  - analyzes
  - asks
  - categorized
  - change
  - changed
tools:
  - Azure
triggers:
  - the user asks about recent changes, wants a changelog, or needs to understand what changed in the repository.
  - Analyzes git commit history and generates structured changelogs categorized by change type.
  - Help with Wiki Changelog
  - Wiki Changelog for my project
  - Wiki Changelog guidance for Write & Communicate
  - Wiki Changelog workflow
examples:
  - task: "Help me with Wiki Changelog: Analyzes git commit history and generates structured changelogs categorized by change type. Use when the user asks about recent changes, wants a changelog, or needs to understand…"
    context: "Task type: Write & Communicate · Domain: Software Engineering"
  - task: I need a practical plan for Wiki Changelog.
    context: the user asks about recent changes, wants a changelog, or needs to understand what changed in the repository.
  - task: Apply Wiki Changelog to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Microsoft
license: MIT
sourceUrl: https://github.com/microsoft/skills/blob/a50fc3f32c922763fef923d8ce4623fd5badbf73/.github/plugins/deep-wiki/skills/wiki-changelog/SKILL.md
sourceRepo: microsoft/skills
sourcePath: .github/plugins/deep-wiki/skills/wiki-changelog/SKILL.md
sourceCommit: a50fc3f32c922763fef923d8ce4623fd5badbf73
source: github
extra:
  github:
    repo: microsoft/skills
    path: .github/plugins/deep-wiki/skills/wiki-changelog/SKILL.md
    commit: a50fc3f32c922763fef923d8ce4623fd5badbf73
    stars: 3355
    originalName: wiki-changelog
    sourceKey: microsoft
  taskTypeSlug: write
  domainSlug: software-engineering
  originalFrontmatter:
    license: MIT
    metadata:
      author: Microsoft
      version: 1.0.0
---

# Wiki Changelog

Generate structured changelogs from git history.

## Source Repository Resolution (MUST DO FIRST)

Before generating any changelog, you MUST determine the source repository context:

1. **Check for git remote**: Run `git remote get-url origin` to detect if a remote exists
2. **Ask the user**: _"Is this a local-only repository, or do you have a source repository URL (e.g., GitHub, Azure DevOps)?"_
   - Remote URL provided → store as `REPO_URL`, use **linked citations** for commit hashes and file references
   - Local-only → use plain commit hashes and file references
3. **Do NOT proceed** until source repo context is resolved

## When to Activate

- User asks "what changed recently", "generate a changelog", "summarize commits"
- User wants to understand recent development activity

## Procedure

1. Examine git log (commits, dates, authors, messages)
2. Group by time period: daily (last 7 days), weekly (older)
3. Classify each commit: Features (🆕), Fixes (🐛), Refactoring (🔄), Docs (📝), Config (🔧), Dependencies (📦), Breaking (⚠️)
4. Generate concise user-facing descriptions using project terminology

## Constraints

- Focus on user-facing changes
- Merge related commits into coherent descriptions
- Use project terminology from README
- Highlight breaking changes prominently with migration notes
- When `REPO_URL` is available, link commit hashes: `[abc1234](REPO_URL/commit/abc1234)` and changed files: `[file_path](REPO_URL/blob/BRANCH/file_path)`
