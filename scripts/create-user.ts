#!/usr/bin/env tsx
/**
 * Creates or updates a console user and ensures they own a workspace.
 * Usage: npm run user:create -- --email you@example.ch --password "..." --name "Your Name" [--role admin]
 */
import { parseArgs } from "node:util";
import { loadScriptEnv } from "./_env";

loadScriptEnv();

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      password: { type: "string" },
      name: { type: "string", default: "SkillDesk User" },
      role: { type: "string", default: "member" },
    },
  });
  const email = values.email?.trim().toLowerCase();
  const password = values.password;
  if (!email || !email.includes("@")) throw new Error("--email is missing or invalid.");
  if (!password || password.length < 10) throw new Error("--password is missing or shorter than 10 characters.");
  const role = values.role === "admin" ? "admin" : "member";
  const { client, db } = await import("../src/lib/db");
  const { users, workspaces, workspaceMembers } = await import("../src/lib/schema");
  const { eq } = await import("drizzle-orm");
  const { hashPassword } = await import("../src/lib/password");
  try {
    const [user] = await db
      .insert(users)
      .values({ email, name: values.name ?? "SkillDesk User", passwordHash: hashPassword(password), role })
      .onConflictDoUpdate({ target: users.email, set: { name: values.name ?? "SkillDesk User", passwordHash: hashPassword(password), role } })
      .returning({ id: users.id, email: users.email, role: users.role });
    const existing = await db.query.workspaceMembers.findFirst({ where: eq(workspaceMembers.userId, user.id) });
    if (!existing) {
      const isPlatform = role === "admin";
      const slug = `${email.split("@")[0].replace(/[^a-z0-9]+/g, "-")}-${Math.random().toString(36).slice(2, 6)}`;
      const [workspace] = await db
        .insert(workspaces)
        .values({
          name: isPlatform ? "SkillDesk" : `${values.name ?? "Personal"}'s workspace`,
          slug,
          plan: isPlatform ? "team" : "free",
          isPlatform,
          ownerId: user.id,
          monthlyRouteLimit: isPlatform ? 100000 : 1000,
          maxApiKeys: isPlatform ? 25 : 3,
        })
        .returning();
      await db.insert(workspaceMembers).values({ workspaceId: workspace.id, userId: user.id, role: "owner" });
    }
    console.log(`User ready: ${user.email} (${user.role})`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("User creation failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
