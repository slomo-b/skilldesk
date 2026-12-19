---
name: Supabase Postgres Best Practices
slug: supabase-postgres-best-practices
category: Data & Databases
domain: Backend & Data
summary: "Postgres best practices maintained by Supabase, for Postgres running anywhere. Load this skill BEFORE writing or changing anything that lives in a Postgres database: creating or altering tables and columns (including choosing column types), schema design, migrations and declarative schema files, RLS policies and the tests that verify them, indexes, triggers, database functions, queues and scheduled jobs (pg_cron, pgmq), vector/semantic search (pgvector), and restoring dumps (pg_restore) or impo…"
description: "Postgres best practices maintained by Supabase, for Postgres running anywhere. Load this skill BEFORE writing or changing anything that lives in a Postgres database: creating or altering tables and columns (including choosing column types), schema design, migrations and declarative schema files, RLS policies and the tests that verify them, indexes, triggers, database functions, queues and scheduled jobs (pg_cron, pgmq), vector/semantic search (pgvector), and restoring dumps (pg_restore) or importing data. Also load it when diagnosing slow queries, high CPU, timeouts, EXPLAIN plans, connection exhaustion, locking, bloat, or rows visible to the wrong user or tenant. This is not just a performance guide — schema, migration, security, and SQL authoring tasks need these rules too, even for a one-column change or a single query."
whenToUse: Postgres best practices maintained by Supabase, for Postgres running anywhere. Also load it when diagnosing slow queries, high CPU, timeouts, EXPLAIN plans, connection exhaustion, locking, bloat, or rows visible to the wrong user or tenant. This is not just a performance guide
whenNotToUse: ""
tags:
  - postgresql
  - sql
  - postgres
  - schema
  - column
  - database
  - load
tools:
  - PostgreSQL
  - Supabase
  - SQL
triggers:
  - Postgres best practices maintained by Supabase, for Postgres running anywhere.
  - Also load it when diagnosing slow queries, high CPU, timeouts, EXPLAIN plans, connection exhaustion, locking, bloat, or rows visible to the wrong user or tenant.
  - This is not just a performance guide
  - Help with Supabase Postgres Best Practices
  - Supabase Postgres Best Practices for my project
  - Supabase Postgres Best Practices guidance for Data & Databases
examples:
  - task: "Help me with Supabase Postgres Best Practices: Postgres best practices maintained by Supabase, for Postgres running anywhere. Load this skill BEFORE writing or changing anything that lives in a Postgres database: creating or a…"
    context: "Task type: Data & Databases · Domain: Backend & Data"
  - task: I need a practical plan for Supabase Postgres Best Practices.
    context: Postgres best practices maintained by Supabase, for Postgres running anywhere.
  - task: Apply Supabase Postgres Best Practices to my current project and guide me step by step.
    context: "Domain: Backend & Data"
riskLevel: low
version: 1.1.1
author: Supabase
license: MIT
sourceUrl: https://github.com/supabase/agent-skills/blob/c9be0e931b7930f7d02126d04774d904c381e7d7/skills/supabase-postgres-best-practices/SKILL.md
sourceRepo: supabase/agent-skills
sourcePath: skills/supabase-postgres-best-practices/SKILL.md
sourceCommit: c9be0e931b7930f7d02126d04774d904c381e7d7
source: github
extra:
  github:
    repo: supabase/agent-skills
    path: skills/supabase-postgres-best-practices/SKILL.md
    commit: c9be0e931b7930f7d02126d04774d904c381e7d7
    stars: 3256
    originalName: supabase-postgres-best-practices
    sourceKey: supabase
  taskTypeSlug: data
  domainSlug: backend-data
  originalFrontmatter:
    license: MIT
    metadata:
      author: supabase
      version: 1.1.1
      organization: Supabase
      date: January 2026
      abstract: Comprehensive Postgres performance optimization guide for developers using Supabase and Postgres. Contains performance rules across 8 categories, prioritized by impact from critical (query performance, connection management) to incremental (advanced features). Each rule includes detailed explanations, incorrect vs. correct SQL examples, query plan analysis, and specific performance metrics to guide automated optimization and code generation.
---

# Supabase Postgres Best Practices

Comprehensive performance optimization guide for Postgres, maintained by Supabase. Contains rules across 8 categories, prioritized by impact to guide automated query optimization and schema design.

## When to Apply

Reference these guidelines when:
- Writing SQL queries or designing schemas
- Implementing indexes or query optimization
- Reviewing database performance issues
- Configuring connection pooling or scaling
- Optimizing for Postgres-specific features
- Working with Row-Level Security (RLS)

## Rule Categories by Priority

| Priority | Category | Impact | Prefix |
|----------|----------|--------|--------|
| 1 | Query Performance | CRITICAL | `query-` |
| 2 | Connection Management | CRITICAL | `conn-` |
| 3 | Security & RLS | CRITICAL | `security-` |
| 4 | Schema Design | HIGH | `schema-` |
| 5 | Concurrency & Locking | MEDIUM-HIGH | `lock-` |
| 6 | Data Access Patterns | MEDIUM | `data-` |
| 7 | Monitoring & Diagnostics | LOW-MEDIUM | `monitor-` |
| 8 | Advanced Features | LOW | `advanced-` |

## How to Use

Read individual rule files for detailed explanations and SQL examples:

```
references/query-missing-indexes.md
references/query-partial-indexes.md
references/_sections.md
```

Each rule file contains:
- Brief explanation of why it matters
- Incorrect SQL example with explanation
- Correct SQL example with explanation
- Optional EXPLAIN output or metrics
- Additional context and references
- Supabase-specific notes (when applicable)

## References

- https://www.postgresql.org/docs/current/
- https://supabase.com/docs
- https://wiki.postgresql.org/wiki/Performance_Optimization
- https://supabase.com/docs/guides/database/overview
- https://supabase.com/docs/guides/auth/row-level-security
