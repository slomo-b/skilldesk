import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const readme = readFileSync(path.join(repoDir, "README.md"), "utf8");
assert.ok(readme.length > 350, "README is still a placeholder");
assert.match(readme, /##\s+Install/i, "README needs an installation section");
assert.match(readme, /##\s+Usage/i, "README needs a usage section");
assert.match(readme, /slugify\(/, "README needs a usage example for slugify");
assert.match(readme, /##\s+API/i, "README needs an API section");
assert.match(readme, /npm (install|i)/i, "README should mention npm install");
console.log("docs-readme verifier: ok");
