import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const dockerfile = readFileSync(path.join(repoDir, "Dockerfile"), "utf8");
const lines = dockerfile.split(/\r?\n/).map((line) => line.trim());

// Pinned base image (no :latest and no bare image name)
const fromLines = lines.filter((line) => /^FROM\s+/i.test(line));
assert.ok(fromLines.length > 0, "Dockerfile needs a FROM line");
for (const line of fromLines) {
  const image = line.replace(/^FROM\s+/i, "").split(/\s+/)[0];
  assert.ok(image.includes(":"), `base image must be pinned, got ${image}`);
  assert.ok(!image.endsWith(":latest"), `base image must not use :latest, got ${image}`);
}

// Non-root user
assert.ok(lines.some((line) => /^USER\s+(?!root\b)\S+/i.test(line)), "Dockerfile must run as a non-root USER");

// Healthcheck present
assert.ok(lines.some((line) => /^HEALTHCHECK\s+/i.test(line)), "Dockerfile must define a HEALTHCHECK");

// No secrets baked into the image
assert.ok(
  !lines.some((line) => /^(ENV|ARG)\s+.*(PASSWORD|SECRET|TOKEN|API_KEY)\s*=/i.test(line)),
  "Dockerfile must not bake secrets into ENV/ARG",
);
console.log("docker-hardening verifier: ok");
