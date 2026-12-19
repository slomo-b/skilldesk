---
name: Migrate TO Shoehorn
slug: migrate-to-shoehorn
category: Build & Implement
domain: Software Engineering
summary: Migrate test files from `as` type assertions to @total-typescript/shoehorn. Use when user mentions shoehorn, wants to replace `as` in tests, or needs partial test data.
description: Migrate test files from `as` type assertions to @total-typescript/shoehorn. Use when user mentions shoehorn, wants to replace `as` in tests, or needs partial test data.
whenToUse: user mentions shoehorn, wants to replace `as` in tests, or needs partial test data. Migrate test files from `as` type assertions to @total-typescript/shoehorn.
whenNotToUse: ""
tags:
  - typescript
  - shoehorn
  - migrate
  - test
  - assertions
  - data
  - mentions
tools:
  - TypeScript
triggers:
  - user mentions shoehorn, wants to replace `as` in tests, or needs partial test data.
  - Migrate test files from `as` type assertions to @total-typescript/shoehorn.
  - Help with Migrate TO Shoehorn
  - Migrate TO Shoehorn for my project
  - Migrate TO Shoehorn guidance for Test & QA
  - Migrate TO Shoehorn workflow
examples:
  - task: "Help me with Migrate TO Shoehorn: Migrate test files from `as` type assertions to @total-typescript/shoehorn. Use when user mentions shoehorn, wants to replace `as` in tests, or needs partial test data."
    context: "Task type: Test & QA · Domain: Software Engineering"
  - task: I need a practical plan for Migrate TO Shoehorn.
    context: user mentions shoehorn, wants to replace `as` in tests, or needs partial test data.
  - task: Apply Migrate TO Shoehorn to my current project and guide me step by step.
    context: "Domain: Software Engineering"
riskLevel: low
version: 1.0.0
author: Matt Pocock
license: MIT
sourceUrl: https://github.com/mattpocock/skills/blob/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/misc/migrate-to-shoehorn/SKILL.md
sourceRepo: mattpocock/skills
sourcePath: skills/misc/migrate-to-shoehorn/SKILL.md
sourceCommit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
source: github
extra:
  github:
    repo: mattpocock/skills
    path: skills/misc/migrate-to-shoehorn/SKILL.md
    commit: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
    stars: 352844
    originalName: migrate-to-shoehorn
    sourceKey: mattpocock
  taskTypeSlug: build
  domainSlug: software-engineering
---


# Migrate to Shoehorn

## Why shoehorn?

`shoehorn` lets you pass partial data in tests while keeping TypeScript happy. It replaces `as` assertions with type-safe alternatives.

**Test code only.** Never use shoehorn in production code.

Problems with `as` in tests:

- Trained not to use it
- Must manually specify target type
- Double-as (`as unknown as Type`) for intentionally wrong data

## Install

```bash
npm i @total-typescript/shoehorn
```

## Migration patterns

### Large objects with few needed properties

Before:

```ts
type Request = {
  body: { id: string };
  headers: Record<string, string>;
  cookies: Record<string, string>;
  // ...20 more properties
};

it("gets user by id", () => {
  // Only care about body.id but must fake entire Request
  getUser({
    body: { id: "123" },
    headers: {},
    cookies: {},
    // ...fake all 20 properties
  });
});
```

After:

```ts
import { fromPartial } from "@total-typescript/shoehorn";

it("gets user by id", () => {
  getUser(
    fromPartial({
      body: { id: "123" },
    }),
  );
});
```

### `as Type` → `fromPartial()`

Before:

```ts
getUser({ body: { id: "123" } } as Request);
```

After:

```ts
import { fromPartial } from "@total-typescript/shoehorn";

getUser(fromPartial({ body: { id: "123" } }));
```

### `as unknown as Type` → `fromAny()`

Before:

```ts
getUser({ body: { id: 123 } } as unknown as Request); // wrong type on purpose
```

After:

```ts
import { fromAny } from "@total-typescript/shoehorn";

getUser(fromAny({ body: { id: 123 } }));
```

## When to use each

| Function        | Use case                                           |
| --------------- | -------------------------------------------------- |
| `fromPartial()` | Pass partial data that still type-checks           |
| `fromAny()`     | Pass intentionally wrong data (keeps autocomplete) |
| `fromExact()`   | Force full object (swap with fromPartial later)    |

## Workflow

1. **Gather requirements** - ask user:
   - What test files have `as` assertions causing problems?
   - Are they dealing with large objects where only some properties matter?
   - Do they need to pass intentionally wrong data for error testing?

2. **Install and migrate**:
   - [ ] Install: `npm i @total-typescript/shoehorn`
   - [ ] Find test files with `as` assertions: `grep -r " as [A-Z]" --include="*.test.ts" --include="*.spec.ts"`
   - [ ] Replace `as Type` with `fromPartial()`
   - [ ] Replace `as unknown as Type` with `fromAny()`
   - [ ] Add imports from `@total-typescript/shoehorn`
   - [ ] Run type check to verify
