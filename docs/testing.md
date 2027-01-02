# Testing & evaluation

SkillDesk uses a layered test suite: fast static/unit/CLI checks on every change, database
and API integration tests, dataset-driven routing/abstain evaluation, project fixtures with
executable verifiers, and production monitoring with a shadow/canary loop.

## Layers

| Layer | Command(s) | What it covers | When |
| --- | --- | --- | --- |
| **L0 Static** | `npm run typecheck`, `npm run lint` | TypeScript, ESLint | every PR |
| **L1 Unit** | `npm run test:unit` | concepts, aliases/families, feedback holdout, search scoring (`tests/unit/*.test.ts`) | every PR |
| **L2 CLI/Agent** | `npm run test:gate`, `npm run test:setup` | local gate benchmark (454 must-route + 79 trivial), CLI cache/stats/feedback, agent setup | every PR |
| **L3 API integration** | `npm run test:api` (against a running server) | auth, skills, search, route + dedupe cache, feedback v2/duplicates, quota headers, models, ingest validation | every PR (CI `integration` job) |
| **L4 Routing/abstain eval** | `npm run eval:fast`, `npm run eval:full`, `npm run eval:release` | routing Top-1/MRR/Hit@10, no-match accuracy, slices, ECE/Brier, baseline diff, thresholds | PR subset + nightly full |
| **L5 Project eval** | `npm run eval:projects` | broken fixture → verifier fails; reference solution → verifier passes; router selects an accepted skill | PR (verifiers + routing) + nightly (trained model) |
| **L6 Production** | `npm run test:smoke`, `/api/health`, holdout export | deploy verification, drift, feedback quality | deploy + nightly/manual |

CI workflows live in `.github/workflows/ci.yml` (static + integration jobs) and
`.github/workflows/nightly.yml` (embeddings, training, full evaluation and project eval).

## Evaluation runner

`scripts/eval-runner.ts` runs one or more benchmark files through the full route pipeline and
writes a JSON + Markdown report:

```bash
npm run eval:fast -- --out evals/reports/fast.json --markdown evals/reports/fast.md \
  --baseline evals/baselines/fast-retrieval.json
```

Report contents:

- **Routing:** Top-1/Top-3/MRR/Hit@10, retrieval Top-1, decision distribution, latency p50/p95,
  calibration (ECE/Brier).
- **Abstain:** no-match accuracy and false accepts for `benchmarks/no-match-tasks.json`.
- **Slices & slice gates:** by category (task type), language, split and no-match slices;
  `sliceThresholds` in a suite enforce per-language/per-category minimums (e.g. German Top-1 ≥ 50%,
  software ≥ 50%).
- **Statistics:** deterministic bootstrap 95% confidence intervals for Top-1/MRR/Hit@10/No-Match
  accuracy and an exact McNemar p-value for fixed/broke task counts against a baseline
  (`src/lib/eval-metrics.ts`).
- **Risk–coverage & abstain curves:** selective accuracy by confidence threshold, and the
  no-match rejection vs lost-valid-coverage trade-off of raising the review threshold.
- **Lists:** misses, no-match failures and the top confusion pairs (`expected -> got`), which feed
  the curated hard-negative pairs in `src/lib/model/confusables.ts`.
- **Hard negatives:** during training the confusable partner(s) of every skill are forced into the
  candidate pool, so the listwise reranker explicitly learns near-duplicate separations.
- **Baseline diff:** fixed/broke task ids, metric deltas and McNemar p-value against a previous report.
- **Gate checks:** suite thresholds (`top1`, `mrr`, `hit10`, `noMatchAccuracy`,
  `maxLatencyP95Ms`), slice thresholds and baseline tolerances; exit code 1 on failure (override
  with `--no-fail`).

Suites live in `evals/suites/*.json`:

| Suite | Tasks | Notes |
| --- | --- | --- |
| `fast.json` | 60 dev routing + 50 no-match | works on the retrieval fallback; used in PR CI against `evals/baselines/fast-retrieval.json` |
| `full.json` | 454 routing + 50 no-match | includes retrieval metrics and category slice gates; nightly/pre-release |
| `release.json` | 454 routing + 50 no-match + 77 German | full release gate with language/category slice minimums |

The main benchmark is English-only; the original German wording is kept in
`benchmarks/routing-tasks.de.json` for optional multilingual regression checks.

## Project fixtures

`evals/projects/<slug>/` holds a small repository fixture, tasks with expected skill slugs,
a verifier and a reference solution. 13 fixtures currently cover web, game, backend, AI tools,
security, deploy, design/office, marketing, testing, writing, planning, business and research:

| Project | Domain | Verifier |
| --- | --- | --- |
| `nextjs-dashboard` | Web Development | Node behavior checks for filter/sort/pagination |
| `godot-enemy-ai` | Game Development | Node behavior checks for enemy state transitions |
| `python-billing` | Backend & Data | Python `unittest` for decimal rounding and discount caps |
| `mcp-tools` | AI & Agents | Node checks for MCP `tools/list` and `tools/call` validation |
| `docker-hardening` | DevOps & Cloud | Dockerfile checks: pinned base image, non-root user, healthcheck, no baked secrets |
| `security-headers` | Security & Compliance | Express middleware checks for CSP, HSTS, nosniff, frame and referrer headers |
| `html-slides` | Design & UX / Office | Deck builder checks: title, chart config, metric cards, design tokens |
| `seo-landing` | Marketing & Growth | Landing page checks: meta description, canonical, Open Graph, JSON-LD schema |
| `api-contract-tests` | Software Engineering / Test | Percentage-discount bug fix plus regression test file checks |
| `docs-readme` | Content & Communication | README checks: installation, usage example, API section |
| `incident-playbook` | Security & Compliance / Plan | Playbook checks: roles, communication, containment, post-incident checklist |
| `business-forecast` | Product & Business | NRR/commit/best/worst forecast checks |
| `research-brief` | Science & Research | Brief checks: research question, evidence, hypotheses, limitations, citation, bounded claims |

`scripts/project-eval.ts`:

1. copies `repo/` to a temp dir and runs the verifier — it must fail on the broken baseline;
2. copies `solution/`, applies it and re-runs the verifier — it must pass;
3. routes each task (unless `--no-route`) and checks the top skill against `expectedSlugs`.

Route checks are informational by default (routing quality is covered by the eval suites); pass
`--require-route --route-threshold 0.75` to enforce a minimum top-1 rate for the project tasks.

## Datasets and data collection

| Dataset | Owner | Notes |
| --- | --- | --- |
| `benchmarks/routing-tasks.json` | repo | 454 English tasks, dev 307 / test 147; test split is locked |
| `benchmarks/routing-tasks.de.json` | repo | optional 77-task German set |
| `benchmarks/no-match-tasks.json` | repo | 50 abstain tasks (25 dev / 25 test) |
| `benchmarks/feedback-holdout.local.json` | gitignored | rolling holdout exported from production feedback |
| `evals/projects/*` | repo | 4 executable project fixtures (grow to 10–15) |

Production data collection rules:

- Route events store task, context, candidates, scores, model version, decision mode and timings;
  evaluation scripts run with `persist: false` so benchmarks never pollute production data.
- Feedback is captured through `POST /api/v1/feedback`, the CLI (`skilldesk feedback --quick
  solved|partial|failed|abandoned` + `--correct <slug>`) and the console Playground correction
  picker.
- Smoke/contract/benchmark feedback (`agent_name` like `smoke-test`, `cli-test`, `benchmark`;
  notes like `Smoke test correction`, `API contract test`, `Legacy v1`) is excluded from
  training and the real-feedback holdout. Contradictory labels (`solved` + `missing_skill`/
  `wrong_skill`) are ignored.
- Real feedback is deduped by task text, weighted by outcome/helpfulness, 90-day decay;
  corrections produce hard negatives; a rolling newest-window holdout is withheld from training
  and reported as `realFeedbackHoldout` (see `benchmarks/README.md`).
- The export script `npm run feedback:holdout` produces the holdout benchmark; evaluate it with
  `npm run benchmark:feedback`.

## Evidence-gated abstention

`src/lib/abstain.ts` implements a low-evidence guard on `review` decisions: when the top
candidate has weak lexical and concept support (confidence < 0.30, retrieval score < 0.20,
≤ 3 matched terms, ≤ 1 matched concept) the route returns `no_match` instead of `review`.
This targets the dominant abstain failure mode (all 15 no-match false accepts in the release
evaluation were `review` decisions with weak evidence) while only converting low-accuracy
review cases. Thresholds are unit-tested and reported via the abstain curve in every eval run.
The model quality gate additionally compares the rolling real-feedback holdout Top-1 once both
active and candidate models have at least `MODEL_GATE_REAL_HOLDOUT_MIN` (default 8) cases
(tolerance `MODEL_GATE_REAL_HOLDOUT_TOLERANCE`, default 0.10).

## Optimization loop

1. Change code/model → run `test:unit`, `test:gate`, `eval:fast` (dev subset) and project eval.
2. Train a candidate (`npm run train` locally or `/api/cron/model?force=1` in production); the
   quality gate compares only like-for-like validation slices (stratified validation + ECE).
3. Run `eval:full`/`eval:release` on dev, then the locked test split; record the report in
   `evals/baselines/` or `benchmarks/results/` with the model version.
4. Track regressions via baseline diff (fixed/broke ids + slice deltas); never tune on the
   locked test split.
5. In production: use the feedback holdout and `/console/models` metrics for drift; promote
   candidates through shadow/canary once available, with rollback on solve-rate/latency drops.

## Local setup for integration/eval runs

```bash
docker run -d --name skilldesk-bench-pg -p 55432:5432 \
  -e POSTGRES_USER=skilldesk -e POSTGRES_PASSWORD=skilldesk -e POSTGRES_DB=skilldesk postgres:17-alpine
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk node scripts/migrate.mjs
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  SEED_TRAIN=false SEED_DEMO=true SEED_DEMO_KEY=false npx tsx scripts/seed.ts
npm run eval:fast
npm run eval:projects -- --no-route
```

For a model-backed run, also embed skills (`EMBEDDING_CACHE_DIR=... npx tsx scripts/embed-skills.ts`)
and train (`npx tsx scripts/train.ts`).
