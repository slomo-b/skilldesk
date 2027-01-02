import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const { orderTotal } = await import(pathToFileURL(path.join(repoDir, "orders.mjs")).href);
const items = [
  { price: 25, qty: 2 },
  { price: 10, qty: 1 },
];
assert.equal(orderTotal(items, 0), 60);
assert.equal(orderTotal(items, 10), 54);
assert.equal(orderTotal(items, 100), 0);
assert.equal(orderTotal(items, 150), 0, "discount above 100% must clamp to 0");
assert.equal(orderTotal(items, -5), 60, "negative discount must clamp to 0");

const testFile = path.join(repoDir, "orders.test.mjs");
assert.ok(existsSync(testFile), "orders.test.mjs regression test file is missing");
const testSource = readFileSync(testFile, "utf8");
assert.ok((testSource.match(/assert\.|expect\(|test\(|it\(/g) ?? []).length >= 2, "regression tests need at least two checks");
assert.ok(/discount/i.test(testSource), "regression tests should cover discount behavior");
console.log("api-contract-tests verifier: ok");
