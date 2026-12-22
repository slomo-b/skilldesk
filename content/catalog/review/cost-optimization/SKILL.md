---
name: Azure Cost Optimization
slug: cost-optimization
category: Review & Improve
domain: DevOps & Cloud
summary: 'Optimize existing Azure resources and analyze Reservations or Savings Plans. WHEN: "optimize Azure costs", "reduce cloud spending", "rightsize resources", "find idle resources", "orphaned disk", "deleted VM still charged", "public IP still charging", "reservation utilization", "Savings Plan coverage", "commitment recommendation", "why is pay-as-you-go still charged". DO NOT USE FOR: cost spikes, forecasts, pricing estimates, budgets, or governance.'
description: 'Optimize existing Azure resources and analyze Reservations or Savings Plans. WHEN: "optimize Azure costs", "reduce cloud spending", "rightsize resources", "find idle resources", "orphaned disk", "deleted VM still charged", "public IP still charging", "reservation utilization", "Savings Plan coverage", "commitment recommendation", "why is pay-as-you-go still charged". DO NOT USE FOR: cost spikes, forecasts, pricing estimates, budgets, or governance.'
whenToUse: Optimize existing Azure resources and analyze Reservations or Savings Plans.
whenNotToUse: ""
tags:
  - azure
  - resources
  - still
  - charged
  - cost
  - optimize
tools:
  - Azure
triggers:
  - Optimize existing Azure resources and analyze Reservations or Savings Plans.
  - Help with Cost Optimization
  - Cost Optimization for my project
  - Cost Optimization guidance for Review & Improve
  - Cost Optimization workflow
examples:
  - task: 'Help me with Cost Optimization: Optimize existing Azure resources and analyze Reservations or Savings Plans. WHEN: "optimize Azure costs", "reduce cloud spending", "rightsize resources", "find idle resources", "…'
    context: "Task type: Review & Improve · Domain: DevOps & Cloud"
  - task: I need a practical plan for Cost Optimization.
    context: Optimize existing Azure resources and analyze Reservations or Savings Plans.
  - task: Apply Cost Optimization to my current project and guide me step by step.
    context: "Domain: DevOps & Cloud"
riskLevel: medium
version: 1.0.2
author: Microsoft
license: MIT
sourceUrl: https://github.com/microsoft/skills/blob/a50fc3f32c922763fef923d8ce4623fd5badbf73/.github/plugins/azure-cost/skills/cost-optimization/SKILL.md
sourceRepo: microsoft/skills
sourcePath: .github/plugins/azure-cost/skills/cost-optimization/SKILL.md
sourceCommit: a50fc3f32c922763fef923d8ce4623fd5badbf73
source: github
extra:
  github:
    repo: microsoft/skills
    path: .github/plugins/azure-cost/skills/cost-optimization/SKILL.md
    commit: a50fc3f32c922763fef923d8ce4623fd5badbf73
    stars: 3355
    originalName: cost-optimization
    sourceKey: microsoft
  taskTypeSlug: review
  domainSlug: devops-cloud
  originalFrontmatter:
    license: MIT
    metadata:
      author: Microsoft
      version: 1.0.2
---

# Azure Cost Optimization

## Quick Reference

| Intent | Workflow | Primary tools |
|--------|----------|---------------|
| Reduce waste or rightsize | [Optimization](references/optimization.md) | Cost and Resource Graph tools |
| Review commitments | [Commitments](references/commitments.md) | `list_benefit_utilization`, `list_reservation_transactions`, `get_benefit_recommendations` |

## When to Use This Skill

Use for waste, rightsizing, and commitments.

## MCP Tools

Use cost and Resource Graph tools for optimization and benefit tools for
commitments. Validate queries. Fallback: [API mappings](references/tool-fallback.md).

## Workflow

1. Confirm scope, period, currency, and commitment intent.
2. Load only the matching workflow above.
3. Never transform MCP results in a shell or interpreter; request validated
   server-side projection, aggregation, or bounded follow-up queries.
4. Separate measured cost, reported savings, and qualitative opportunities.
5. Recommend changes only; do not delete, resize, purchase, or deploy resources.

## Error Handling

| Error | Action |
|-------|--------|
| Access denied | Name the scope and permission. |
| Multiple currencies | Group and report each currency separately. |
| Missing evidence | State the gap; do not invent values. |
| Server error | Retry once; then report the trace ID. |
