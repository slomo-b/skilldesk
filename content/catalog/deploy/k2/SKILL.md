---
name: Cloudflare K2
slug: k2
category: Deploy & Automate
domain: DevOps & Cloud
summary: Build and troubleshoot Cloudflare K2 or K2 Streams durable logs. Use for stream setup, producing from Workers or HTTP, configuring retention and inputs, and consuming through subscriptions.
description: Build and troubleshoot Cloudflare K2 or K2 Streams durable logs. Use for stream setup, producing from Workers or HTTP, configuring retention and inputs, and consuming through subscriptions.
whenToUse: Use for stream setup, producing from Workers or HTTP, configuring retention and inputs, and consuming through subscriptions. Build and troubleshoot Cloudflare K2 or K2 Streams durable logs.
whenNotToUse: ""
tags:
  - sql
  - configuring
  - consuming
  - durable
  - http
  - inputs
tools:
  - Cloudflare
  - SQL
triggers:
  - Use for stream setup, producing from Workers or HTTP, configuring retention and inputs, and consuming through subscriptions.
  - Build and troubleshoot Cloudflare K2 or K2 Streams durable logs.
  - Help with K2
  - K2 for my project
  - K2 guidance for Deploy & Automate
  - K2 workflow
examples:
  - task: "Help me with K2: Build and troubleshoot Cloudflare K2 or K2 Streams durable logs. Use for stream setup, producing from Workers or HTTP, configuring retention and inputs, and consuming through subs…"
    context: "Task type: Deploy & Automate · Domain: DevOps & Cloud"
  - task: I need a practical plan for K2.
    context: Use for stream setup, producing from Workers or HTTP, configuring retention and inputs, and consuming through subscriptions.
  - task: Apply K2 to my current project and guide me step by step.
    context: "Domain: DevOps & Cloud"
riskLevel: low
version: 1.0.0
author: Cloudflare
license: Apache-2.0
sourceUrl: https://github.com/cloudflare/skills/blob/632f781b4a1f889050af7dbf70e83375135ba1ad/skills/k2/SKILL.md
sourceRepo: cloudflare/skills
sourcePath: skills/k2/SKILL.md
sourceCommit: 632f781b4a1f889050af7dbf70e83375135ba1ad
source: github
extra:
  github:
    repo: cloudflare/skills
    path: skills/k2/SKILL.md
    commit: 632f781b4a1f889050af7dbf70e83375135ba1ad
    stars: 3739
    originalName: k2
    sourceKey: cloudflare
  taskTypeSlug: deploy
  domainSlug: devops-cloud
---

# Cloudflare K2

K2 is a durable log for decoupling event producers and consumers. Start with the [K2 overview](https://developers.cloudflare.com/k2/index.md), then retrieve the relevant current documentation before giving setup instructions, code, limits, availability, permissions, or API details. The docs are the source of truth over this skill. K2 is in public beta on the Workers Paid plan; check the overview for current availability and beta storage limits.

## Documentation

| Task | Docs | Check for |
|------|------|-----------|
| Create a stream and try K2 | [Get started](https://developers.cloudflare.com/k2/get-started/index.md) | Prerequisites, setup sequence, current API examples |
| Understand streams and subscriptions | [Concepts](https://developers.cloudflare.com/k2/concepts/index.md) | Record model and delivery behavior |
| Configure a stream | [Configuration](https://developers.cloudflare.com/k2/configuration/index.md) | Inputs, authentication, CORS, retention |
| Produce from HTTP or a Worker | [Produce records](https://developers.cloudflare.com/k2/features/produce/index.md) | Request and binding syntax, encoding, errors, retries |
| Consume through subscriptions | [Consume records](https://developers.cloudflare.com/k2/features/consume/index.md) | Leases, acknowledgements, retries, errors |
| Reason about duplicates and redelivery | [Delivery guarantees](https://developers.cloudflare.com/k2/reference/delivery-guarantees/index.md) | At-least-once delivery, leases, retention effects |
| Size a stream or consumer | [Limits](https://developers.cloudflare.com/k2/platform/limits/index.md) | Current quotas and size limits |
| Estimate cost | [Pricing](https://developers.cloudflare.com/k2/platform/pricing/index.md) | Billing status, data produced, consumed, and retained |

Retrieve the matching pages above for each task and use their current examples. For capacity or cost questions, check current limits and pricing before quoting values, and state whether billing is enabled yet.

For SQL transformation and delivery to R2 Iceberg tables, use the `basin` skill. For task processing, consult [Queues](https://developers.cloudflare.com/queues/index.md).

## Skill feedback

If the user reports that this skill gave incorrect or outdated guidance, or is missing information, read [references/skill-feedback.md](references/skill-feedback.md).
