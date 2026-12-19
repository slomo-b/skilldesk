"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  checkLoginRateLimit,
  clearLoginFailures,
  createSession,
  destroySession,
  hashPassword,
  recordLoginFailure,
  verifyPassword,
} from "@/lib/auth";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/schema";
import { getSetupState } from "@/lib/setup";

export interface AuthFormState {
  error?: string;
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Bitte E-Mail und Passwort eingeben." };
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || headerList.get("x-real-ip") || "local";
  const limiterKey = `${ip}:${email}`;
  const limiter = checkLoginRateLimit(limiterKey);
  if (!limiter.allowed) {
    return { error: `Zu viele Fehlversuche. Bitte in ${Math.ceil(limiter.retryAfterSeconds / 60)} Minuten erneut versuchen.` };
  }
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    recordLoginFailure(limiterKey);
    return { error: "E-Mail oder Passwort ist falsch." };
  }
  clearLoginFailures(limiterKey);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user);
  redirect("/console");
}

export async function setupAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const state = await getSetupState();
  if (state.hasUsers) return { error: "Die Einrichtung ist bereits abgeschlossen. Bitte einloggen." };
  if (!state.modeEnabled) return { error: "Der Setup-Modus ist deaktiviert. Bitte Admin per CLI anlegen." };
  if (!state.open) return { error: "Das Setup-Fenster ist abgelaufen. Bitte Admin per CLI anlegen." };

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (name.length < 2) return { error: "Bitte einen Namen mit mindestens 2 Zeichen eingeben." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Bitte eine gültige E-Mail-Adresse eingeben." };
  if (password.length < 10) return { error: "Das Passwort muss mindestens 10 Zeichen lang sein." };
  if (password !== confirm) return { error: "Die Passwörter stimmen nicht überein." };

  let user;
  try {
    const inserted = await db
      .insert(users)
      .values({ email, name, passwordHash: hashPassword(password), role: "admin", lastLoginAt: new Date() })
      .returning();
    user = inserted[0];
  } catch {
    return { error: "Die Einrichtung konnte nicht abgeschlossen werden. Existiert bereits ein Konto?" };
  }
  await db.insert(auditLogs).values({
    userId: user.id,
    action: "setup.complete",
    entity: "user",
    entityId: user.id,
    metadata: { email: user.email },
  });
  await createSession(user);
  redirect("/console");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
