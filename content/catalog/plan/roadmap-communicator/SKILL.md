---
name: Roadmap Communicator
slug: roadmap-communicator
category: Plan & Architect
domain: Product & Business
summary: Write roadmap narratives, release notes, changelogs, stakeholder updates. Use whenever the user explains plans to execs, engineers or customers.
description: Write roadmap narratives, release notes, changelogs, stakeholder updates. Use whenever the user explains plans to execs, engineers or customers.
whenToUse: Use whenever the user explains plans to execs, engineers or customers. Write roadmap narratives, release notes, changelogs, stakeholder updates.
whenNotToUse: ""
tags:
  - roadmap
  - changelogs
  - communicator
  - customers
  - engineers
  - execs
tools: []
triggers:
  - Use whenever the user explains plans to execs, engineers or customers.
  - Write roadmap narratives, release notes, changelogs, stakeholder updates.
  - Help with Roadmap Communicator
  - Roadmap Communicator for my project
  - Roadmap Communicator guidance for Plan & Architect
  - Roadmap Communicator workflow
examples:
  - task: "Help me with Roadmap Communicator: Write roadmap narratives, release notes, changelogs, stakeholder updates. Use whenever the user explains plans to execs, engineers or customers."
    context: "Task type: Plan & Architect · Domain: Product & Business"
  - task: I need a practical plan for Roadmap Communicator.
    context: Use whenever the user explains plans to execs, engineers or customers.
  - task: Apply Roadmap Communicator to my current project and guide me step by step.
    context: "Domain: Product & Business"
riskLevel: low
version: 1.0.0
author: Alireza Rezvani
license: MIT
sourceUrl: https://github.com/alirezarezvani/claude-skills/blob/40b19f35dbeb989f87fae219f700cbc7af635a61/product-team/skills/roadmap-communicator/SKILL.md
sourceRepo: alirezarezvani/claude-skills
sourcePath: product-team/skills/roadmap-communicator/SKILL.md
sourceCommit: 40b19f35dbeb989f87fae219f700cbc7af635a61
source: github
extra:
  github:
    repo: alirezarezvani/claude-skills
    path: product-team/skills/roadmap-communicator/SKILL.md
    commit: 40b19f35dbeb989f87fae219f700cbc7af635a61
    stars: 31436
    originalName: roadmap-communicator
    sourceKey: alirezarezvani
  taskTypeSlug: plan
  domainSlug: product-business
---

# Roadmap Communicator

Create clear roadmap communication artifacts for internal and external stakeholders.

## When To Use

Use this skill for:
- Building roadmap presentations in different formats
- Writing stakeholder updates (board, engineering, customers)
- Producing release notes (user-facing and internal)
- Generating changelogs from git history
- Structuring feature announcements

## Roadmap Formats

1. Now / Next / Later
- Best for uncertainty and strategic flexibility.
- Communicate direction without false precision.

2. Timeline roadmap
- Best for fixed-date commitments and launch coordination.
- Requires active risk and dependency management.

3. Theme-based roadmap
- Best for outcome-led planning and cross-team alignment.
- Groups initiatives by problem space or strategic objective.

See `references/roadmap-templates.md` for templates.

## Stakeholder Update Patterns

### Board / Executive
- Outcome and risk oriented
- Focus on progress against strategic goals
- Highlight trade-offs and required decisions

### Engineering
- Scope, dependencies, and sequencing clarity
- Status, blockers, and resourcing implications

### Customers
- Value narrative and timing window
- What is available now vs upcoming
- Clear expectation setting

See `references/communication-templates.md` for reusable templates.

## Release Notes Guidance

### User-Facing Release Notes
- Lead with user value, not internal implementation details.
- Group by workflows or user jobs.
- Include migration/behavior changes explicitly.

### Internal Release Notes
- Include technical details, operational impact, and known issues.
- Capture rollout plan, rollback criteria, and monitoring notes.

## Changelog Generation

Use:
```bash
python3 scripts/changelog_generator.py --from v1.0.0 --to HEAD
```

Features:
- Reads git log range
- Parses conventional commit prefixes
- Groups entries by type (`feat`, `fix`, `chore`, etc.)
- Outputs markdown or plain text

## Feature Announcement Framework

1. Problem context
2. What changed
3. Why it matters
4. Who benefits most
5. How to get started
6. Call to action and feedback channel

## Communication Quality Checklist

- [ ] Audience-specific framing is explicit.
- [ ] Outcomes and trade-offs are clear.
- [ ] Terminology is consistent across artifacts.
- [ ] Risks and dependencies are not hidden.
- [ ] Next actions and owners are specified.
