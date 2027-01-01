# SkillDesk Routing Benchmark

Fixed benchmark for evaluating SkillRank, hybrid retrieval, and embedding
features/prototypes. It is separate from the production route cache and feedback
loop so models are compared on identical inputs.

## Contents

- `routing-tasks.json` — **454** naturally phrased English tasks across all **15
  task types** and **14 fields** (build, debug, review, test, design, plan,
  research, write, market, business, deploy, secure, AI, data, office categories
  plus the original web/software/devops/mobile/qa labels), with realistic typos
  and stack/constraint details. Version 3 keeps the version-2 tasks and adds 347
  tasks covering the previously missing task types and fields. The original
  German wording of the 77 German tasks is kept in
  `routing-tasks.de.json` for optional multilingual regression checks (not part
  of the main English benchmark). Each task has a stratified `split` field:
  **307 dev / 147 test**. The test split is reserved for final validation and
  must not be used for training or tuning. Genuine duplicate-skill families
  (debugging trio, code-review pair, planning pair, TDD trio, pdf pair) list
  each equivalent skill as an accepted alternate.
- `results/prod-v3-baseline.json` — current production model (`v20261225160817-8e05`)
  measured with `EMBEDDING_FALLBACK=false` (embedding reranker features/candidates
  stay active; only the review swap is disabled).
- `results/prod-v3-fallback.json` — same model with the review embedding fallback
  enabled (`EMBEDDING_MIN_MARGIN=0.005`; raised to the default `0.05` after the
  v3.1 reranker already captures semantic signal on routed candidates).
- `results/current-prod-baseline.json` / `current-prod-fallback.json` — previous
  production model validation before the training upgrades.
- `results/embeddings-e5-small.json` — original embedding retrieval prototype.
- `scripts/export-feedback-holdout.ts` — builds the real-feedback holdout from
  `route_events` + `skill_feedback` into `benchmarks/feedback-holdout.local.json`
  (gitignored; contains production task text, never feedback notes/keys).

Each task has one or more `expectedSlugs`; alternates cover genuine duplicate
skills from different upstream repos. Do not edit ground truth to fit a model's
predictions; add new tasks or fix factual errors and bump the benchmark version.

## Metrics

- **Top-1** — expected skill ranked first.
- **MRR** — reciprocal rank of the first acceptable skill in the top 20
  (SkillRank returns at most 10 candidates, so its Recall@20 is Hit@10).
- **Hit@10 / Recall@20** — acceptable skill in the first 10 (SkillRank) or 20
  (retrieval) results.
- **Calibration** — model validation also reports ECE (10-bin expected
  calibration error) and Brier score.

The 454-task set has synthetic labels (no real user outcome labels yet) and is
grouped in 15+ task categories, many with a single-digit number of tasks; small
changes in one category remain directional. Real agent cases are tracked
separately in the rolling feedback holdout below.

## Reproduce

```bash
docker run -d --name skilldesk-bench-pg -p 55432:5432 \
  -e POSTGRES_USER=skilldesk -e POSTGRES_PASSWORD=skilldesk -e POSTGRES_DB=skilldesk \
  postgres:17-alpine
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk node scripts/migrate.mjs
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  SEED_TRAIN=false SEED_DEMO=false SEED_DEMO_KEY=false npx tsx scripts/seed.ts
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  npx tsx scripts/embed-skills.ts
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  EMBEDDING_CACHE_DIR=.cache/huggingface npx tsx scripts/train.ts
```

Evaluate dev, test, or all tasks; set `EMBEDDING_FALLBACK=false` to isolate
SkillRank from the review swap:

```bash
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  EMBEDDING_CACHE_DIR=.cache/huggingface EMBEDDING_FALLBACK=false \
  npx tsx scripts/benchmark-routing.ts --split all \
  --out benchmarks/results/prod-v3-baseline.json

DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  EMBEDDING_CACHE_DIR=.cache/huggingface EMBEDDING_FALLBACK=true \
  EMBEDDING_MIN_MARGIN=0.05 npx tsx scripts/benchmark-routing.ts --split all \
  --out benchmarks/results/prod-v3-fallback.json
```

The ONNX model is cached in `.cache/huggingface/` (dev) or baked into the Docker
image (`/app/models/huggingface`). Skill vectors live in Postgres
(`skill_embeddings`); training query vectors are cached in
`query_embedding_cache`, so retraining only embeds new/changed example texts.


## Results on the v3 benchmark (454 tasks, English)

Saved as `results/prod-v3.1-454-en-baseline-20270101.json` (measured through the full route
pipeline on the production database, model v20270101142032-f2c5, 919 skills).

| Slice | Tasks | Top-1 | MRR | Hit@10 |
| --- | ---: | ---: | ---: | ---: |
| All | 454 | **83.9%** | 0.894 | 97.4% |
| Dev | 307 | 85.3% | 0.905 | 98.4% |
| Test (locked) | 147 | 81.0% | 0.870 | 95.2% |

Retrieval-only Top-1 is 79.5% (MRR 0.862, Recall@20 97.1%). Decisions: 287 routed, 151 review,
16 no_match (on the earlier mixed run; the English run uses the same routing thresholds).

Category Top-1 (dev+test, English baseline): business 100%, secure 96.3%, deploy 90%, qa 88.9%,
research 88.5%, design 87.5%, mobile 87.5%, test 85.7%, devops 85.7%, market 82.6%, data 81.8%,
write 81.0%, office 80.0%, ai 78.1%, review 77.8%, build 76.0%, plan 75.0%, web 75.0%, debug 73.3%,
software 62.5%.

The earlier mixed-language run (77 German tasks before translation) scored 81.7% Top-1 and is kept
in `results/prod-v3.1-454-20270101.json`. The original German wording of those tasks is preserved
in `routing-tasks.de.json` for optional multilingual checks; it is not part of the main benchmark.

Weak clusters to work on next: software (PR/planning/deprecation), debug (debugging trio vs
bug-triage/flaky tests), plan (planning pair vs agile/OKR skills), build (Next.js/Expo/AGENTS.md),
review (performance/code review), ai (MCP servers, speech, eval suites), office (pptx/xlsx/notion).

## Results on the original 107-task benchmark (model v20261225160817-8e05, 918 skills)

| Stage | All Top-1 | MRR | Hit@10 | Dev Top-1 (71) | Test Top-1 (36) |
|---|---:|---:|---:|---:|---:|
| Previous production model | 84.1% | 0.887 | 95.3% | 83.1% | 86.1% |
| **v3 SkillRank (fallback off)** | **86.0%** | **0.900** | **97.2%** | **87.3%** | 83.3% |
| **v3 SkillRank + review fallback** | **87.9%** | **0.911** | **97.2%** | **90.1%** | 83.3% |

Honest read: dev improved by +4.2pp (fallback off) / +7.0pp (fallback on) in
Top-1, and MRR rose from 0.887 to 0.900/0.911 overall, but the small 36-task test
split moved from 86.1% to 83.3% (one task: `devops-09`, where semantic features
prefer the related `conducting-cloud-incident-response`). This is why the test
split stays locked and the next iteration needs a larger holdout plus real
feedback cases before claiming broad improvement.

## Real-feedback holdout and drift tracking

The trainer withholds a rolling window of the newest unambiguous real-feedback
cases (`src/lib/model/feedback-holdout.ts`) and never trains on them, so its
`realFeedbackHoldout` metrics are a genuine out-of-training check on real agent
tasks. Eligible labels are corrections (`wrong_skill` + `correctSkillSlug`) and
`solved` reports without a contradictory `missing_skill`/`wrong_skill` failure
mode; duplicate task texts collapse to the newest report. The window is
`max(MIN, ceil(eligible * FRACTION))` cases, capped at `MAX` and at half of all
eligible cases:

| Variable | Default | Meaning |
| --- | ---: | --- |
| `MODEL_FEEDBACK_HOLDOUT_FRACTION` | `0.20` | Share of eligible real cases withheld |
| `MODEL_FEEDBACK_HOLDOUT_MIN` | `5` | Minimum holdout size (once ≥ 4 cases exist) |
| `MODEL_FEEDBACK_HOLDOUT_MAX` | `100` | Maximum holdout size |

Every training run stores holdout Top-1/Top-3/MRR/LogLoss/ECE/Brier in the model
metrics (`realFeedbackHoldout`, shown in the console Decision model page). For an
end-to-end drift check against the full route pipeline (thresholds, review
fallback, latency):

```bash
DATABASE_URL=postgres://... npx tsx scripts/export-feedback-holdout.ts \
  --out benchmarks/feedback-holdout.local.json
DATABASE_URL=postgres://... EMBEDDING_CACHE_DIR=.cache/huggingface \
  npx tsx scripts/benchmark-routing.ts \
  --benchmark benchmarks/feedback-holdout.local.json \
  --out benchmarks/results/feedback-<date>.json
```

The benchmark output adds a `realFeedback` block with label kinds, recorded
outcome distribution, current decisions and current Top-1/MRR/Hit@10. In the
result rows real-feedback task text is replaced by `[feedback <id>]` so result
files can be shared without production task text. Compare successive snapshots
by `generatedAt`/`modelVersion` to track drift. With only a
few dozen real feedback rows the holdout is still small and noisy — treat it as
a guardrail and trend signal, not a tuning target, and keep the synthetic test
split closed.

## What changed in v3

- **Evaluation foundation:** dev/test split; ECE/Brier calibration metrics in
  training validation; production benchmark records split metrics.
- **Catalog aliases:** skills with identical display names (33 duplicate groups,
  e.g. `pymc` / `alterlab-pymc`, `mcp-builder` / `mcp-builder-2`) are grouped;
  the ranker uses multi-positive listwise loss so duplicate siblings are not
  trained as negatives, and feedback corrections between aliases count as
  acceptable.
- **Real feedback:** deduped by latest text, weighted by outcome/helpfulness,
  90-day half-life decay, corrections add the wrong skill as a hard negative,
  `missing_skill` stays ignored until an abstain model exists.
- **Candidate parity:** training now includes runtime-like retrieval candidates
  (more postings, popular skills) plus embedding top-16 candidates and
  classifier top-8 + explicit hard negatives (average ~24 candidates vs ~10).
- **Reranker features:** 14 → 23 features — trigger-phrase similarity, classifier
  entropy/margin, negative/wrong-skill rate, helpfulness, plus four embedding
  features (centered cosine similarity, embedding rank score, gap to top,
  top-1/top-2 margin).
- **Embedding runtime for all SkillRank routes:** query embedding is computed in
  parallel with search and reused for candidate generation, reranker features,
  and review fallback; routed decisions no longer skip semantic features.
- **Training embedding cache:** Postgres `query_embedding_cache` stores query
  vectors by content hash; first cold run embedded ~2,874 texts, later retrains
  only embed new feedback/examples. Production retrain completed in ~87s with
  cache and passed the quality gate (experts memory peak ~75% of 2 GB).

## Findings

1. **Embedding features help SkillRank, not just fallback:** Top-1 +1.9pp,
   MRR +0.013, Hit@10 +1.9pp vs the previous production model.
2. **Review fallback still adds value on top:** dev Top-1 87.3% → 90.1%;
   overall 86.0% → 87.9%. Margin sweep on dev selected `0.005` (`EMBEDDING_MIN_MARGIN`);
   losses remain mostly cross-category semantic lookalikes (e.g. slides vs.
   scientific-slides), so a category/domain guard or cross-encoder is the next
   candidate.
3. **Test regression is a warning against small-set tuning:** one extra test
   miss (devops-09) cancels part of the dev gain; expand holdout and add real
   feedback before further threshold tuning.
4. **Runtime cost is controlled:** 2 cluster workers, ~1.3 GiB / 2 GiB memory;
   observed production route `totalMs` ~190–430 ms with embedding features active
   on all routes; review fallback still computed in the same embedding call.
