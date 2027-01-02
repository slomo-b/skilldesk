# SkillDesk evaluation suite

This directory holds the evaluation suites, baselines and project fixtures used to test
SkillDesk beyond the unit/CLI tests.

```text
evals/
  suites/      # eval-runner configurations (fast, full, release)
  baselines/   # committed baseline reports for regression comparison
  projects/    # mini project fixtures with task, verifier and reference solution
  reports/     # generated reports (gitignored)
```

## Routing / abstain evaluation

```bash
# Fast PR suite (60 dev routing tasks + no-match set, retrieval fallback compatible)
npm run eval:fast -- --out evals/reports/fast.json --markdown evals/reports/fast.md \
  --baseline evals/baselines/fast-retrieval.json

# Full suite (all 454 routing tasks + no-match set)
npm run eval:full -- --out evals/reports/full.json --markdown evals/reports/full.md

# Release suite (full + German regression set)
npm run eval:release
```

The runner (`scripts/eval-runner.ts`) prints Top-1/MRR/Hit@10, no-match accuracy, decision
distribution, ECE/Brier, latency, per-category/language/split slices, misses, no-match
false accepts, baseline fixed/broke task ids and threshold results. It exits non-zero when a
suite threshold or baseline tolerance fails.

## Project fixtures

`evals/projects/<slug>/` contains `project.yaml`, a broken mini repo (`repo/`), a verifier
(`verifier/`) and a reference solution (`solution/`). `scripts/project-eval.ts` checks that:

1. the verifier fails on the untouched repo (`baselineExpect: fail`),
2. the reference solution makes the verifier pass,
3. the router picks an accepted skill for each task (informational by default; enforce with
   `--require-route --route-threshold 0.75`).

```bash
npm run eval:projects                       # verifier + routing (needs a seeded DB)
npx tsx scripts/project-eval.ts --no-route  # verifier only (no DB needed)
```

## Datasets

| File | Purpose |
| --- | --- |
| `benchmarks/routing-tasks.json` | 454 English routing tasks across all 15 task types / 14 fields |
| `benchmarks/routing-tasks.de.json` | optional German regression set (original wording of the 77 translated tasks) |
| `benchmarks/no-match-tasks.json` | abstain set: personal errands, general knowledge, noise — should return `no_match` |
| `benchmarks/feedback-holdout.local.json` | gitignored rolling holdout exported from real production feedback |
| `evals/projects/*` | end-to-end project fixtures with executable verifiers |

Do not edit expected slugs to fit predictions. Acceptable alternate skills for genuine
duplicates belong in the task's `expectedSlugs` list and in `src/lib/skill-aliases.ts`.
