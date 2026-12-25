#!/usr/bin/env tsx
/** Trains and activates a new decision model from the active library + outcome feedback. */
import { loadScriptEnv } from "./_env";

loadScriptEnv();

async function main(): Promise<void> {
  const { client } = await import("../src/lib/db");
  const { trainDecisionModel } = await import("../src/lib/model/trainer");
  try {
    let lastStage = "";
    const started = performance.now();
    const trained = await trainDecisionModel({
      trigger: "cli",
      onProgress: (stage) => {
        if (stage !== lastStage) {
          lastStage = stage;
          console.log(`· ${stage} (${((performance.now() - started) / 1000).toFixed(1)}s)`);
        }
      },
    });
    const m = trained.metrics;
    console.log(`\nCandidate ${trained.version} was ${trained.activated ? "activated" : "rejected by the quality gate"}.`);
    if (!trained.activated) console.log(`  Gate: ${trained.gate.reasons.join(" ")}`);
    console.log(`  Classes:         ${trained.skillCount}`);
    console.log(`  Training data:   ${m.train.examples} examples (${trained.feedbackExamples} feedback examples)`);
    console.log(`  Validation:      Top-1 ${(m.validation.top1 * 100).toFixed(1)}% · Top-3 ${(m.validation.top3 * 100).toFixed(1)}% · MRR ${m.validation.mrr.toFixed(3)} · LogLoss ${m.validation.logLoss.toFixed(3)}`);
    console.log(`  Classifier:      Top-1 ${(m.classifierValidation.top1 * 100).toFixed(1)}% · MRR ${m.classifierValidation.mrr.toFixed(3)}`);
    console.log(`  Temperature:     ${m.temperature} · avg candidates ${m.averageCandidates} · embedding features ${m.embeddingFeatures ? "on" : "off"}`);
    if (m.validation.ece !== undefined) console.log(`  Calibration:     ECE ${m.validation.ece.toFixed(4)} · Brier ${(m.validation.brier ?? 0).toFixed(4)}`);
    console.log(`  Duration:        ${(trained.durationMs / 1000).toFixed(1)}s`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Training failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
