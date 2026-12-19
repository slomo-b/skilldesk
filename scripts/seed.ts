#!/usr/bin/env tsx
/**
 * Local / first-run seed:
 *  1. applies migrations
 *  2. creates or updates the admin user from SEED_ADMIN_*
 *  3. imports the curated originals + GitHub catalog from content/
 *  4. creates a demo API key (printed once) if SEED_DEMO_KEY=true
 *  5. trains and activates the decision model unless SEED_TRAIN=false
 */
import { loadScriptEnv } from "./_env";
import { runMigrations } from "./migrate.mjs";

loadScriptEnv();

async function main(): Promise<void> {
  const migrated = await runMigrations({ envLoaded: true });
  console.log(`Migrationen: ${migrated.applied.length > 0 ? migrated.applied.join(", ") : "aktuell"}`);

  const { db, client } = await import("../src/lib/db");
  const { users } = await import("../src/lib/schema");
  const { hashPassword } = await import("../src/lib/password");
  const { createApiKey, DEFAULT_AGENT_SCOPES } = await import("../src/lib/api-keys");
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
        .onConflictDoUpdate({
          target: users.email,
          set: { name: adminName, passwordHash: hashPassword(adminPassword), role: "admin" },
        })
        .returning({ id: users.id, email: users.email });
      adminId = admin.id;
      console.log(`Admin bereit: ${admin.email}`);
    }

    console.log("Importiere Bibliothek aus content/ …");
    const importStarted = performance.now();
    const result = await importCuratedCatalog({ userId: adminId, audit: true });
    console.log(
      `Bibliothek: ${result.total} Skills (${result.created} neu, ${result.updated} aktualisiert, ${result.unchanged} unverändert) in ${Math.round(performance.now() - importStarted)} ms.`,
    );
    if (result.errors.length > 0) {
      console.error(`Fehler beim Import von ${result.errors.length} Skills:`);
      for (const err of result.errors.slice(0, 25)) console.error(`  - ${err.file}: ${err.message}`);
      throw new Error("Bibliotheksimport unvollständig");
    }

    if (process.env.SEED_DEMO_KEY === "true") {
      const existingKeys = await db.query.apiKeys.findMany({ limit: 5 });
      const hasDemo = existingKeys.some((key) => key.name === "Demo Agent" && !key.revokedAt);
      if (hasDemo) {
        console.log("Demo-API-Key existiert bereits (wird nicht erneut ausgegeben).");
      } else {
        const created = await createApiKey({
          name: "Demo Agent",
          scopes: [...DEFAULT_AGENT_SCOPES],
          rateLimitPerMin: 240,
          createdBy: adminId,
          audit: true,
        });
        console.log(`Demo-API-Key (einmalig sichtbar): ${created.secret}`);
      }
    }

    if (process.env.SEED_TRAIN !== "false") {
      console.log("Trainiere Decision-Modell (SkillRank) …");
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
        `Modell ${trained.version} aktiv: ${trained.skillCount} Klassen, ${m.train.examples} Trainingsbeispiele, ` +
          `Top-1 ${(m.validation.top1 * 100).toFixed(1)} %, Top-3 ${(m.validation.top3 * 100).toFixed(1)} %, MRR ${m.validation.mrr.toFixed(3)}, ` +
          `${(trained.durationMs / 1000).toFixed(1)} s.`,
      );
    }
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Seed fehlgeschlagen:", error instanceof Error ? error.message : error);
  process.exit(1);
});
