---
name: Foundry IQ
slug: foundry-iq
category: Build AI & Agents
domain: AI & Agents
summary: "Use for Azure AI Search, Foundry IQ, document-grounded agents and graphs built over documents. WHEN: search, indexes, queries, access/connectivity failures, ingestion/freshness failures, retrieval quality, grounding, guidance or REST payloads; entity knowledge graphs (entities, relationships, multi-hop questions), topic graphs (corpus-wide themes), graph-backed grounding passages, ontologies (OWL drafts, versions, validation, export), or a Foundry IQ graph demo. Invoke before answering or makin…"
description: "Use for Azure AI Search, Foundry IQ, document-grounded agents and graphs built over documents. WHEN: search, indexes, queries, access/connectivity failures, ingestion/freshness failures, retrieval quality, grounding, guidance or REST payloads; entity knowledge graphs (entities, relationships, multi-hop questions), topic graphs (corpus-wide themes), graph-backed grounding passages, ontologies (OWL drafts, versions, validation, export), or a Foundry IQ graph demo. Invoke before answering or making calls, even without Azure access. Covers vector/semantic/BM25 search. Not for other Azure products, Microsoft Graph API, or continuous evaluation."
whenToUse: "Use for Azure AI Search, Foundry IQ, document-grounded agents and graphs built over documents. WHEN: search, indexes, queries, access/connectivity failures, ingestion/freshness failures, retrieval quality, grounding, guidance or REST payloads entity knowledge graphs (entities, relationships, multi-hop questions), topic graphs (corpus-wide themes), graph-backed grounding passages, ontologies (OWL drafts, versions, validation, export), or a Foundry I…"
whenNotToUse: ""
tags:
  - azure
  - foundry
  - graph
  - graphs
  - search
  - access
tools:
  - Azure
triggers:
  - Use for Azure AI Search, Foundry IQ, document-grounded agents and graphs built over documents.
  - "WHEN: search, indexes, queries, access/connectivity failures, ingestion/freshness failures, retrieval quality, grounding, guidance or REST payloads"
  - entity knowledge graphs (entities, relationships, multi-hop questions), topic graphs (corpus-wide themes), graph-backed grounding passages, ontologies (OWL drafts, versions, validation, export), or a Foundry I…
  - Help with Foundry IQ
  - Foundry IQ for my project
  - Foundry IQ guidance for Build AI & Agents
examples:
  - task: "Help me with Foundry IQ: Use for Azure AI Search, Foundry IQ, document-grounded agents and graphs built over documents. WHEN: search, indexes, queries, access/connectivity failures, ingestion/freshness fa…"
    context: "Task type: Build AI & Agents · Domain: AI & Agents"
  - task: I need a practical plan for Foundry IQ.
    context: Use for Azure AI Search, Foundry IQ, document-grounded agents and graphs built over documents.
  - task: Apply Foundry IQ to my current project and guide me step by step.
    context: "Domain: AI & Agents"
riskLevel: low
version: 0.3.1
author: Microsoft
license: MIT
sourceUrl: https://github.com/microsoft/skills/blob/a50fc3f32c922763fef923d8ce4623fd5badbf73/.github/plugins/foundry-iq-skills/skills/foundry-iq/SKILL.md
sourceRepo: microsoft/skills
sourcePath: .github/plugins/foundry-iq-skills/skills/foundry-iq/SKILL.md
sourceCommit: a50fc3f32c922763fef923d8ce4623fd5badbf73
source: github
extra:
  github:
    repo: microsoft/skills
    path: .github/plugins/foundry-iq-skills/skills/foundry-iq/SKILL.md
    commit: a50fc3f32c922763fef923d8ce4623fd5badbf73
    stars: 3355
    originalName: foundry-iq
    sourceKey: microsoft
  taskTypeSlug: ai
  domainSlug: ai-agents
  originalFrontmatter:
    license: MIT
    metadata:
      author: Microsoft
      version: 0.3.1
---

## Intent routing

Failures first; one route. Ask if unclear.
Diagnose before setup or quality; relevance needs proven freshness.

| Intent | Load |
|---|---|
| Graphs or ontologies | `workflows/graph/graph.md` |
| Other Search requests | [Azure AI Search documentation](https://learn.microsoft.com/en-us/azure/search/), using [context](references/context-resolution.md) and the shared rules below |

Use official documentation and shared guidance for Search requests.
Cleanup follows [shared safety](references/safety-and-idempotency.md#scenario-cleanup).

## Shared rules

Read [HTTP](references/http-contract.md), [versions](references/api-version-policy.md), [safety](references/safety-and-idempotency.md); return [handoff](references/output-contract.md). Resolve/reuse `managementApiVersion`/`dataApiVersion` before requests.
For errors, provisioning/429, or private access/DNS/connectivity, use [errors](references/error-taxonomy.md), [limits](references/limits-and-capacity.md) and [networking](references/networking.md).

For protected content, source access, or permission changes, load the matching
[source security section](references/source-security.md).
Keep caller, Search outbound identity, and end-user authorization distinct.
Entra/least privilege/reuse; approve billable/permission/network/production/destructive/credential/data-movement. No data/secrets.
