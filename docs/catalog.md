# Catalog, Taxonomy & Attribution

The SkillDesk library is built from reviewed, open GitHub repositories. SkillDesk mirrors only `SKILL.md` files with pinned commit
attribution; scripts, references and assets stay in the upstream repository. All catalog metadata, generated triggers and examples
are in English.

## Categorization rule: work, not origin

Every skill has exactly two structural axes:

- **Task type** (`category` in the database/API, `taskType` in serializers): what kind of work the skill helps with.
- **Field** (`domain`): where that work happens.

Origin (repository, author, collection, license) is **attribution only**. It is never used as a category, tag, filter, slug prefix
or source-key directory. Skills from every repository are spread across the same task types.

### Task types (15)

| Slug | Name | Description |
| --- | --- | --- |
| `build` | Build & Implement | Implement features, components, integrations and game content. |
| `debug` | Debug & Fix | Reproduce failures, find root causes and fix them reliably. |
| `review` | Review & Improve | Review, simplify and improve code, content and outcomes. |
| `test` | Test & QA | Test strategy, test cases, automation and quality assurance. |
| `design` | Design & UX | Shape interfaces, brands, game feel and visual systems. |
| `plan` | Plan & Architect | Structure products, architecture, projects and decisions. |
| `research` | Research & Analyze | Research, investigate, analyze and contextualize. |
| `write` | Write & Communicate | Write documents, copy, explanations and messages. |
| `market` | Market & Grow | SEO, campaigns, audiences, launch and growth. |
| `business` | Run & Sell | Finance, legal, customers, people and business operations. |
| `deploy` | Deploy & Automate | Containers, CI/CD, cloud, monitoring and operations. |
| `secure` | Secure & Comply | Security, privacy, risk and compliance. |
| `ai` | Build AI & Agents | Prompts, RAG, agents, MCP, evals and AI integrations. |
| `data` | Data & Databases | Databases, queries, pipelines, analysis and visualization. |
| `office` | Create Documents & Slides | PDF, Word, Excel, presentations and knowledge notes. |

### Fields (14)

Web Development · Game Development · Software Engineering · Backend & Data · DevOps & Cloud · AI & Agents ·
Security & Compliance · Design & UX · Mobile & App Development · Product & Business · Marketing & Growth ·
Content & Communication · Office & Productivity · Science & Research

Defined in `src/lib/taxonomy.ts` with a deterministic classifier (`classifyTaskType`) that uses skill name, description and path
plus field-level priors and explicit rules:

- Field bounds for unambiguous fields (Security & Compliance → Secure & Comply; Office & Productivity → Create Documents & Slides;
  Marketing & Growth → Market & Grow; Content & Communication → Write & Communicate).
- Field default prior (`DOMAIN_DEFAULT_TASK`) with strong weight; explicit task wording in the skill name can override it.
- Name/action patterns for debug, review, test, design, plan, research, write, market, business, deploy, secure, ai, data, office.
- Game AI skills are kept in Build & Implement / Game Development unless they are actually about LLM/agent engineering.

Overrides can be added directly in the classifier rules, then affected skills can be reclassified and mirrored into
`content/catalog/<task-type>/<slug>/SKILL.md`.

## Sync pipeline (`scripts/sync-catalog.ts`)

```bash
npm run catalog:sync
```

1. Reads `catalog/sources.json` (25 sources; each entry has repo, optional ref/paths and license hints).
2. Clones each repository sparsely / shallowly to a temporary directory (reused cache when available) and collects `SKILL.md`
   files.
3. Parses YAML frontmatter and normalizes metadata:
   - Display title: uses the first Markdown `#` heading of the upstream `SKILL.md` (the title shown on GitHub), falling back to the
     frontmatter name or directory name when no heading exists. The slug stays origin-free and stable.
   - Summary/description and inferred task type + field from `taxonomy.ts`.
   - Clean origin-free slug derived from the skill name/path; duplicate slugs receive `-2`, `-3`, … and collisions within a source
     are skipped.
   - Source tags/categories are stripped; tags describe the work, technology and concepts, not the repository.
   - Missing triggers and examples are generated in English from skill metadata.
   - Attribution fields: `source: github`, `sourceRepo`, `sourcePath`, `sourceCommit`, `sourceUrl`, `author`, `license`.
4. Writes `content/catalog/<task-type>/<slug>/SKILL.md` with normalized frontmatter:
   `name`, `slug`, `category` (task type name), `domain` (field), `summary`, `description`, `whenToUse`, `whenNotToUse`, `tags`,
   `tools`, `triggers`, `examples`, `riskLevel`, `version`, `author`, `license`, `source`, `sourceUrl`, `sourceRepo`, `sourcePath`,
   `sourceCommit`, `extra.taskTypeSlug`, `extra.domainSlug`.
5. Regenerates `catalog/manifest.json`, `catalog/ATTRIBUTION.md` and `catalog/licenses/`.
6. The app imports the catalog through `importCuratedCatalog()` (console button, seed or API). The import is idempotent by content
   hash; GitHub-sourced skills that disappeared from the catalog are archived, while user imports and API skills stay untouched.

### Slug rules

- Lowercase kebab-case from the skill name (falling back to the source directory name).
- No repository/author prefix. Collisions get `-2`, `-3`.
- Slugs are stable identifiers used for API calls, CLI install paths and feedback correction references.

## Content layout

```text
content/catalog/<task-type-slug>/<slug>/SKILL.md   mirrored, regenerated by catalog:sync
content/curated/<task-type-slug>/<slug>/SKILL.md   hand-authored, never touched by catalog:sync
catalog/sources.json        source registry
catalog/manifest.json       generation metadata, per-skill task type/field, commit pins, hashes
catalog/ATTRIBUTION.md      generated attribution grouped by source
catalog/licenses/           license text per source where available
```

### Current snapshot

- 918 mirrored skills from 25 sources plus hand-authored `content/curated/` skills (currently 919 total), 15 task types, 14 fields.
- `content/curated/` is the place for work the upstream catalog does not cover; it is imported by the same
  `importCuratedCatalog()` walk and archived only when its own file disappears.
- Distribution is intentionally balanced by work type: Build & Implement, Research & Analyze, Data & Databases,
  Deploy & Automate and Secure & Comply are the largest groups because the reviewed sources are heavy in engineering,
  AI/cloud and research collections; Debug & Fix, Run & Sell and Create Documents & Slides are naturally smaller.
- Some upstream skills have no per-skill license field; they retain their repository attribution and display “See source
  repository” on the skill page.

## Attribution & licensing

- Every skill links to the upstream file at its pinned commit (`sourceUrl`) and shows repository, path, commit, author and license.
- Skill content remains under its upstream license; SkillDesk does not re-license mirrored content.
- `catalog/ATTRIBUTION.md` is generated during sync and lists all sources and licenses. Missing per-skill licenses are noted there
  and in the manifest.
- Imported or API-created skills keep `source: import` or `source: api` and their own metadata.

## Quality signals attached to catalog entries

Feedback statistics are stored on each skill row and shown in the library, skill pages and console:

- `qualityScore` — Bayesian-smoothed prior (default 0.55) updated on every outcome feedback report.
- `feedbackCount`, `outcomeSolved`, `outcomePartial`, `outcomeFailed`, `wrongSkillCount`, `avgHelpfulness`.
- `routeCount`, `lastRoutedAt` — usage counters.

These are computed from actual agent outcomes and feed the decision model reranker as features (see
[decision-model.md](decision-model.md)).
