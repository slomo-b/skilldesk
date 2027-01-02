import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoDir = process.env.REPO_DIR || path.resolve("repo");
mkdirSync(repoDir, { recursive: true });
copyFileSync(path.join(here, "fixed", "orders.mjs"), path.join(repoDir, "orders.mjs"));
copyFileSync(path.join(here, "fixed", "orders.test.mjs"), path.join(repoDir, "orders.test.mjs"));
