#!/usr/bin/env node
/**
 * Production server entrypoint for the standalone Next.js build.
 *
 * Runs N worker processes (Node cluster) sharing one listening socket, so a
 * single container can use multiple CPU cores. Each worker has its own Node
 * heap, prepared-skill cache and Postgres pool; rate limits and monthly
 * budgets are shared through Postgres. Set WEB_CONCURRENCY to override the
 * worker count (default: min(2, availableParallelism); each worker holds
 * a prepared-skill cache and an embedding model, so 2 keeps CPU headroom and
 * stays safely inside the 2 GB container limit).
 */
import cluster from "node:cluster";
import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const serverEntry = path.join(root, "server.js");
if (!existsSync(serverEntry)) {
  console.error(`Server entry not found at ${serverEntry}. Run \`npm run build\` first.`);
  process.exit(1);
}

const raw = process.env.WEB_CONCURRENCY;
const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
const defaultWorkers = Math.min(2, Math.max(1, availableParallelism()));
const workerCount = Number.isFinite(parsed) && parsed > 0 ? Math.min(16, parsed) : defaultWorkers;

if (workerCount === 1) {
  await import(pathToFileURL(serverEntry).href);
} else {
  cluster.schedulingPolicy = cluster.SCHED_RR;
  cluster.setupPrimary({ exec: serverEntry, execArgv: [], args: [], stdio: "inherit" });

  let shuttingDown = false;
  for (let i = 0; i < workerCount; i += 1) cluster.fork();

  cluster.on("online", (worker) => {
    console.log(`[server] worker ${worker.process.pid} online (${workerCount} workers)`);
  });

  // Actively prewarm every worker (compiled decision model + prepared skill
  // index) once the first worker accepts connections, so the first real user
  // request does not pay the cold-start cost. /api/health triggers the warm in
  // the background on whichever worker handles the connection.
  const port = process.env.PORT || "3000";
  void (async () => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/health`);
        if (res.ok) break;
      } catch {
        // port not listening yet
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    for (let i = 0; i < workerCount * 3; i += 1) {
      try {
        await fetch(`http://127.0.0.1:${port}/api/health`);
      } catch {
        // ignore warm-up failures; real requests still warm lazily
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  })();

  cluster.on("exit", (worker, code, signal) => {
    if (shuttingDown) {
      if (Object.keys(cluster.workers ?? {}).length === 0) process.exit(0);
      return;
    }
    console.error(`[server] worker ${worker.process.pid} exited (${signal ?? code}); respawning`);
    cluster.fork();
  });

  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const worker of Object.values(cluster.workers ?? {})) worker?.kill(signal);
    const timer = setTimeout(() => process.exit(0), 10_000);
    timer.unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
