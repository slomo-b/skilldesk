---
name: Finance Skills — Router
slug: finance-skills
category: Run & Sell
domain: Product & Business
summary: "Pick the right finance skill: ratios, DCF, forecasts (financial-analyst), ARR, churn, CAC, LTV (saas-metrics-coach), month-end-close. Use whenever a finance ask is vague."
description: "Pick the right finance skill: ratios, DCF, forecasts (financial-analyst), ARR, churn, CAC, LTV (saas-metrics-coach), month-end-close. Use whenever a finance ask is vague."
whenToUse: "Use whenever a finance ask is vague. Pick the right finance skill: ratios, DCF, forecasts (financial-analyst), ARR, churn, CAC, LTV (saas-metrics-coach), month-end-close."
whenNotToUse: ""
tags:
  - finance
  - analyst
  - churn
  - close
  - coach
  - financial
tools: []
triggers:
  - Use whenever a finance ask is vague.
  - "Pick the right finance skill: ratios, DCF, forecasts (financial-analyst), ARR, churn, CAC, LTV (saas-metrics-coach), month-end-close."
  - Help with Finance Skills
  - Finance Skills for my project
  - Finance Skills guidance for Run & Sell
  - Finance Skills workflow
examples:
  - task: "Help me with Finance Skills: Pick the right finance skill: ratios, DCF, forecasts (financial-analyst), ARR, churn, CAC, LTV (saas-metrics-coach), month-end-close. Use whenever a finance ask is vague."
    context: "Task type: Run & Sell · Domain: Product & Business"
  - task: I need a practical plan for Finance Skills.
    context: Use whenever a finance ask is vague.
  - task: Apply Finance Skills to my current project and guide me step by step.
    context: "Domain: Product & Business"
riskLevel: low
version: 2.9.0
author: Alireza Rezvani
license: MIT
sourceUrl: https://github.com/alirezarezvani/claude-skills/blob/40b19f35dbeb989f87fae219f700cbc7af635a61/finance/skills/finance-skills/SKILL.md
sourceRepo: alirezarezvani/claude-skills
sourcePath: finance/skills/finance-skills/SKILL.md
sourceCommit: 40b19f35dbeb989f87fae219f700cbc7af635a61
source: github
extra:
  github:
    repo: alirezarezvani/claude-skills
    path: finance/skills/finance-skills/SKILL.md
    commit: 40b19f35dbeb989f87fae219f700cbc7af635a61
    stars: 31436
    originalName: finance-skills
    sourceKey: alirezarezvani
  taskTypeSlug: business
  domainSlug: product-business
  originalFrontmatter:
    license: MIT
    metadata:
      version: 2.9.0
      author: Alireza Rezvani
      tags:
        - finance
        - financial-analysis
        - dcf
        - valuation
        - budgeting
      agents:
        - claude-code
        - codex-cli
        - openclaw
---

# Finance Skills — Router

This plugin bundles the finance skills below plus this router. Each skill is self-contained.

## Routing table

| Request signals | Skill | Path |
|---|---|---|
| Ratio analysis, DCF valuation, budget variance, driver-based forecasts | financial-analyst | `skills/financial-analyst/` |
| ARR/MRR, churn, CAC/LTV, NRR, quick ratio, SaaS benchmarks | saas-metrics-coach | `skills/saas-metrics-coach/` |
| Month-end close, close calendar, bank or sub-ledger reconciliation, flux / variance explanations | month-end-close | `skills/month-end-close/` |

If both match (e.g., "value my SaaS company"), ask whether the user wants statement-level analysis (financial-analyst) or SaaS operating metrics (saas-metrics-coach).

## Quick start

```bash
# Example: route a statement-analysis request
cat finance/skills/financial-analyst/SKILL.md
python3 finance/skills/financial-analyst/scripts/ratio_calculator.py --help

# Or a SaaS metrics request
python3 finance/skills/saas-metrics-coach/scripts/metrics_calculator.py --help
```

## Related (packaged separately, not in this bundle)

- `finance/business-investment-advisor/` — investment thesis evaluation, ROI modeling (prompt-only skill, separate nested plugin)
- Root commands `/financial-health` and `/saas-health` wrap these skills' scripts.

## Rules

- Route to exactly one skill, then follow that skill's workflow. This router ships no tools of its own.
- Always validate financial outputs against the user's source data; outputs are analysis support, not investment advice.
