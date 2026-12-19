---
name: Skill Installer
slug: skill-installer
category: Build & Implement
domain: AI & Agents
summary: Install Codex skills into $CODEX_HOME/skills from a curated list or a GitHub repo path. Use when a user asks to list installable skills, install a curated skill, or install a skill from another repo (including private repos).
description: Install Codex skills into $CODEX_HOME/skills from a curated list or a GitHub repo path. Use when a user asks to list installable skills, install a curated skill, or install a skill from another repo (including private repos).
whenToUse: a user asks to list installable skills, install a curated skill, or install a skill from another repo (including private repos). Install Codex skills into $CODEX_HOME/skills from a curated list or a GitHub repo path.
whenNotToUse: ""
tags:
  - install
  - curated
  - list
  - repo
  - another
  - asks
tools: []
triggers:
  - a user asks to list installable skills, install a curated skill, or install a skill from another repo (including private repos).
  - Install Codex skills into $CODEX_HOME/skills from a curated list or a GitHub repo path.
  - Help with Skill Installer
  - Skill Installer for my project
  - Skill Installer guidance for Build & Implement
  - Skill Installer workflow
examples:
  - task: "Help me with Skill Installer: Install Codex skills into $CODEX_HOME/skills from a curated list or a GitHub repo path. Use when a user asks to list installable skills, install a curated skill, or install a skil…"
    context: "Task type: Build & Implement · Domain: AI & Agents"
  - task: I need a practical plan for Skill Installer.
    context: a user asks to list installable skills, install a curated skill, or install a skill from another repo (including private repos).
  - task: Apply Skill Installer to my current project and guide me step by step.
    context: "Domain: AI & Agents"
riskLevel: low
version: 1.0.0
author: OpenAI
license: Apache-2.0
sourceUrl: https://github.com/openai/skills/blob/49f948faa9258a0c61caceaf225e179651397431/skills/.system/skill-installer/SKILL.md
sourceRepo: openai/skills
sourcePath: skills/.system/skill-installer/SKILL.md
sourceCommit: 49f948faa9258a0c61caceaf225e179651397431
source: github
extra:
  github:
    repo: openai/skills
    path: skills/.system/skill-installer/SKILL.md
    commit: 49f948faa9258a0c61caceaf225e179651397431
    stars: 30500
    originalName: skill-installer
    sourceKey: openai
  taskTypeSlug: build
  domainSlug: ai-agents
  originalFrontmatter:
    metadata:
      short-description: Install curated skills from openai/skills or other repos
---

# Skill Installer

Helps install skills. By default these are from https://github.com/openai/skills/tree/main/skills/.curated, but users can also provide other locations.

Use the helper scripts based on the task:
- List skills when the user asks what is available, or if the user uses this skill without specifying what to do. Default listing is `.curated`, but you can pass `--path skills/.experimental` when they ask about experimental skills.
- Install from the curated list when the user provides a skill name.
- Install from another repo when the user provides a GitHub repo/path (including private repos).

Install skills with the helper scripts.

## Communication

When listing skills, output approximately as follows, depending on the context of the user's request. If they ask about experimental skills, list from `.experimental` instead of `.curated` and label the source accordingly:
"""
Skills from {repo}:
1. skill-1
2. skill-2 (already installed)
3. ...
Which ones would you like installed?
"""

After installing a skill, tell the user it will be available on their next turn.

## Scripts

All of these scripts use network, so when running in the sandbox, request escalation when running them.

- `scripts/list-skills.py` (prints skills list with installed annotations)
- `scripts/list-skills.py --format json`
- Example (experimental list): `scripts/list-skills.py --path skills/.experimental`
- `scripts/install-skill-from-github.py --repo <owner>/<repo> --path <path/to/skill> [<path/to/skill> ...]`
- `scripts/install-skill-from-github.py --url https://github.com/<owner>/<repo>/tree/<ref>/<path>`
- Example (experimental skill): `scripts/install-skill-from-github.py --repo openai/skills --path skills/.experimental/<skill-name>`

## Behavior and Options

- Defaults to direct download for public GitHub repos.
- If download fails with auth/permission errors, falls back to git sparse checkout.
- Aborts if the destination skill directory already exists.
- Installs into `$CODEX_HOME/skills/<skill-name>` (defaults to `~/.codex/skills`).
- Multiple `--path` values install multiple skills in one run, each named from the path basename unless `--name` is supplied.
- Options: `--ref <ref>` (default `main`), `--dest <path>`, `--method auto|download|git`.

## Notes

- Curated listing is fetched from `https://github.com/openai/skills/tree/main/skills/.curated` via the GitHub API. If it is unavailable, explain the error and exit.
- Private GitHub repos can be accessed via existing git credentials or optional `GITHUB_TOKEN`/`GH_TOKEN` for download.
- Git fallback tries HTTPS first, then SSH.
- The skills at https://github.com/openai/skills/tree/main/skills/.system are preinstalled, so no need to help users install those. If they ask, just explain this. If they insist, you can download and overwrite.
- Installed annotations come from `$CODEX_HOME/skills`.
