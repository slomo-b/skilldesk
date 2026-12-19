---
name: Workers Profiling
slug: workers-profiling
category: Deploy & Automate
domain: DevOps & Cloud
summary: Profile or debug CPU usage and memory allocation in deployed Cloudflare Workers and Durable Objects. Then use this information to optimize your code.
description: Profile or debug CPU usage and memory allocation in deployed Cloudflare Workers and Durable Objects. Then use this information to optimize your code.
whenToUse: Profile or debug CPU usage and memory allocation in deployed Cloudflare Workers and Durable Objects. Then use this information to optimize your code.
whenNotToUse: ""
tags:
  - javascript
  - workers
  - allocation
  - debug
  - deployed
  - durable
tools:
  - JavaScript
  - Cloudflare
triggers:
  - Profile or debug CPU usage and memory allocation in deployed Cloudflare Workers and Durable Objects.
  - Then use this information to optimize your code.
  - Help with Workers Profiling
  - Workers Profiling for my project
  - Workers Profiling guidance for Deploy & Automate
  - Workers Profiling workflow
examples:
  - task: "Help me with Workers Profiling: Profile or debug CPU usage and memory allocation in deployed Cloudflare Workers and Durable Objects. Then use this information to optimize your code."
    context: "Task type: Deploy & Automate · Domain: DevOps & Cloud"
  - task: I need a practical plan for Workers Profiling.
    context: Profile or debug CPU usage and memory allocation in deployed Cloudflare Workers and Durable Objects.
  - task: Apply Workers Profiling to my current project and guide me step by step.
    context: "Domain: DevOps & Cloud"
riskLevel: low
version: 1.0.0
author: Cloudflare
license: Apache-2.0
sourceUrl: https://github.com/cloudflare/skills/blob/632f781b4a1f889050af7dbf70e83375135ba1ad/skills/workers-profiling/SKILL.md
sourceRepo: cloudflare/skills
sourcePath: skills/workers-profiling/SKILL.md
sourceCommit: 632f781b4a1f889050af7dbf70e83375135ba1ad
source: github
extra:
  github:
    repo: cloudflare/skills
    path: skills/workers-profiling/SKILL.md
    commit: 632f781b4a1f889050af7dbf70e83375135ba1ad
    stars: 3739
    originalName: workers-profiling
    sourceKey: cloudflare
  taskTypeSlug: deploy
  domainSlug: devops-cloud
---

# Workers profiling

Find expensive functions or memory allocations in deployed code and come up with ways to fix them.

## Retrieve the docs

Start with the [production profiling guide](https://developers.cloudflare.com/workers/observability/profiling-in-production/index.md) to understand how
Workers and Durable Objects profiling works.

## Profiling steps

1. Identify the symptom and affected workload: CPU usage, latency, allocation pressure, or memory growth.
2. Confirm the account, Worker, environment, and deployed version with the user.
3. For a Durable Object, also confirm its owning Worker, namespace, and instance.
4. Choose CPU or heap profiling from the current guide's supported types and meanings.

Where possible, use the [`cf` CLI](https://developers.cloudflare.com/cf/index.md) (1.0) to capture profiles, and inspect the installed version's command help and schema where available.

If `cf` isn't available, consider prompting the user whether they would like to install it.


The profiling API will return a pprof file which you can analyze directly, or using appropriate tools like Go's `pprof` utility.

## Inspect the evidence

- Read the pprof file and analyse it for hotspots
- Map hotspots to functions and source locations when evidence supports it; report missing symbols or source mappings.
- If filenames and function names are pointing at the generated JavaScript, consider suggesting to the user to enable source maps and re-do the profiling.

## Optimise

Propose the smallest code change supported by the capture which resolves the issues identified.

## Report findings

Return a concise report with:

- Evidence for each finding: file, function, source location, and metric with units, where available.
- The smallest actionable change and how to check its effect.

## Skill feedback

If the user reports that this skill gave incorrect or outdated guidance, or is missing information, read [references/skill-feedback.md](references/skill-feedback.md).
