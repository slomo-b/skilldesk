---
name: Test Setup
slug: test-setup
category: Test & QA
domain: Game Development
summary: "Sets up the test framework and CI: tests/ directory, engine runner, GitHub Actions workflow. Use once, before the first sprint."
description: "Sets up the test framework and CI: tests/ directory, engine runner, GitHub Actions workflow. Use once, before the first sprint."
whenToUse: "Sets up the test framework and CI: tests/ directory, engine runner, GitHub Actions workflow. Use once, before the first sprint."
whenNotToUse: ""
tags:
  - unity
  - github-actions
  - test
  - actions
  - directory
  - engine
  - first
  - framework
tools:
  - Unity
  - GitHub Actions
triggers:
  - "Sets up the test framework and CI: tests/ directory, engine runner, GitHub Actions workflow."
  - Use once, before the first sprint.
  - Help with Test Setup
  - Test Setup for my project
  - Test Setup guidance for Test & QA
  - Test Setup workflow
examples:
  - task: "Help me with Test Setup: Sets up the test framework and CI: tests/ directory, engine runner, GitHub Actions workflow. Use once, before the first sprint."
    context: "Task type: Test & QA · Domain: Game Development"
  - task: I need a practical plan for Test Setup.
    context: "Sets up the test framework and CI: tests/ directory, engine runner, GitHub Actions workflow."
  - task: Apply Test Setup to my current project and guide me step by step.
    context: "Domain: Game Development"
riskLevel: low
version: 1.0.0
author: Donchitos
license: MIT
sourceUrl: https://github.com/Donchitos/Claude-Code-Game-Studios/blob/abc0de79d6ceb0b5d7aa693945849b3937afbe6a/.claude/skills/test-setup/SKILL.md
sourceRepo: Donchitos/Claude-Code-Game-Studios
sourcePath: .claude/skills/test-setup/SKILL.md
sourceCommit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
source: github
extra:
  github:
    repo: Donchitos/Claude-Code-Game-Studios
    path: .claude/skills/test-setup/SKILL.md
    commit: abc0de79d6ceb0b5d7aa693945849b3937afbe6a
    stars: 43741
    originalName: test-setup
    sourceKey: game-studios
  taskTypeSlug: test
  domainSlug: game-development
  originalFrontmatter:
    allowed-tools: Read, Glob, Grep, Write, Bash(grep -q 'com.unity.test-framework' Packages/manifest.json), Bash(bash .claude/scripts/test-scaffold.sh web*), Bash(bash "*/.claude/skills/test-setup/../../hooks/yaml-helper.sh" resolve_config *)
    argument-hint: "[force]"
    model: sonnet
---

!`bash "${CLAUDE_SKILL_DIR}/../../hooks/yaml-helper.sh" resolve_config --keys automation,workflow,qa.level`

**Automation mode**: Resolve `modes.automation` (`project.local.yaml` →
`project.yaml` → default `collaborative`). Every question and
every file write follows `.claude/docs/automation-modes.md`
(collaborative asks always · guided major-only · autonomous logs and proceeds;
`automation_always_ask` categories always prompt).

# Test Setup

This skill scaffolds the automated testing infrastructure for the project.
It detects the configured engine, generates the appropriate test runner
configuration, creates the standard directory layout, and wires up CI/CD
so tests run on every push.

Run this once during the Technical Setup phase, before any implementation
begins. A test framework installed at sprint start costs 30 minutes.
A test framework installed at sprint four costs 3 sprints.

**Output:** `tests/` directory structure + `.github/workflows/tests.yml`

---

## Phase 1: Detect Engine and Existing State

**Read `references/1-detect.md` now and follow it** — this phase's steps are in that file, not here. Read it again if the conversation was compacted or resumed during this phase.

## Phase 2: Present Plan

**Read `references/2-plan.md` now and follow it** — this phase's steps are in that file, not here. Read it again if the conversation was compacted or resumed during this phase.

## Phase 3: Create Directory Structure

**Read `references/3-directories.md` now and follow it** — this phase's steps are in that file, not here. Read it again if the conversation was compacted or resumed during this phase.

## Phase 4: Create CI/CD Workflow

**Read `references/4-ci.md` now and follow it** — this phase's steps are in that file, not here. Read it again if the conversation was compacted or resumed during this phase.

## Phase 5: Create Smoke Test Seed

**Read `references/5-smoke-seed.md` now and follow it** — this phase's steps are in that file, not here. Read it again if the conversation was compacted or resumed during this phase.

## Phase 6: Post-Setup Summary

**Read `references/6-summary.md` now and follow it** — this phase's steps are in that file, not here. Read it again if the conversation was compacted or resumed during this phase.

## Collaborative Protocol

- **Never overwrite existing test files** — only create files that are missing.
  If a test runner file exists, leave it as-is.
- **Always ask before creating files** — Phase 2 requires explicit approval.
- **Engine detection is non-negotiable** — if the engine is not configured,
  stop and redirect to `/setup-engine`. Do not guess.
- **`force` flag skips the "already exists" early-exit but never overwrites.**
  It means "create any missing files even if the directory already exists."
- For Unity CI, note that the `UNITY_LICENSE` secret must be configured
  manually. Do not attempt to automate license management.
