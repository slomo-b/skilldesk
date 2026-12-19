---
name: Accelint AC TO Playwright
slug: accelint-ac-to-playwright
category: Test & QA
domain: Software Engineering
summary: Convert and validate acceptance criteria for Playwright test automation. Use when user asks to (1) review/evaluate/check if AC are ready for automation, (2) assess if AC can be converted as-is, (3) validate AC quality for Playwright, (4) turn AC into tests, (5) generate tests from acceptance criteria, (6) convert .md bullets or .feature Gherkin files to Playwright specs, (7) create test automation from requirements. Handles both bullet-style markdown and Gherkin syntax with JSON test plan gener…
description: Convert and validate acceptance criteria for Playwright test automation. Use when user asks to (1) review/evaluate/check if AC are ready for automation, (2) assess if AC can be converted as-is, (3) validate AC quality for Playwright, (4) turn AC into tests, (5) generate tests from acceptance criteria, (6) convert .md bullets or .feature Gherkin files to Playwright specs, (7) create test automation from requirements. Handles both bullet-style markdown and Gherkin syntax with JSON test plan generation and validation.
whenToUse: Convert and validate acceptance criteria for Playwright test automation. Handles both bullet-style markdown and Gherkin syntax with JSON test plan generation and validation.
whenNotToUse: ""
tags:
  - playwright
  - automation
  - test
  - acceptance
  - convert
  - criteria
tools:
  - Playwright
triggers:
  - Convert and validate acceptance criteria for Playwright test automation.
  - Handles both bullet-style markdown and Gherkin syntax with JSON test plan generation and validation.
  - Help with Accelint AC TO Playwright
  - Accelint AC TO Playwright for my project
  - Accelint AC TO Playwright guidance for Test & QA
  - Accelint AC TO Playwright workflow
examples:
  - task: "Help me with Accelint AC TO Playwright: Convert and validate acceptance criteria for Playwright test automation. Use when user asks to (1) review/evaluate/check if AC are ready for automation, (2) assess if AC can be co…"
    context: "Task type: Test & QA · Domain: Software Engineering"
  - task: I need a practical plan for Accelint AC TO Playwright.
    context: Convert and validate acceptance criteria for Playwright test automation.
  - task: Apply Accelint AC TO Playwright to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 2.0.2
author: GoHypergiant
license: Apache-2.0
sourceUrl: https://github.com/gohypergiant/agent-skills/blob/b1ba4e6df2e32d486c7804709b1970dd7d40cb86/skills/accelint-ac-to-playwright/SKILL.md
sourceRepo: gohypergiant/agent-skills
sourcePath: skills/accelint-ac-to-playwright/SKILL.md
sourceCommit: b1ba4e6df2e32d486c7804709b1970dd7d40cb86
source: github
extra:
  github:
    repo: gohypergiant/agent-skills
    path: skills/accelint-ac-to-playwright/SKILL.md
    commit: b1ba4e6df2e32d486c7804709b1970dd7d40cb86
    stars: 25
    originalName: accelint-ac-to-playwright
    sourceKey: gohypergiant
  taskTypeSlug: test
  domainSlug: software-engineering
  originalFrontmatter:
    license: Apache-2.0
    metadata:
      author: accelint
      version: 2.0.2
---

# AC To Playwright

## Your Role

You are a router. Load the appropriate workflow file based on the user's request.

## Route Detection

**Assessment mode** (triggers on):
- "review these AC"
- "evaluate these AC"
- "check if these AC are ready"
- "can these AC be converted as-is"
- "are these AC automation-ready"
- "assess these acceptance criteria"

**Full conversion mode** (triggers on):
- "convert these AC"
- "generate tests from AC"
- "turn AC into Playwright tests"
- "create test automation"

## Routing Rules

**Assessment mode:**
Load `agents/assessment-mode.md` and execute its workflow.

**Conversion mode:**
Load `agents/conversion-mode.md` and execute its workflow.

## Core Anti-Patterns

- **NEVER spawn both mode workflows simultaneously** — executing both duplicates work and wastes tokens.

- **NEVER modify output directories** — use exact paths the user provides. Do not append subdirectories.
