import assert from "node:assert/strict";
import { test } from "node:test";

import { confusablePairs, confusableSlugsFor } from "../../src/lib/model/confusables";

test("confusable pairs are symmetric and include known evaluation confusions", () => {
  const pairs = confusablePairs();
  assert.ok(pairs.length >= 20);
  for (const [a, b] of pairs) {
    assert.ok(confusableSlugsFor(a).includes(b), `${a} -> ${b}`);
    assert.ok(confusableSlugsFor(b).includes(a), `${b} -> ${a}`);
  }
  assert.ok(confusableSlugsFor("mcp-builder").includes("auditing-mcp-servers-for-tool-poisoning"));
  assert.ok(confusableSlugsFor("accelint-eval-architect").includes("m365-agent-evaluator"));
  assert.deepEqual(confusableSlugsFor("not-a-skill"), []);
});
