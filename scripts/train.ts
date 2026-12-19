#!/usr/bin/env tsx
/** Trains and activates a new decision model from the active library + feedback. */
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
          console.log(`· ${stage} (${((performance.now() - started) / 1000).toFixed(1)} s)`);
        }
      },
    });
    const m = trained.metrics;
    console.log(`\nModell ${trained.version} ist aktiv.`);
    console.log(`  Klassen:          ${trained.skillCount}`);
    console.log(`  Trainingsdaten:   ${m.train.examples} Beispiele (${trained.feedbackExamples} Feedback-Beispiele)`);
    console.log(`  Validierung:      Top-1 ${(m.validation.top1 * 100).toFixed(1)} % · Top-3 ${(m.validation.top3 * 100).toFixed(1)} % · MRR ${m.validation.mrr.toFixed(3)} · LogLoss ${m.validation.logLoss.toFixed(3)}`);
    console.log(`  Klassifikator:    Top-1 ${(m.classifierValidation.top1 * 100).toFixed(1)} % · MRR ${m.classifierValidation.mrr.toFixed(3)}`);
    console.log(`  Temperatur:       ${m.temperature} · Ø Kandidaten ${m.averageCandidates}`);
    console.log(`  Dauer:            ${(trained.durationMs / 1000).toFixed(1)} s`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Training fehlgeschlagen:", error instanceof Error ? error.message : error);
  process.exit(1);
});
