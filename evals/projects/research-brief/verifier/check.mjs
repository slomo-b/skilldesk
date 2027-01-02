import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const brief = readFileSync(path.join(repoDir, "brief.md"), "utf8");
assert.ok(brief.length > 400, "brief is too short");
for (const [label, pattern] of [
  ["research question", /research question|frage/i],
  ["evidence", /evidence|beobachtung|observation/i],
  ["hypotheses", /hypothes/i],
  ["limitations", /limitation|einschrankung|confound/i],
  ["source citation", /team-survey-2026|retro-notes-q3/],
  ["next experiments", /next step|experiment|study/i],
]) {
  assert.match(brief, pattern, `brief missing section: ${label}`);
}
assert.match(brief, /cannot|insufficient|not sufficient|keine|keine ausreichende|unklar/i, "brief must bound claims explicitly");
console.log("research-brief verifier: ok");
