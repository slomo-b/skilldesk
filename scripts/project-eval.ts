#!/usr/bin/env tsx
/**
 * Project-level evaluation runner: verifies that project fixtures are broken
 * before the reference solution and fixed afterwards, then checks which skill
 * the router selects for each project task.
 *
 * Usage:
 *   npx tsx scripts/project-eval.ts [--project <slug>] [--no-route] [--json]
 *                                   [--out evals/reports/projects.json]
 *                                   [--markdown evals/reports/projects.md]
 */
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { loadScriptEnv } from "./_env";

loadScriptEnv();

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const projectsDir = path.join(root, "evals", "projects");

interface ProjectTask {
  id: string;
  task: string;
  context?: string;
  filters?: Record<string, unknown>;
  expectedSlugs?: string[];
  expectNoMatch?: boolean;
  verifier: string;
  solution?: string;
  baselineExpect?: "fail" | "pass";
}

interface ProjectConfig {
  id: string;
  title: string;
  domain?: string;
  taskTypes?: string[];
  runtime?: string;
  setup?: string;
  tasks: ProjectTask[];
}

interface ProjectResultRow {
  project: string;
  taskId: string;
  verifier: string;
  baselineFailed: boolean;
  solutionPassed: boolean;
  routeDecision: string | null;
  topSlug: string | null;
  expectedSlugs: string[];
  routePass: boolean | null;
  confidence: number | null;
  error?: string;
}

function parseArgs(): Record<string, string | boolean> {
  const flags: Record<string, string | boolean> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eq = token.indexOf("=");
    const name = eq >= 0 ? token.slice(2, eq) : token.slice(2);
    if (eq >= 0) flags[name] = token.slice(eq + 1);
    else if (argv[i + 1] && !argv[i + 1].startsWith("--")) {
      flags[name] = argv[i + 1];
      i += 1;
    } else flags[name] = true;
  }
  return flags;
}

function runCommand(command: string, cwd: string, repoDir: string): { ok: boolean; output: string } {
  try {
    const output = execSync(command, {
      cwd,
      env: { ...process.env, REPO_DIR: repoDir },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 60_000,
      encoding: "utf8",
    });
    return { ok: true, output: String(output) };
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string; message?: string };
    return { ok: false, output: `${err.stdout ?? ""}${err.stderr ?? ""}${err.message ?? ""}`.trim() };
  }
}

function loadProjects(filter?: string): Array<{ dir: string; config: ProjectConfig }> {
  if (!readdirSync(projectsDir)) return [];
  return readdirSync(projectsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const dir = path.join(projectsDir, entry.name);
      const configPath = path.join(dir, "project.yaml");
      const config = YAML.parse(readFileSync(configPath, "utf8")) as ProjectConfig;
      return { dir, config };
    })
    .filter((project) => !filter || project.config.id === filter)
    .sort((a, b) => a.config.id.localeCompare(b.config.id));
}

async function main(): Promise<void> {
  const flags = parseArgs();
  const projects = loadProjects(typeof flags.project === "string" ? flags.project : undefined);
  if (projects.length === 0) throw new Error("No matching project fixtures found under evals/projects.");
  const routeEnabled = flags["no-route"] !== true;
  let routeTask: typeof import("../src/lib/routing").routeTask | null = null;
  let client: typeof import("../src/lib/db").client | null = null;
  let activeModelVersion: string | null = null;
  if (routeEnabled) {
    const db = await import("../src/lib/db");
    const routing = await import("../src/lib/routing");
    const store = await import("../src/lib/model/store");
    routeTask = routing.routeTask;
    client = db.client;
    const active = await store.getActiveModel();
    activeModelVersion = active?.row.version ?? null;
  }

  const rows: ProjectResultRow[] = [];
  try {
    for (const { dir, config } of projects) {
      for (const task of config.tasks) {
        const tmp = mkdtempSync(path.join(tmpdir(), `skilldesk-proj-${config.id}-`));
        const repoDir = path.join(tmp, "repo");
        const rowBase = {
          project: config.id,
          taskId: task.id,
          verifier: task.verifier,
          expectedSlugs: task.expectedSlugs ?? [],
        };
        try {
          cpSync(path.join(dir, "repo"), repoDir, { recursive: true });
          if (task.verifier.split(" ")[0] === "node" || task.verifier.startsWith("python3")) {
            cpSync(path.join(dir, "verifier"), path.join(tmp, "verifier"), { recursive: true });
          } else {
            cpSync(path.join(dir, "verifier"), path.join(tmp, "verifier"), { recursive: true });
          }
          if (task.solution) cpSync(path.join(dir, "solution"), path.join(tmp, "solution"), { recursive: true });
          if (config.setup) runCommand(config.setup, tmp, repoDir);

          const baseline = runCommand(task.verifier, tmp, repoDir);
          const expectBaseline = task.baselineExpect ?? "fail";
          const baselineFailed = expectBaseline === "fail" ? !baseline.ok : baseline.ok;

          let solutionPassed = true;
          if (task.solution) {
            const applied = runCommand(task.solution, tmp, repoDir);
            if (!applied.ok) solutionPassed = false;
            else {
              const verify = runCommand(task.verifier, tmp, repoDir);
              solutionPassed = verify.ok;
            }
          }

          let routeDecision: string | null = null;
          let topSlug: string | null = null;
          let confidence: number | null = null;
          let routePass: boolean | null = null;
          if (routeEnabled && routeTask) {
            const route = await routeTask({
              task: task.task,
              ...(task.context ? { context: task.context } : {}),
              ...(task.filters ? { filters: task.filters as Record<string, unknown> } : {}),
              topK: 5,
              includeContent: false,
              persist: false,
              source: "api",
            });
            const ranked = route.skill
              ? [route.skill.slug, ...route.alternatives.map((alt) => alt.slug)]
              : route.alternatives.map((alt) => alt.slug);
            routeDecision = route.decision;
            topSlug = ranked[0] ?? null;
            confidence = route.confidence;
            if (task.expectNoMatch) routePass = route.decision === "no_match";
            else routePass = Boolean(topSlug && (task.expectedSlugs ?? []).includes(topSlug));
          }

          rows.push({
            ...rowBase,
            baselineFailed,
            solutionPassed,
            routeDecision,
            topSlug,
            routePass,
            confidence,
          });
        } catch (error) {
          rows.push({
            ...rowBase,
            baselineFailed: false,
            solutionPassed: false,
            routeDecision: null,
            topSlug: null,
            routePass: routeEnabled ? false : null,
            confidence: null,
            error: error instanceof Error ? error.message : String(error),
          });
        } finally {
          if (flags.keep !== true) rmSync(tmp, { recursive: true, force: true });
        }
      }
    }
  } finally {
    if (client) await client.end({ timeout: 5 });
  }

  const total = rows.length;
  const baselineOk = rows.filter((row) => row.baselineFailed).length;
  const solutionOk = rows.filter((row) => row.solutionPassed).length;
  const routed = rows.filter((row) => row.routePass !== null);
  const routeOk = routed.filter((row) => row.routePass === true).length;
  const errors = rows.filter((row) => row.error).length;
  const routeThreshold = typeof flags["route-threshold"] === "string" ? Number(flags["route-threshold"]) : 1;
  // Route checks are informational unless --require-route is passed: with only a handful of
  // project tasks they are noisy, while routing quality is covered by the eval suites.
  const routeEnforced = routeEnabled && flags["require-route"] === true;
  const routeRate = routed.length ? routeOk / routed.length : 1;
  const passed =
    errors === 0 &&
    baselineOk === total &&
    solutionOk === total &&
    (!routeEnforced || routeRate >= routeThreshold - 1e-9);

  const report = {
    generatedAt: new Date().toISOString(),
    routeEnabled,
    summary: {
      projects: projects.length,
      tasks: total,
      baselineVerifierFailures: `${baselineOk}/${total}`,
      solutionVerifierPasses: `${solutionOk}/${total}`,
      routeTop1: routed.length ? `${routeOk}/${routed.length}` : "disabled",
      routeTop1Rate: routed.length ? routeOk / routed.length : null,
      routeEnforced,
      routeThreshold,
      activeModelVersion,
      errors,
      passed,
    },
    rows,
  };

  if (typeof flags.out === "string") {
    mkdirSync(path.dirname(path.resolve(flags.out)), { recursive: true });
    writeFileSync(path.resolve(flags.out), JSON.stringify(report, null, 2));
    console.log(`Saved ${flags.out}`);
  }
  if (typeof flags.markdown === "string") {
    const lines: string[] = [];
    lines.push("# SkillDesk project evaluation");
    lines.push("");
    lines.push(`Generated: ${report.generatedAt} · routing: ${routeEnabled ? "enabled" : "disabled"}`);
    lines.push("");
    lines.push("| Project | Task | Baseline fails | Solution passes | Route top-1 | Decision | Top skill | Expected |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const row of rows) {
      lines.push(
        `| ${row.project} | ${row.taskId} | ${row.baselineFailed ? "yes" : "NO"} | ${row.solutionPassed ? "yes" : "NO"} | ${
          row.routePass === null ? "—" : row.routePass ? "yes" : "NO"
        } | ${row.routeDecision ?? "—"} | ${row.topSlug ?? "—"} | ${row.expectedSlugs.join(", ") || "no-match"} |`,
      );
    }
    lines.push("");
    if (errors > 0) {
      lines.push("## Errors");
      lines.push("");
      for (const row of rows.filter((item) => item.error)) lines.push(`- ${row.project}/${row.taskId}: ${row.error}`);
      lines.push("");
    }
    mkdirSync(path.dirname(path.resolve(flags.markdown)), { recursive: true });
    writeFileSync(path.resolve(flags.markdown), lines.join("\n"));
    console.log(`Saved ${flags.markdown}`);
  }

  if (flags.json === true || flags.out === undefined) {
    console.log(JSON.stringify(report.summary, null, 2));
  } else {
    console.log(`Projects ${projects.length} · tasks ${total}`);
    console.log(`  baseline verifiers fail: ${baselineOk}/${total}`);
    console.log(`  solution verifiers pass: ${solutionOk}/${total}`);
    console.log(
      `  route top-1: ${routed.length ? `${routeOk}/${routed.length}` : "disabled"}${routeEnforced ? ` (enforced >= ${Math.round(routeThreshold * 100)}% · model ${activeModelVersion ?? "retrieval"})` : ` (informational · model ${activeModelVersion ?? "retrieval fallback"})`}`,
    );
    for (const row of rows) {
      if (row.error) console.error(`  ! ${row.project}/${row.taskId}: ${row.error}`);
      else if (!row.baselineFailed || !row.solutionPassed || (routeEnforced && row.routePass === false)) {
        console.error(
          `  ✗ ${row.project}/${row.taskId}: baselineFailed=${row.baselineFailed} solutionPassed=${row.solutionPassed} routePass=${row.routePass} top=${row.topSlug} expected=${row.expectedSlugs.join(",")}`,
        );
      }
    }
    console.log(passed ? "Project evaluation passed." : "Project evaluation FAILED.");
  }
  process.exitCode = passed || flags["no-fail"] === true ? 0 : 1;
}

main().catch((error) => {
  console.error("Project evaluation failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
