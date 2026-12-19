---
name: Internal Comms
slug: internal-comms
category: Write & Communicate
domain: Content & Communication
summary: A set of resources to help me write all kinds of internal communications, using the formats that my company likes to use. Claude should use this skill whenever asked to write some sort of internal communications (status reports, leadership updates, 3P updates, company newsletters, FAQs, incident reports, project updates, etc.).
description: A set of resources to help me write all kinds of internal communications, using the formats that my company likes to use. Claude should use this skill whenever asked to write some sort of internal communications (status reports, leadership updates, 3P updates, company newsletters, FAQs, incident reports, project updates, etc.).
whenToUse: Claude should use this skill whenever asked to write some sort of internal communications (status reports, leadership updates, 3P updates, company newsletters, FAQs, incident reports, project updates, etc.). A set of resources to help me write all kinds of internal communications, using the formats that my company likes to use.
whenNotToUse: ""
tags:
  - internal
  - updates
  - communications
  - company
  - reports
  - asked
tools: []
triggers:
  - Claude should use this skill whenever asked to write some sort of internal communications (status reports, leadership updates, 3P updates, company newsletters, FAQs, incident reports, project updates, etc.).
  - A set of resources to help me write all kinds of internal communications, using the formats that my company likes to use.
  - Help with Internal Comms
  - Internal Comms for my project
  - Internal Comms guidance for Write & Communicate
  - Internal Comms workflow
examples:
  - task: "Help me with Internal Comms: A set of resources to help me write all kinds of internal communications, using the formats that my company likes to use. Claude should use this skill whenever asked to write some…"
    context: "Task type: Write & Communicate · Domain: Content & Communication"
  - task: I need a practical plan for Internal Comms.
    context: Claude should use this skill whenever asked to write some sort of internal communications (status reports, leadership updates, 3P updates, company newsletters, FAQs, incident reports, project updates, etc.).
  - task: Apply Internal Comms to my current project and guide me step by step.
    context: "Domain: Content & Communication"
riskLevel: low
version: 1.0.0
author: Anthropic
license: Apache-2.0
sourceUrl: https://github.com/anthropics/skills/blob/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/internal-comms/SKILL.md
sourceRepo: anthropics/skills
sourcePath: skills/internal-comms/SKILL.md
sourceCommit: c82f95bc9d46711013adb11f692bcd915f559ce0
source: github
extra:
  github:
    repo: anthropics/skills
    path: skills/internal-comms/SKILL.md
    commit: c82f95bc9d46711013adb11f692bcd915f559ce0
    stars: 209793
    originalName: internal-comms
    sourceKey: anthropics
  taskTypeSlug: write
  domainSlug: content-communication
  originalFrontmatter:
    license: Complete terms in LICENSE.txt
---

## When to use this skill
To write internal communications, use this skill for:
- 3P updates (Progress, Plans, Problems)
- Company newsletters
- FAQ responses
- Status reports
- Leadership updates
- Project updates
- Incident reports

## How to use this skill

To write any internal communication:

1. **Identify the communication type** from the request
2. **Load the appropriate guideline file** from the `examples/` directory:
    - `examples/3p-updates.md` - For Progress/Plans/Problems team updates
    - `examples/company-newsletter.md` - For company-wide newsletters
    - `examples/faq-answers.md` - For answering frequently asked questions
    - `examples/general-comms.md` - For anything else that doesn't explicitly match one of the above
3. **Follow the specific instructions** in that file for formatting, tone, and content gathering

If the communication type doesn't match any existing guideline, ask for clarification or more context about the desired format.

## Keywords
3P updates, company newsletter, company comms, weekly update, faqs, common questions, updates, internal comms
