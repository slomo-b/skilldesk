import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const text = readFileSync(path.join(repoDir, "playbook.md"), "utf8");
assert.ok(text.length > 700, "playbook is too short");
for (const [label, pattern] of [
  ["roles", /##\s+.*Roles|Incident Commander/i],
  ["communication", /##\s+.*Communication/i],
  ["containment", /##\s+.*Containment/i],
  ["detection/triage", /triage|detection/i],
  ["post-incident review", /post-incident|retrospective/i],
  ["checklist", /- \[ \]/],
]) {
  assert.match(text, pattern, `playbook missing section: ${label}`);
}
console.log("incident-playbook verifier: ok");
