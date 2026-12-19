---
name: Experiment Designer
slug: experiment-designer
category: Research & Analyze
domain: Product & Business
summary: "Plan A/B tests and product experiments: hypotheses, sample size, priority, reading results. Use whenever the user asks if a test won, how long to run it or what to test."
description: "Plan A/B tests and product experiments: hypotheses, sample size, priority, reading results. Use whenever the user asks if a test won, how long to run it or what to test."
whenToUse: "Use whenever the user asks if a test won, how long to run it or what to test. Plan A/B tests and product experiments: hypotheses, sample size, priority, reading results."
whenNotToUse: ""
tags:
  - test
  - asks
  - designer
  - experiment
  - experiments
  - hypotheses
tools: []
triggers:
  - Use whenever the user asks if a test won, how long to run it or what to test.
  - "Plan A/B tests and product experiments: hypotheses, sample size, priority, reading results."
  - Help with Experiment Designer
  - Experiment Designer for my project
  - Experiment Designer guidance for Research & Analyze
  - Experiment Designer workflow
examples:
  - task: "Help me with Experiment Designer: Plan A/B tests and product experiments: hypotheses, sample size, priority, reading results. Use whenever the user asks if a test won, how long to run it or what to test."
    context: "Task type: Research & Analyze · Domain: Product & Business"
  - task: I need a practical plan for Experiment Designer.
    context: Use whenever the user asks if a test won, how long to run it or what to test.
  - task: Apply Experiment Designer to my current project and guide me step by step.
    context: "Domain: Product & Business"
riskLevel: low
version: 1.0.0
author: Alireza Rezvani
license: MIT
sourceUrl: https://github.com/alirezarezvani/claude-skills/blob/40b19f35dbeb989f87fae219f700cbc7af635a61/product-team/skills/experiment-designer/SKILL.md
sourceRepo: alirezarezvani/claude-skills
sourcePath: product-team/skills/experiment-designer/SKILL.md
sourceCommit: 40b19f35dbeb989f87fae219f700cbc7af635a61
source: github
extra:
  github:
    repo: alirezarezvani/claude-skills
    path: product-team/skills/experiment-designer/SKILL.md
    commit: 40b19f35dbeb989f87fae219f700cbc7af635a61
    stars: 31436
    originalName: experiment-designer
    sourceKey: alirezarezvani
  taskTypeSlug: research
  domainSlug: product-business
---

# Experiment Designer

Design, prioritize, and evaluate product experiments with clear hypotheses and defensible decisions.

## When To Use

Use this skill for:
- A/B and multivariate experiment planning
- Hypothesis writing and success criteria definition
- Sample size and minimum detectable effect planning
- Experiment prioritization with ICE scoring
- Reading statistical output for product decisions

## Core Workflow

1. Write hypothesis in If/Then/Because format
- If we change `[intervention]`
- Then `[metric]` will change by `[expected direction/magnitude]`
- Because `[behavioral mechanism]`

2. Define metrics before running test
- Primary metric: single decision metric
- Guardrail metrics: quality/risk protection
- Secondary metrics: diagnostics only

3. Estimate sample size
- Baseline conversion or baseline mean
- Minimum detectable effect (MDE)
- Significance level (alpha) and power

Use:
```bash
python3 scripts/sample_size_calculator.py --baseline-rate 0.12 --mde 0.02 --mde-type absolute
```

4. Prioritize experiments with ICE
- Impact: potential upside
- Confidence: evidence quality
- Ease: cost/speed/complexity

ICE Score = (Impact * Confidence * Ease) / 10

5. Launch with stopping rules
- Decide fixed sample size or fixed duration in advance
- Avoid repeated peeking without proper method
- Monitor guardrails continuously

6. Interpret results
- Statistical significance is not business significance
- Compare point estimate + confidence interval to decision threshold
- Investigate novelty effects and segment heterogeneity

## Hypothesis Quality Checklist

- [ ] Contains explicit intervention and audience
- [ ] Specifies measurable metric change
- [ ] States plausible causal reason
- [ ] Includes expected minimum effect
- [ ] Defines failure condition

## Common Experiment Pitfalls

- Underpowered tests leading to false negatives
- Running too many simultaneous changes without isolation
- Changing targeting or implementation mid-test
- Stopping early on random spikes
- Ignoring sample ratio mismatch and instrumentation drift
- Declaring success from p-value without effect-size context

## Statistical Interpretation Guardrails

- p-value < alpha indicates evidence against null, not guaranteed truth.
- Confidence interval crossing zero/no-effect means uncertain directional claim.
- Wide intervals imply low precision even when significant.
- Use practical significance thresholds tied to business impact.

See:
- `references/experiment-playbook.md`
- `references/statistics-reference.md`

## Tooling

### `scripts/sample_size_calculator.py`

Computes required sample size (per variant and total) from:
- baseline rate
- MDE (absolute or relative)
- significance level (alpha)
- statistical power

Example:
```bash
python3 scripts/sample_size_calculator.py \
  --baseline-rate 0.10 \
  --mde 0.015 \
  --mde-type absolute \
  --alpha 0.05 \
  --power 0.8
```
