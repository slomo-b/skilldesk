#!/usr/bin/env tsx
/**
 * Creates an API key and prints the secret exactly once.
 * Usage: npm run key:create -- --name "Ops" --scopes route,search,read,ingest,manage
 */
import { parseArgs } from "node:util";
import { loadScriptEnv } from "./_env";

loadScriptEnv();

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      name: { type: "string", default: "CLI Key" },
      scopes: { type: "string", default: "route,search,read" },
      rate: { type: "string", default: "240" },
    },
  });
  const { client } = await import("../src/lib/db");
  const { createApiKey } = await import("../src/lib/api-keys");
  try {
    const scopes = String(values.scopes).split(",").map((s) => s.trim()).filter(Boolean);
    const created = await createApiKey({
      name: String(values.name),
      scopes,
      rateLimitPerMin: Number(values.rate) || 240,
      audit: false,
    });
    console.log(`API-Key erstellt: ${created.key.name} [${created.key.scopes.join(", ")}]`);
    console.log(`Prefix: ${created.key.keyPrefix}`);
    console.log(`Secret: ${created.secret}`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Key-Erstellung fehlgeschlagen:", error instanceof Error ? error.message : error);
  process.exit(1);
});
