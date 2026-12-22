#!/usr/bin/env tsx
/**
 * Local / first-run seed:
 * 1. applies migrations
 * 2. creates or updates the admin user and the platform workspace
 * 3. imports the GitHub catalog from content/catalog
 * 4. creates a demo API key (printed once) if SEED_DEMO_KEY=true
 * 5. trains and activates the decision model unless SEED_TRAIN=false
 */
import { loadScriptEnv } from "./_env";
import { runMigrations } from "./migrate.mjs";

loadScriptEnv();

async function main(): Promise<void> {
  const migrated = await runMigrations({ envLoaded: true });
  console.log(`Migrations: ${migrated.applied.length > 0 ? migrated.applied.join(", ") : "up to date"}`);

  const { db, client } = await import("../src/lib/db");
  const { users, workspaces, workspaceMembers, apiKeys } = await import("../src/lib/schema");
  const { eq } = await import("drizzle-orm");
  const { hashPassword } = await import("../src/lib/password");
  const { createApiKey, API_SCOPES } = await import("../src/lib/api-keys");
  const { importCuratedCatalog } = await import("../src/lib/skills");
  const { trainDecisionModel } = await import("../src/lib/model/trainer");

  try {
    let adminId: string | null = null;
    const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@skilldesk.local").trim().toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "skilldesk-admin-123";
    const adminName = process.env.SEED_ADMIN_NAME ?? "SkillDesk Admin";
    if (process.env.SEED_DEMO !== "false" && adminPassword.length >= 8) {
      const [admin] = await db
        .insert(users)
        .values({ email: adminEmail, name: adminName, passwordHash: hashPassword(adminPassword), role: "admin" })
        .onConflictDoUpdate({ target: users.email, set: { name: adminName, passwordHash: hashPassword(adminPassword), role: "admin" } })
        .returning({ id: users.id, email: users.email });
      adminId = admin.id;
      console.log(`Admin ready: ${admin.email}`);
    }

    // Ensure the admin owns a platform workspace.
    let workspace = adminId ? await db.query.workspaces.findFirst({ where: eq(workspaces.ownerId, adminId) }) : undefined;
    if (!workspace && adminId) {
      const [created] = await db
        .insert(workspaces)
        .values({ name: "SkillDesk", slug: "skilldesk", plan: "team", isPlatform: true, ownerId: adminId, monthlyRouteLimit: 100000, maxApiKeys: 25 })
        .returning();
      await db.insert(workspaceMembers).values({ workspaceId: created.id, userId: adminId, role: "owner" }).onConflictDoNothing();
      workspace = created;
    }
    if (workspace) console.log(`Platform workspace ready: ${workspace.name} (${workspace.slug})`);

    console.log("Importing library from content/catalog ...");
    const importStarted = performance.now();
    const result = await importCuratedCatalog({ userId: adminId, audit: true });
    console.log(
      `Library: ${result.total} skills (${result.created} new, ${result.updated} updated, ${result.unchanged} unchanged, ${result.archivedMissing} archived) in ${Math.round(performance.now() - importStarted)} ms.`,
    );
    if (result.errors.length > 0) {
      console.error(`${result.errors.length} skills failed to import:`);
      for (const err of result.errors.slice(0, 25)) console.error(`  - ${err.file}: ${err.message}`);
      throw new Error("Library import incomplete");
    }

    if (process.env.SEED_DEMO_KEY === "true" && workspace) {
      const existingDemo = await db.query.apiKeys.findFirst({ where: eq(apiKeys.name, "Demo Agent") });
      if (existingDemo) {
        console.log("Demo API key already exists (not printed again).");
      } else {
        const created = await createApiKey({
          name: "Demo Agent",
          scopes: [...API_SCOPES],
          workspaceId: workspace.id,
          rateLimitPerMin: 240,
          createdBy: adminId,
          audit: true,
        });
        console.log(`Demo API key (shown once): ${created.secret}`);
      }
    }

    if (process.env.SEED_TRAIN !== "false") {
      console.log("Training decision model (SkillRank) ...");
      let lastStage = "";
      const trained = await trainDecisionModel({
        trigger: "seed",
        onProgress: (stage) => {
          if (stage !== lastStage) {
            lastStage = stage;
            console.log(`  · ${stage}`);
          }
        },
      });
      const m = trained.metrics;
      console.log(
        `Model ${trained.version} ${trained.activated ? "active" : "rejected"}: ${trained.skillCount} classes, ${m.train.examples} training examples, ` +
          `Top-1 ${(m.validation.top1 * 100).toFixed(1)}%, Top-3 ${(m.validation.top3 * 100).toFixed(1)}%, MRR ${m.validation.mrr.toFixed(3)}, ` +
          `${(trained.durationMs / 1000).toFixed(1)}s.`,
      );
    }
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
