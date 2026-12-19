#!/usr/bin/env node
/**
 * Dependency-light migration runner for local development and the production
 * container. Applies every drizzle/*.sql file exactly once, tracked in
 * `_skilldesk_migrations`, guarded by a Postgres advisory lock.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  const content = readFileSync(file, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    let value = rawValue.trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

export async function runMigrations(options = {}) {
  if (!options.envLoaded) {
    loadEnvFile(path.join(root, ".env.local"));
    loadEnvFile(path.join(root, ".env"));
  }
  const databaseUrl = options.databaseUrl ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL ist nicht gesetzt.");
  }
  const migrationsDir = options.migrationsDir ?? path.join(root, "drizzle");
  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    await sql`SELECT pg_advisory_lock(hashtext('skilldesk_migrations'))`;
    await sql`
      CREATE TABLE IF NOT EXISTS _skilldesk_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `;
    const appliedRows = await sql`SELECT name FROM _skilldesk_migrations`;
    const applied = new Set(appliedRows.map((row) => row.name));
    const freshlyApplied = [];
    for (const file of files) {
      if (applied.has(file)) continue;
      const statements = readFileSync(path.join(migrationsDir, file), "utf8")
        .split("--> statement-breakpoint")
        .map((statement) => statement.trim())
        .filter(Boolean);
      await sql.begin(async (tx) => {
        for (const statement of statements) {
          await tx.unsafe(statement);
        }
        await tx`INSERT INTO _skilldesk_migrations (name) VALUES (${file})`;
      });
      freshlyApplied.push(file);
    }
    return { applied: freshlyApplied, total: files.length };
  } finally {
    try {
      await sql`SELECT pg_advisory_unlock(hashtext('skilldesk_migrations'))`;
    } catch {
      // connection may already be closed
    }
    await sql.end({ timeout: 5 });
  }
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  runMigrations()
    .then((result) => {
      if (result.applied.length === 0) {
        console.log(`Datenbank ist aktuell (${result.total} Migrationen).`);
      } else {
        console.log(`Migrationen angewandt: ${result.applied.join(", ")}`);
      }
    })
    .catch((error) => {
      console.error("Migration fehlgeschlagen:", error?.message ?? error);
      process.exit(1);
    });
}
