---
name: Git Guardrails Claude Code
slug: mattpocock-git-guardrails-claude-code
category: Software Engineering
summary: Set up Claude Code hooks to block dangerous git commands (push, reset --hard, clean, branch -D, etc.) before they execute. Use when user wants to prevent destructive git operations, add git safety hooks, or block git push/reset in Claude Code.
description: Set up Claude Code hooks to block dangerous git commands (push, reset --hard, clean, branch -D, etc.) before they execute. Use when user wants to prevent destructive git operations, add git safety hooks, or block git push/reset in Claude Code.
whenToUse: user wants to prevent destructive git operations, add git safety hooks, or block git push/reset in Claude Code. Set up Claude Code hooks to block dangerous git commands (push, reset --hard, clean, branch -D, etc.) before they execute.
whenNotToUse: ""
tags:
  - software-engineering
  - mattpocock
  - claude
  - block
  - hooks
  - push
  - reset
tools: []
triggers:
  - user wants to prevent destructive git operations, add git safety hooks, or block git push/reset in Claude Code.
  - Set up Claude Code hooks to block dangerous git commands (push, reset --hard, clean, branch -D, etc.) before they execute.
  - Hilfe bei Git Guardrails Claude Code
  - Git Guardrails Claude Code für mein Projekt
  - Unterstützung für Git Guardrails Claude Code im Bereich Software Engineering
  - Git Guardrails Claude Code workflow
examples:
  - task: "Unterstütze mich bei Git Guardrails Claude Code: Set up Claude Code hooks to block dangerous git commands (push, reset --hard, clean, branch -D, etc.) before they execute. Use when user wants to prevent destructive git operation…"
    context: "Domäne: Software Engineering"
  - task: Ich brauche einen Umsetzungsplan für Git Guardrails Claude Code.
    context: user wants to prevent destructive git operations, add git safety hooks, or block git push/reset in Claude Code.
  - task: Apply Git Guardrails Claude Code to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: medium
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/misc/git-guardrails-claude-code/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/misc/git-guardrails-claude-code/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/misc/git-guardrails-claude-code/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: git-guardrails-claude-code
    sourceKey: mattpocock
---

# Setup Git Guardrails

Sets up a PreToolUse hook that intercepts and blocks dangerous git commands before Claude executes them.

## What Gets Blocked

- `git push` (all variants including `--force`)
- `git reset --hard`
- `git clean -f` / `git clean -fd`
- `git branch -D`
- `git checkout .` / `git restore .`

When blocked, Claude sees a message telling it that it does not have authority to access these commands.

## Steps

### 1. Ask scope

Ask the user: install for **this project only** (`.claude/settings.json`) or **all projects** (`~/.claude/settings.json`)?

### 2. Copy the hook script

The bundled script is at: [scripts/block-dangerous-git.sh](scripts/block-dangerous-git.sh)

Copy it to the target location based on scope:

- **Project**: `.claude/hooks/block-dangerous-git.sh`
- **Global**: `~/.claude/hooks/block-dangerous-git.sh`

Make it executable with `chmod +x`.

### 3. Add hook to settings

Add to the appropriate settings file:

**Project** (`.claude/settings.json`):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-dangerous-git.sh"
          }
        ]
      }
    ]
  }
}
```

**Global** (`~/.claude/settings.json`):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "~/.claude/hooks/block-dangerous-git.sh"
          }
        ]
      }
    ]
  }
}
```

If the settings file already exists, merge the hook into the existing `hooks.PreToolUse` array. Don't overwrite other settings.

### 4. Ask about customization

Ask if user wants to add or remove any patterns from the blocked list. Edit the copied script accordingly.

### 5. Verify

Run a quick test:

```bash
echo '{"tool_input":{"command":"git push origin main"}}' | <path-to-script>
```

Should exit with code 2 and print a BLOCKED message to stderr.
