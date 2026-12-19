---
name: Cost Governance
slug: cost-governance
category: Deploy & Automate
domain: DevOps & Cloud
summary: 'Govern Azure costs with budgets, alerts, tags, and policy restrictions. WHEN: "Azure budget health", "configured budget overrun", "list Azure budgets", "create Azure budget", "budget alerts", "budget coverage", "missing CostCenter tags", "allowed VM SKUs", "allowed Azure regions", "would this SKU be denied", "cost guardrails". DO NOT USE FOR: planning-target forecasts, bill investigations, pricing, rightsizing, or commitments.'
description: 'Govern Azure costs with budgets, alerts, tags, and policy restrictions. WHEN: "Azure budget health", "configured budget overrun", "list Azure budgets", "create Azure budget", "budget alerts", "budget coverage", "missing CostCenter tags", "allowed VM SKUs", "allowed Azure regions", "would this SKU be denied", "cost guardrails". DO NOT USE FOR: planning-target forecasts, bill investigations, pricing, rightsizing, or commitments.'
whenToUse: 'Govern Azure costs with budgets, alerts, tags, and policy restrictions. WHEN: "Azure budget health", "configured budget overrun", "list Azure budgets", "create Azure budget", "budget alerts", "budget coverage", "missing CostCenter tags", "allowed VM SKUs", "allowed Azure regions",…'
whenNotToUse: ""
tags:
  - azure
  - budget
  - alerts
  - allowed
  - budgets
  - cost
tools:
  - Azure
triggers:
  - Govern Azure costs with budgets, alerts, tags, and policy restrictions.
  - 'WHEN: "Azure budget health", "configured budget overrun", "list Azure budgets", "create Azure budget", "budget alerts", "budget coverage", "missing CostCenter tags", "allowed VM SKUs", "allowed Azure regions",…'
  - Help with Cost Governance
  - Cost Governance for my project
  - Cost Governance guidance for Deploy & Automate
  - Cost Governance workflow
examples:
  - task: 'Help me with Cost Governance: Govern Azure costs with budgets, alerts, tags, and policy restrictions. WHEN: "Azure budget health", "configured budget overrun", "list Azure budgets", "create Azure budget", "bud…'
    context: "Task type: Deploy & Automate · Domain: DevOps & Cloud"
  - task: I need a practical plan for Cost Governance.
    context: Govern Azure costs with budgets, alerts, tags, and policy restrictions.
  - task: Apply Cost Governance to my current project and guide me step by step.
    context: "Domain: DevOps & Cloud"
riskLevel: low
version: 1.0.1
author: Microsoft
license: MIT
sourceUrl: https://github.com/microsoft/skills/blob/a50fc3f32c922763fef923d8ce4623fd5badbf73/.github/plugins/azure-cost/skills/cost-governance/SKILL.md
sourceRepo: microsoft/skills
sourcePath: .github/plugins/azure-cost/skills/cost-governance/SKILL.md
sourceCommit: a50fc3f32c922763fef923d8ce4623fd5badbf73
source: github
extra:
  github:
    repo: microsoft/skills
    path: .github/plugins/azure-cost/skills/cost-governance/SKILL.md
    commit: a50fc3f32c922763fef923d8ce4623fd5badbf73
    stars: 3355
    originalName: cost-governance
    sourceKey: microsoft
  taskTypeSlug: deploy
  domainSlug: devops-cloud
  originalFrontmatter:
    license: MIT
    metadata:
      author: Microsoft
      version: 1.0.1
---

# Cost Governance

## Quick Reference

| Intent | Workflow | Primary tools |
|--------|----------|---------------|
| Check budget status | [Budget health](references/budget-health.md) | `list_budgets`, `forecast_costs`, `query_costs`, `list_alerts` |
| Configure a budget | [Budget setup](references/budget-setup.md) | Cost tools, `create_budget` |
| Review guardrails | [Guardrails](references/guardrails.md) | Resource Graph, `list_budgets` |

## When to Use This Skill

Use for budgets, alerts, tags, and policy.

## MCP Tools

Use cost tools for budgets; Resource Graph for guardrails. Writes need
confirmed scope, amount, thresholds, and recipients. Fallback:
[API mappings](references/tool-fallback.md).

## Workflow

1. Confirm scope and load the matching workflow.
2. Never transform MCP results in a shell or interpreter; request tool-side
   filtering or bounded follow-up queries.
3. Distinguish access failures from empty results.
4. Report gaps without implying budgets cap spend.

## Error Handling

| Error | Action |
|-------|--------|
| Access denied | Name missing permission. |
| No budget or forecast | Report unavailable data, not zero. |
| Multiple currencies | Never sum or compare across currencies. |
| Write conflict | Preserve the budget. |
| Server error | Retry once; then stop with the trace ID. |
