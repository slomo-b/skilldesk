import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const mod = await import(pathToFileURL(path.join(repoDir, "dashboard.mjs")).href);
const { filterItems, sortItems, paginate } = mod;

const items = [
  { id: 1, title: "Alpha launch", score: 10 },
  { id: 2, title: "Beta rollout", score: 30 },
  { id: 3, title: "Gamma cleanup", score: 20 },
];

// Case-insensitive filtering
assert.equal(filterItems(items, "ALPHA").length, 1, "filter should be case-insensitive");
assert.equal(filterItems(items, "alpha")[0].id, 1);
assert.deepEqual(filterItems(items, "alpha").map((item) => item.id), [1]);
assert.equal(filterItems(items, "zzz").length, 0);

// Sorting must be ascending for "name" and must not mutate the input array
const originalOrder = items.map((item) => item.id);
const sorted = sortItems(items, "name");
assert.deepEqual(sorted.map((item) => item.title), ["Alpha launch", "Beta rollout", "Gamma cleanup"]);
assert.deepEqual(items.map((item) => item.id), originalOrder, "sortItems must not mutate the input array");

// 1-based pagination
assert.deepEqual(paginate(items, 1, 2).map((item) => item.id), [1, 2]);
assert.deepEqual(paginate(items, 2, 2).map((item) => item.id), [3]);
assert.deepEqual(paginate(items, 3, 2), []);
console.log("dashboard verifier: ok");
