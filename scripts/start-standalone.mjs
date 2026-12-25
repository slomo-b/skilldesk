#!/usr/bin/env node
/**
 * Starts the Next.js standalone production server locally, mirroring the
 * Docker runtime: static assets, content catalog and migrations are placed
 * next to .next/standalone/server.js before it is spawned.
 */
import { spawn } from "node:child_process";
import { cpSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalone = path.join(root, ".next", "standalone");

if (!existsSync(path.join(standalone, "server.js"))) {
  console.error("No standalone build found. Run `npm run build` first.");
  process.exit(1);
}

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed);
    if (!match || process.env[match[1]] !== undefined) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}
// Local convenience: the standalone server would otherwise only look next to server.js.
loadEnvFile(path.join(root, ".env.local"));
loadEnvFile(path.join(root, ".env"));

function copyIfExists(from, to) {
  const source = path.join(root, from);
  if (!existsSync(source)) return;
  cpSync(source, path.join(standalone, to), { recursive: true, force: true });
}

copyIfExists(".next/static", ".next/static");
copyIfExists("public", "public");
copyIfExists("content", "content");
copyIfExists("catalog", "catalog");
copyIfExists("drizzle", "drizzle");
copyIfExists("models", "models");

const child = spawn(process.execPath, ["server.js"], {
  cwd: standalone,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: process.env.PORT || "3000",
    HOSTNAME: process.env.HOSTNAME || "0.0.0.0",
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 0));
