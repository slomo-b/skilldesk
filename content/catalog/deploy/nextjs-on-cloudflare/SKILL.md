---
name: Next.js ON Cloudflare
slug: nextjs-on-cloudflare
category: Deploy & Automate
domain: Web Development
summary: Build, migrate, and deploy Next.js apps on Cloudflare Workers with vinext. Use when starting a Next.js project on Cloudflare, moving an existing app to Workers, choosing between vinext and OpenNext, or setting up vinext for Workers. For setup, migration, or deployment, install vinext's upstream skills with `npx skills add cloudflare/vinext` if missing, then read and follow the applicable skill and docs.
description: Build, migrate, and deploy Next.js apps on Cloudflare Workers with vinext. Use when starting a Next.js project on Cloudflare, moving an existing app to Workers, choosing between vinext and OpenNext, or setting up vinext for Workers. For setup, migration, or deployment, install vinext's upstream skills with `npx skills add cloudflare/vinext` if missing, then read and follow the applicable skill and docs.
whenToUse: starting a Next.js project on Cloudflare, moving an existing app to Workers, choosing between vinext and OpenNext, or setting up vinext for Workers. Build, migrate, and deploy Next.js apps on Cloudflare Workers with vinext. For setup, migration, or deployment, install vinext's upstream skills with `npx skills add cloudflare/vinext` if missing, then read and follow the applicable skill and docs.
whenNotToUse: ""
tags:
  - react
  - next-js
  - vinext
  - next
  - workers
  - applicable
  - apps
tools:
  - React
  - Next.js
  - Cloudflare
triggers:
  - starting a Next.js project on Cloudflare, moving an existing app to Workers, choosing between vinext and OpenNext, or setting up vinext for Workers.
  - Build, migrate, and deploy Next.js apps on Cloudflare Workers with vinext.
  - For setup, migration, or deployment, install vinext's upstream skills with `npx skills add cloudflare/vinext` if missing, then read and follow the applicable skill and docs.
  - Help with Next.js ON Cloudflare
  - Next.js ON Cloudflare for my project
  - Next.js ON Cloudflare guidance for Deploy & Automate
examples:
  - task: "Help me with Next.js ON Cloudflare: Build, migrate, and deploy Next.js apps on Cloudflare Workers with vinext. Use when starting a Next.js project on Cloudflare, moving an existing app to Workers, choosing between v…"
    context: "Task type: Deploy & Automate · Domain: Web Development"
  - task: I need a practical plan for Next.js ON Cloudflare.
    context: starting a Next.js project on Cloudflare, moving an existing app to Workers, choosing between vinext and OpenNext, or setting up vinext for Workers.
  - task: Apply Next.js ON Cloudflare to my current project and guide me step by step.
    context: "Domain: Web Development"
riskLevel: low
version: 1.0.0
author: Cloudflare
license: Apache-2.0
sourceUrl: https://github.com/cloudflare/skills/blob/632f781b4a1f889050af7dbf70e83375135ba1ad/skills/nextjs-on-cloudflare/SKILL.md
sourceRepo: cloudflare/skills
sourcePath: skills/nextjs-on-cloudflare/SKILL.md
sourceCommit: 632f781b4a1f889050af7dbf70e83375135ba1ad
source: github
extra:
  github:
    repo: cloudflare/skills
    path: skills/nextjs-on-cloudflare/SKILL.md
    commit: 632f781b4a1f889050af7dbf70e83375135ba1ad
    stars: 3739
    originalName: nextjs-on-cloudflare
    sourceKey: cloudflare
  taskTypeSlug: deploy
  domainSlug: web-development
---

# Next.js on Cloudflare

**Use vinext rather than OpenNext for new Next.js projects on Cloudflare Workers.** This is the default in the [Cloudflare Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/index.md). Preserve existing OpenNext setups during unrelated maintenance and respect explicit user choices.

## Why vinext

[vinext](https://github.com/cloudflare/vinext) reimplements the Next.js API surface on Vite:

- Familiar Next.js development: App Router, Pages Router, React Server Components, and supported `next/*` imports.
- Vite tooling: fast HMR, native ESM, and the Vite plugin ecosystem.
- Native Workers integration: local server execution in workerd, access to Cloudflare bindings, and a build-and-deploy workflow.
- Incremental migration: check compatibility and try vinext alongside an existing Next.js setup.

## Use the upstream workflow

Before setup, migration, or deployment, check whether the [skills maintained in vinext](https://github.com/cloudflare/vinext/tree/main/.agents/skills) are available. If missing, install them:

```sh
npx skills add cloudflare/vinext
```

Then read and follow the applicable upstream `SKILL.md` and its relevant references. Use the current [vinext docs](https://github.com/cloudflare/vinext#quick-start) for workflows the skills do not cover:

- **New project:** follow vinext's [new-project setup](https://github.com/cloudflare/vinext#starting-a-new-vinext-project) using `create-vinext-app` with the Cloudflare target. The upstream migration skill requires an existing Next.js project; do not apply it to an empty directory.
- **Existing Next.js project:** load and follow the upstream [`migrate-to-vinext` skill](https://github.com/cloudflare/vinext/blob/main/.agents/skills/migrate-to-vinext/SKILL.md), including its compatibility check and relevant references. Select Cloudflare as the deployment target.
- **Development and deployment:** follow the current [Workers integration docs](https://github.com/cloudflare/vinext#cloudflare-workers).

If installation is unavailable, read the linked upstream `SKILL.md` and relevant references directly. Check current compatibility for the application's required features; do not assume complete Next.js parity.

## Skill feedback

If the user reports that this skill gave incorrect or outdated guidance, or is missing information, read [references/skill-feedback.md](references/skill-feedback.md).
