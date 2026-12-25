# SkillDesk Routing Benchmark

Fixed benchmark for evaluating SkillRank, hybrid retrieval, and candidate
prototypes such as multilingual embedding models. It is intentionally separate
from the production route cache and feedback loop so that model decisions can be
compared on the same inputs.

## Contents

- `routing-tasks.json` — 107 naturally phrased tasks across 9 categories:
  web, software, AI/agents, data, DevOps/security, business/marketing, design/docs,
  mobile/game development, and test/QA. 89 tasks are English, 18 are German, and
  a few include realistic typos (for example `contianer`).
- `results/current-local.json` — SkillRank + retrieval baseline on the local
  seeded catalog (918 active skills).
- `results/embeddings-e5-small.json` — prototype results for
  `Xenova/multilingual-e5-small` (q8 ONNX, 384 dimensions), including direct
  embedding ranking, RRF fusion, and confidence fallback.

Each task has one or more `expectedSlugs`. Alternates are included only where
the catalog genuinely contains near-duplicate skills from different upstream
repos (for example `pymc` / `alterlab-pymc`, or `pptx` / `scientific-slides`).
The benchmark is not tuned to any model's predictions; any future edits should
add new tasks or fix factual ground truth, and results should be reported with
the same task file version.

## Metrics

- **Top-1** — expected skill is ranked first.
- **MRR** — reciprocal rank of the first acceptable skill within the returned
  top 20 (SkillRank returns at most 10 candidates, so its Recall@20 column is
  effectively **Hit@10**).
- **Recall@20 / Hit@10** — an acceptable skill appears in the first 20 results
  for retrieval/embedding, or in the top 10 for SkillRank.

The task set was authored against this catalog and has no real user outcome
labels yet. Treat differences of a few tasks as directional, not statistically
significant. The next benchmark iteration should add a holdout of real
`route_events` + `skill_feedback` cases once enough feedback exists.

## Reproduce

Start a local Postgres and seed the catalog (training SkillRank takes about two
minutes on CPU):

```bash
docker run -d --name skilldesk-bench-pg -p 55432:5432 \
  -e POSTGRES_USER=skilldesk -e POSTGRES_PASSWORD=skilldesk -e POSTGRES_DB=skilldesk \
  postgres:17-alpine
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk node scripts/migrate.mjs
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  SEED_TRAIN=true SEED_DEMO=false SEED_DEMO_KEY=false npx tsx scripts/seed.ts
```

Run the baseline and embedding prototype:

```bash
DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  npx tsx scripts/benchmark-routing.ts --out benchmarks/results/current-local.json

DATABASE_URL=postgres://skilldesk:skilldesk@localhost:55432/skilldesk \
  npx tsx scripts/benchmark-embeddings.ts --model Xenova/multilingual-e5-small \
  --out benchmarks/results/embeddings-e5-small.json
```

The embedding script caches skill vectors in `.cache/embeddings/` and the ONNX
model in `.cache/huggingface/`; both are ignored by git. The model is a dev-only
prototype dependency and is not loaded by the production application.

## Latest results (local CPU, 918 skills, 107 tasks)

| Method | Top-1 | MRR | Recall@20 / Hit@10 |
|---|---:|---:|---:|
| SkillRank decision model | **85.0%** | **0.889** | 94.4% (Hit@10) |
| Embedding direct | 83.2% | 0.863 | 94.4% |
| Current retrieval | 82.2% | 0.875 | 94.4% |
| Hybrid retrieval + embedding (RRF) | 84.1% | 0.881 | **97.2%** |
| Route + embedding RRF | 85.0% | 0.890 | **97.2%** |
| SkillRank with embedding fallback on review/no_match | **87.9%** | **0.908** | 95.3% (Hit@10) |

Language split (18 German tasks, directional only):

| Method | EN Top-1 (89) | DE Top-1 (18) |
|---|---:|---:|
| SkillRank | 88.8% | 66.7% |
| Embedding direct | 84.3% | 77.8% |
| Embedding fallback | 88.8% | **83.3%** |

Latency on the benchmark machine (steady-state warm cache): SkillRank route
p50 **117 ms**, p95 194 ms; current retrieval search p50 104 ms; query embedding
p50 **15.6 ms**, p95 21.2 ms; cosine over all 918 vectors p50 **2.3 ms**.
Precomputing all 918 skill embeddings took about 6 minutes on CPU once and is
cached; production would need to benchmark this inside the VPS container and
persist skill vectors so only new/changed skills are re-embedded.

## Production validation (2026-12-25)

Deployed container (2 workers, 918 persisted vectors, q8 ONNX, margin guard
`EMBEDDING_MIN_MARGIN=0.02`), evaluated with the same 107 tasks against the
production database/model:

| Mode | Top-1 | MRR | Hit@10 | Misses |
|---|---:|---:|---:|---:|
| SkillRank only (`EMBEDDING_FALLBACK=false`) | 84.1% | 0.887 | 95.3% | 17 |
| SkillRank + embedding fallback (deployed) | **87.9%** | **0.910** | **96.3%** | **13** |

Production container after warm-up: 2 workers, ~1.2 GiB / 2 GiB memory, health
p50 ~4–13 ms; observed route timings on the VPS were ~210 ms (routed) and
~230–400 ms (review with fallback), with embedding work only on review routes.
The margin guard (`best_similarity - current_top_similarity >= 0.02`) corrects
low-confidence routes without swapping near-ties; it keeps the same benchmark
Top-1 as an unconditional fallback while avoiding spurious swaps.

## Findings

1. **Embedding-only is not a replacement for SkillRank.** It ties current
   retrieval, improves German semantics, and adds complementary recall, but
   trails SkillRank on overall Top-1 and MRR.
2. **Embeddings improve candidate recall.** RRF fusion raises Recall@20 from
   94.4% to 97.2%, which matters for reranking once the catalog grows.
3. **Best immediate use: fallback for low-confidence routes.** If SkillRank
   returns `review`/`no_match`, using the embedding top-1 improves Top-1 from
   85.0% to 87.9% and MRR from 0.889 to 0.908 on this benchmark; German Top-1
   rises from 66.7% to 83.3%. It wins six tasks and loses three, so it needs a
   larger holdout before enabling by default.
4. **Do not ship the model into the route path yet.** Model size (~130 MB q8),
   first-load time, VPS CPU contention, and the 918-skill re-embedding cost need
   measurement in the production container; the runtime currently assumes zero
   model downloads and minimal memory.

Implemented next step: skill embeddings are persisted in the `skill_embeddings`
table, `npm run embeddings:sync` re-embeds only new/changed skills (reusing the
verified cache for bootstrap), and the review fallback is enabled by default in
production (`EMBEDDING_FALLBACK=false` disables it).
