---
name: Azure Search Nav
slug: microsoft-azure-search-nav
category: DevOps & Cloud
summary: "Builds an Azure portal deep link to a specific blade/menu item for supported Microsoft.ContainerService, Microsoft.Kubernetes, and Microsoft.Compute resources using the aks-search-direct-mid semantic search API. WHEN: 'find where in the Azure portal to do something', 'search the portal for an operation', 'construct a portal link from a search query and a resource'."
description: "Builds an Azure portal deep link to a specific blade/menu item for supported Microsoft.ContainerService, Microsoft.Kubernetes, and Microsoft.Compute resources using the aks-search-direct-mid semantic search API. WHEN: 'find where in the Azure portal to do something', 'search the portal for an operation', 'construct a portal link from a search query and a resource'."
whenToUse: "Builds an Azure portal deep link to a specific blade/menu item for supported Microsoft.ContainerService, Microsoft.Kubernetes, and Microsoft.Compute resources using the aks-search-direct-mid semantic search AP… WHEN: 'find where in the Azure portal to do something', 'search the portal for an operation', 'construct a portal link from a search query and a resource'."
whenNotToUse: ""
tags:
  - devops-cloud
  - microsoft
  - kubernetes
  - azure
  - search
  - portal
  - link
tools:
  - Kubernetes
  - Azure
triggers:
  - Builds an Azure portal deep link to a specific blade/menu item for supported Microsoft.ContainerService, Microsoft.Kubernetes, and Microsoft.Compute resources using the aks-search-direct-mid semantic search AP…
  - "WHEN: 'find where in the Azure portal to do something', 'search the portal for an operation', 'construct a portal link from a search query and a resource'."
  - Hilfe bei Azure Search Nav
  - Azure Search Nav für mein Projekt
  - Unterstützung für Azure Search Nav im Bereich DevOps & Cloud
  - Azure Search Nav workflow
examples:
  - task: "Unterstütze mich bei Azure Search Nav: Builds an Azure portal deep link to a specific blade/menu item for supported Microsoft.ContainerService, Microsoft.Kubernetes, and Microsoft.Compute resources using the aks-search…"
    context: "Domäne: DevOps & Cloud"
  - task: Ich brauche einen Umsetzungsplan für Azure Search Nav.
    context: Builds an Azure portal deep link to a specific blade/menu item for supported Microsoft.ContainerService, Microsoft.Kubernetes, and Microsoft.Compute resources using the aks-search-direct-mid semantic search AP…
  - task: Apply Azure Search Nav to my current project and guide me step by step.
    context: "Domain: DevOps & Cloud"
riskLevel: low
version: 1.0.1
author: Microsoft
license: MIT
sourceUrl: https://github.com/microsoft/skills/blob/a50fc3f32c922763fef923d8ce4623fd5badbf73/.github/plugins/aks-skills/skills/azure-search-nav/SKILL.md
sourceRepo: microsoft/skills
sourcePath: .github/plugins/aks-skills/skills/azure-search-nav/SKILL.md
sourceCommit: a50fc3f32c922763fef923d8ce4623fd5badbf73
source: github
extra:
  github:
    repo: microsoft/skills
    path: .github/plugins/aks-skills/skills/azure-search-nav/SKILL.md
    commit: a50fc3f32c922763fef923d8ce4623fd5badbf73
    stars: 3355
    originalName: azure-search-nav
    sourceKey: microsoft
  originalFrontmatter:
    license: MIT
    metadata:
      author: Microsoft
      version: 1.0.1
---

# Azure Portal Search Link Builder

## Quick Reference

| Item | Value |
|------|-------|
| Script | [`references/Invoke-PortalSearchNav.ps1`](references/Invoke-PortalSearchNav.ps1) |
| Resource map | [`references/resource-types.json`](references/resource-types.json) |
| Prerequisite | `Az.Accounts` PowerShell module |
| Auth | Interactive Microsoft sign-in (`Connect-AzAccount`), or device-code with `-UseDeviceAuthentication` |

## When to Use This Skill

- User asks to find where in the Azure portal to perform an operation on a supported
  Container Service, Arc-enabled Kubernetes, or Compute resource.
- User wants a portal deep link for a specific blade/menu item.
- User provides a resource URL or ARM resource ID and a natural-language search query.

## Workflow

1. Collect **resource link** (portal URL or bare ARM resource ID) and **search query** from the user.
2. Run `references/Invoke-PortalSearchNav.ps1 -ResourceUrl '<link>' -Query '<query>'`.
3. The script signs in (browser by default; pass `-UseDeviceAuthentication` in headless/CLI
   environments), calls the search API, and prints portal deep links always rooted at
   `https://portal.azure.com`.

See [references/README.md](references/README.md) for full parameter reference and API details.

## Error Handling

| Error | Cause | Fix |
|-------|-------|-----|
| Resource type not enabled | `armProvider` not in `references/resource-types.json` | Confirm the type is in the enabled-provider list |
| 401 from API | Invalid token, or wrong tenant selected | Re-run and select the account with access to the target subscription's tenant |
| Empty results | No matching navigation item for the query | Try a different search term |
| `Az.Accounts` not found | Module not installed | `Install-Module Az.Accounts -Scope CurrentUser` |
| Browser sign-in fails (no window handle) | Headless/CLI environment | Re-run with `-UseDeviceAuthentication` |
