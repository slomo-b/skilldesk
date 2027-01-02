import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const { buildForecast } = await import(pathToFileURL(path.join(repoDir, "forecast.mjs")).href);
const result = buildForecast({ arr: 1000, churn: 0.1, expansion: 0.2, newBookings: 100 });
const close = (a, b) => Math.abs(a - b) < 0.01;
assert.ok(close(result.nrr, 1.1), `NRR should be 1.1, got ${result.nrr}`);
assert.ok(close(result.commit, 1000 * 1.1 + 100), `commit should include net expansion + bookings, got ${result.commit}`);
assert.ok(result.best > result.commit, "best case must exceed commit");
assert.ok(result.worst < result.commit, "worst case must be below commit");
const result2 = buildForecast({ arr: 500, churn: 0.2, expansion: 0.05, newBookings: 0 });
assert.ok(close(result2.nrr, 0.85), `NRR should be 0.85, got ${result2.nrr}`);
assert.ok(result2.worst <= result2.commit && result2.commit <= result2.best + 1e-9);
console.log("business-forecast verifier: ok");
