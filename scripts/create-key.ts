#!/usr/bin/env tsx
/**
 * Creates a workspace API key and prints the secret exactly once.
 * Usage: npm run key:create -- --name "Ops" --scopes route,search,read,ingest,manage [--workspace skilldesk]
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
      workspace: { type: "string" },
    },
  });
  const { client, db } = await import("../src/lib/db");
  const { workspaces, workspaceMembers, users } = await import("../src/lib/schema");
  const { eq, asc } = await import("drizzle-orm");
  const { createApiKey } = await import("../src/lib/api-keys");
  try {
    let workspace;
    if (values.workspace) {
      workspace = await db.query.workspaces.findFirst({ where: eq(workspaces.slug, String(values.workspace)) });
    } else {
      workspace = await db.query.workspaces.findFirst({ where: eq(workspaces.isPlatform, true), orderBy: [asc(workspaces.createdAt)] });
    }
    if (!workspace) throw new Error("No workspace found. Run `npm run db:seed` first or pass --workspace <slug>.");
    const owner = workspace.ownerId ? await db.query.users.findFirst({ where: eq(users.id, workspace.ownerId) }) : null;
    void workspaceMembers;
    const scopes = String(values.scopes).split(",").map((s) => s.trim()).filter(Boolean);
    const created = await createApiKey({
      name: String(values.name),
      scopes,
      workspaceId: workspace.id,
      rateLimitPerMin: Number(values.rate) || 240,
      createdBy: owner?.id ?? null,
      audit: false,
    });
    console.log(`API key created: ${created.key.name} [${created.key.scopes.join(", ")}] in workspace ${workspace.slug}`);
    console.log(`Prefix: ${created.key.keyPrefix}`);
    console.log(`Secret: ${created.secret}`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Key creation failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
