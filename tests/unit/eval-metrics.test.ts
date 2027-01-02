import assert from "node:assert/strict";
import { test } from "node:test";

import {
  abstainCurve,
  bootstrapCI,
  calibrationMetrics,
  mcnemarExact,
  riskCoverage,
} from "../../src/lib/eval-metrics";

test("bootstrap CI is deterministic, ordered and brackets the sample mean", () => {
  const values = [1, 0, 1, 1, 0, 1, 1, 1, 0, 1];
  const a = bootstrapCI(values, { iterations: 500, seed: 7 });
  const b = bootstrapCI(values, { iterations: 500, seed: 7 });
  assert.deepEqual(a, b);
  assert.ok(a.lower <= a.upper);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  assert.ok(a.lower <= mean + 1e-9 && mean <= a.upper + 1e-9, `${a.lower}..${a.upper} around ${mean}`);
  assert.deepEqual(bootstrapCI([]), { lower: 0, upper: 0, level: 0.95 });
});

test("exact McNemar test distinguishes noise from a real shift", () => {
  assert.equal(mcnemarExact(0, 0), 1);
  assert.ok(mcnemarExact(5, 5) > 0.9);
  assert.ok(mcnemarExact(10, 0) < 0.01);
  assert.ok(mcnemarExact(8, 1) < 0.05);
});

test("calibration metrics match a hand-computed example", () => {
  // confidences 0.95 (correct), 0.25 (wrong) -> two bins, ECE = 0.5*|0.95-1| + 0.5*|0.25-0| = 0.15
  const result = calibrationMetrics([0.95, 0.25], [true, false]);
  assert.ok(Math.abs(result.ece - 0.15) < 1e-6, `ece=${result.ece}`);
  assert.ok(Math.abs(result.brier - ((0.95 - 1) ** 2 + (0.25 - 0) ** 2) / 2) < 1e-6);
});

test("risk-coverage and abstain curves reflect coverage/accuracy trade-offs", () => {
  const rows = [
    { confidence: 0.9, correct: true },
    { confidence: 0.5, correct: false },
    { confidence: 0.3, correct: true },
    { confidence: 0.1, correct: false },
  ];
  const curve = riskCoverage(rows, [0.2, 0.4, 0.6]);
  assert.equal(curve[0].coverage, 0.75);
  assert.ok(Math.abs(curve[0].selectiveAccuracy - 2 / 3) < 1e-9);
  assert.equal(curve[1].coverage, 0.5);
  assert.equal(curve[2].coverage, 0.25);
  assert.equal(curve[2].selectiveAccuracy, 1);

  const abstain = abstainCurve(rows, [{ confidence: 0.1 }, { confidence: 0.5 }], [0.2, 0.4, 0.6]);
  assert.equal(abstain[0].noMatchRejected, 0.5);
  assert.equal(abstain[0].normalLost, 0);
  assert.equal(abstain[1].normalLost, 1);
  assert.equal(abstain[1].normalLostAccuracy, 1);
  assert.equal(abstain[2].normalLost, 2);
  assert.equal(abstain[2].normalLostAccuracy, 0.5);
});
