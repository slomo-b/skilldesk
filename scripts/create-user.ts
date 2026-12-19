#!/usr/bin/env tsx
/**
 * Creates or updates a console user.
 * Usage: npm run user:create -- --email you@example.ch --password "…" --name "Your Name" [--role admin]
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
      role: { type: "string", default: "admin" },
    },
  });
  const email = values.email?.trim().toLowerCase();
  const password = values.password;
  if (!email || !email.includes("@")) throw new Error("--email fehlt oder ist ungültig.");
  if (!password || password.length < 10) throw new Error("--password fehlt oder ist kürzer als 10 Zeichen.");
  const role = values.role === "member" ? "member" : "admin";
  const { client } = await import("../src/lib/db");
  const { db } = await import("../src/lib/db");
  const { users } = await import("../src/lib/schema");
  const { hashPassword } = await import("../src/lib/password");
  try {
    const [user] = await db
      .insert(users)
      .values({ email, name: values.name ?? "SkillDesk User", passwordHash: hashPassword(password), role })
      .onConflictDoUpdate({ target: users.email, set: { name: values.name ?? "SkillDesk User", passwordHash: hashPassword(password), role } })
      .returning({ id: users.id, email: users.email, role: users.role });
    console.log(`Benutzer bereit: ${user.email} (${user.role})`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Benutzer-Erstellung fehlgeschlagen:", error instanceof Error ? error.message : error);
  process.exit(1);
});
