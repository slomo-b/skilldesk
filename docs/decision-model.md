# Decision Model: SkillRank

SkillRank is the routing model trained and served on SkillDesk's servers. It needs no external LLM inference per
route. A route combines hybrid retrieval, a hashed linear intent classifier and a small listwise-trained reranker, then maps the
calibrated confidence to one of three decisions: `routed`, `review` or `no_match`.

## Pipeline

1. **Query analysis** (`src/lib/text.ts`)
   - Unicode normalization, lowercasing, diacritic folding, German `ß → ss` handling and EN/DE stopwords.
   - Token stemming, bigrams, concept groups (domain concepts such as `game-ai`, `gameplay`, `rag`, `security`, `marketing`,
     `finance`, etc.).
   - Language detection (heuristic) and concept expansion used for retrieval and the classifier features.

2. **Candidate generation** (`src/lib/search.ts`, `src/lib/search-core.ts`)
   - Postgres full-text search (`ts_rank` on the weighted document `tsvector`), trigram name matching and lexical fallback.
   - During routing, the intent classifier's top classes are merged into the candidate set so that semantic matches which lack
     overlapping keywords can still be reranked.
   - Filters (`category` = task type, `domain` = field, `tags`, `tools`, `risks`) are applied before scoring.

3. **Feature scoring** (`src/lib/search-core.ts`)
   - Pure deterministic `DocScore`: lexical, trigger, concept, fuzzy/trigram, tag/tool, name and exact-name components with
     matched fields and terms for observability.

4. **Intent classifier** (`src/lib/model/features.ts`, `compiled.ts`)
   - Hashed sparse features over **task text** (words, stems, character trigrams, bigrams, bilingual concepts) projected into a
     fixed vector (`TEXT_DIM = 2048`), multiplied by a trained weight matrix to produce class logits for every skill, softmax
     probabilities and top-K class ranks. Skill metadata (triggers, examples, summaries, tags) shapes the training labels; it is
     not an author/source feature. Classifier candidate expansion is 20 classes (shared with training parity).

5. **Listwise reranker** (`src/lib/routing.ts`, `compiled.ts`)
   - An MLP scores each candidate from a 23/24-dimensional feature vector (`RANKER_INPUTS = 24`, backward compatible with
     23-input legacy models):
     1. lexical retrieval score
     2. trigger score
     3. concept score
     4. fuzzy score
     5. tag/tool score
     6. name score
     7. classifier class probability
     8. classifier rank
     9. retrieval rank
     10. Bayesian outcome quality prior (`qualityScore`)
     11. feedback volume (`feedbackVolume`)
     12. outcome success rate
     13. popularity (route count)
     14. exact-name match
     15. trigger phrase similarity
     16. classifier entropy
     17. classifier top-1 margin
     18. negative/wrong-skill rate
     19. average helpfulness
     20. embedding similarity
     21. embedding rank score
     22. embedding gap to top
     23. embedding top-1/top-2 margin
     24. `whenNotToUse` negative-match score (new in 24-input models)
   - A listwise softmax over the candidate scores produces candidate probabilities and confidence. The margin between the top
     two candidates is tracked and used for decision thresholds and warnings.

6. **Gated ensemble** (`src/lib/routing.ts`)
   - When classifier confidence is low (for example a task phrased differently from the skill's terminology), the decision gates
     to the retrieval score distribution so strong lexical/concept evidence is not suppressed by a flat class probability.
   - Thresholds: route ≥ `0.45` (model path may use trained thresholds stored on the model), review ≥ `0.20`, otherwise
     `no_match`. A review decision is further passed through an **evidence-gated abstention guard**
     (`src/lib/abstain.ts`): confidence < 0.30, retrieval score < 0.20, ≤ 3 matched terms and ≤ 1 matched
     concept → `no_match` with a "refine the task" reason. This prevents weak-evidence out-of-domain
     requests from being surfaced as skills.

7. **Usage contract** — every response includes the decision, skill payload, alternatives, signals, timings, model version and
   the agent-facing `usage` object with instructions and a ready feedback example.

## Training

`src/lib/model/trainer.ts` runs training in the background on the server:

- Loads all active skills and builds synthetic training queries from skill metadata (name, summary, task type, field, tags,
  tools, triggers and examples).
- Loads real outcome feedback from `skill_feedback` and turns each report into weighted training examples:
  - correction (`correctSkillSlug`): weight **4** positive for the correct skill, negative for the misrouted skill;
  - `solved`: weight **2.6** / **1.8** depending on confidence/recency signals;
  - `partially_solved`: weight **1.3**;
  - `not_solved` / `abandoned`: negative signals.
- Before training, a rolling holdout of the newest unambiguous real feedback is removed from the training set
  (`src/lib/model/feedback-holdout.ts`; configurable via `MODEL_FEEDBACK_HOLDOUT_FRACTION` / `_MIN` / `_MAX`).
  Only corrections and clean `solved` reports are eligible; duplicate task texts collapse to their newest report, and
  the same selected keys are skipped even when older duplicate rows exist, preventing leakage. Internal smoke/test agents
  (`smoke-test`, `cli-test`, benchmark/eval) and contradictory labels (`solved` + `missing_skill`/`wrong_skill`) are excluded
  from training and holdout. The compiled model is evaluated on the holdout and stores Top-1/Top-3/MRR/LogLoss/ECE/Brier in
  `metrics.realFeedbackHoldout` (echoed in `/api/v1/models` and the console Decision model page).
- Trains the hashed classifier (sparse features + SGD/regularisation) and the listwise MLP reranker using candidate lists from
  the retrieval pipeline.
- Splits synthetic data into train/validation, calibrates temperature, evaluates Top-1, Top-3, MRR, log loss, ECE/Brier and
  classifier validation metrics. Validation is a deterministic stratified slice across task types (`validationVersion:
  stratified-v1`, up to 480 examples for large libraries) rather than the first N skills in alphabetical order.
- Uses 3,200 training examples for 300+ skills, 12 classifier epochs, 20 classifier candidate slots and 16 embedding
  candidate slots (same parity in training and serving).
- Evaluates a **quality gate** against the currently active model before activation: all active skills must be covered;
  validation Top-1/MRR/LogLoss/ECE may not regress beyond configured tolerances (`MODEL_GATE_*`); and once both models have
  at least `MODEL_GATE_REAL_HOLDOUT_MIN` (default 8) rolling real-feedback holdout cases, holdout Top-1 may not regress by
  more than `MODEL_GATE_REAL_HOLDOUT_TOLERANCE` (default 0.10). When the active model predates the stratified validation slice,
  the trainer re-evaluates it on the current slice for a like-for-like comparison. Rejected candidates are stored with status
  `rejected`; the active model stays in service.
- Activates a passing model atomically and archives the previous version in `models`; every run is logged in `training_runs` with
  trigger, reason, stage, counts, metrics, duration and error.
- Training runs are single-flight across processes via Postgres advisory lock `skilldesk_model_training` plus the in-memory fast
  lock. Runs can be triggered by seed, CLI (`npm run train`), the console button, `POST /api/v1/models/train`, the model cron
  (`/api/cron/model`, every 10 minutes) or the daily maintenance cron.

## Continuous automatic training

`src/lib/model/scheduler.ts` evaluates triggers on every `/api/cron/model` tick and stores state in `app_state`
(`model_dirty`, `model_scheduler_state`). Import, skill create/update/status changes and feedback mark the model state dirty.

| Trigger | Default | Behaviour |
| --- | --- | --- |
| Initial model | no active model | Train immediately |
| Skill/library change | `library_revision` differs | Wait `MODEL_SKILL_DEBOUNCE_MIN` (5 min), then retrain new/changed/archived metadata |
| Feedback threshold | ≥ 25 new feedback events | Retrain after cooldown |
| Corrections | ≥ 5 corrections | Retrain after cooldown |
| Model age | ≥ 24 h with ≥ 5 new feedback | Retrain after cooldown |
| Full refresh | model ≥ 7 days old | Retrain even without feedback |
| Rejected candidate | same revision | Wait `MODEL_REJECTION_COOLDOWN_MIN` (180 min) before retrying |
| Manual | console / API / CLI / `?force=1` | Immediate attempt (still single-flight + gate) |

Automatic triggers respect `MODEL_MIN_INTERVAL_MIN` (30 min) between attempts. If the gate rejects a candidate, the active model
continues serving traffic and the console shows the rejected version and reason. The scheduled task runs every 10 minutes in
Coolify; the daily maintenance task also performs one scheduler check.

## Feedback → model loop

```
Agent routes a task
   │  route response includes routeId + usage contract
   ▼
Agent applies skill.content
   │  POST /api/v1/feedback (or skilldesk feedback)
   ▼
skill_feedback (structured, immutable)
   ├─► skill aggregates + Bayesian quality prior recomputed immediately
   │     qualityScore = (Σ sampleScore + 0.55 × 4) / (feedbackCount + 4)
   │     sampleScore: solved 0.75–1.0 · partial 0.45–0.65 · not_solved 0.08–0.18 · abandoned 0.05
   │     correction adds a 0.95 sample to the correct skill
   ├─► console Feedback intel: solve rate, helpfulness distribution, dimensions,
   │     failure modes, outcomes by task type, strongest/weakest skills, recent notes
   └─► next training run: weighted examples, quality features, hard corrections
```

Skills outside the current catalog default to a prior of 0.55. The reranker sees `qualityScore`, `feedbackVolume` and
`outcomeSuccessRate`, so skills with consistent positive outcomes gain ranking strength even before a retrain, while misrouted
skills lose confidence. The maintenance cron triggers automatic retraining once the number of feedback events since the active
model exceeds `AUTO_RETRAIN_FEEDBACK_THRESHOLD` (default 25) when `AUTO_RETRAIN=true`.

## Monitoring and debug surfaces

- `/api/health` reports database, library counts, active model version and migration status.
- `/api/v1/models` exposes validation metrics and model metadata.
- Console `/console/models` shows active model metrics, 24-feature explanation, training runs, a live training indicator and
  version history. `/console/intel` shows the feedback intelligence described above.
- Every route event stores candidates, confidences, decision mode, model version, timings and feedback linkage for analysis.

## Optimization roadmap

The feedback loop is intentionally designed so richer signals can be used without changing the API contract. Planned
improvements, in priority order:

1. **Outcome-weighted listwise loss** — optimize the reranker directly against outcome labels (solved/partial/failed) with
   pairwise/listwise margins instead of relying mainly on synthetic class labels.
2. **Real-feedback holdout and drift tracking** — implemented: a rolling window of the newest labelled real feedback is
   withheld from training and evaluated per model (`metrics.realFeedbackHoldout`); `scripts/export-feedback-holdout.ts`
   plus `scripts/benchmark-routing.ts --benchmark <file>` re-evaluate the full route pipeline on the same holdout for
   snapshot-to-snapshot drift tracking. Needs more real usage to grow beyond a small guardrail.
3. **Hard-negative mining from corrections** — treat each `wrong_skill` → `correctSkillSlug` pair as a hard negative and mine
   similar tasks that were routed to the wrong skill, reweighting those candidates in training lists.
4. **Learned confidence calibration for P(solved)** — fit temperature/Platt or isotonic calibration on observed solve outcomes,
   tracking Expected Calibration Error (ECE) and Brier score, and use calibrated P(solved) for the `routed`/`review` thresholds.
5. **Dimensional quality priors** — derive separate accuracy/actionability/completeness/clarity priors and learn their weights
   from outcomes, so a skill strong in accuracy but weak in actionability contributes proportionally to reranking.
6. **Shadow evaluation and canary deployment** — evaluate a candidate model in shadow mode on live route traffic, compare
   expected outcomes and latency against the active model, and promote through a small canary slice before full activation.
7. **Arms/exploration** — limited epsilon exploration on borderline `review` decisions to collect feedback for competing skills
   without harming main traffic.
8. **Model card and experiment log** — persist feature importances, data slice metrics (per task type/field) and training
   rationale per model version for auditability.
