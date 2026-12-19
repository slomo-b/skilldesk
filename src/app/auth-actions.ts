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
import { createWorkspaceForUser } from "@/lib/workspaces";

export interface AuthFormState {
  error?: string;
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || headerList.get("x-real-ip") || "local";
  const limiterKey = `${ip}:${email}`;
  const limiter = checkLoginRateLimit(limiterKey);
  if (!limiter.allowed) {
    return { error: `Too many failed attempts. Try again in ${Math.ceil(limiter.retryAfterSeconds / 60)} minutes.` };
  }
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    recordLoginFailure(limiterKey);
    return { error: "Incorrect email or password." };
  }
  clearLoginFailures(limiterKey);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user);
  redirect("/console");
}

export async function setupAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const state = await getSetupState();
  if (state.hasUsers) return { error: "Setup is already complete. Please sign in." };
  if (!state.modeEnabled) return { error: "Setup mode is disabled. Create the admin user from the CLI." };
  if (!state.open) return { error: "The setup window has expired. Create the admin user from the CLI." };

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (name.length < 2) return { error: "Enter a name with at least 2 characters." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 10) return { error: "The password must be at least 10 characters long." };
  if (password !== confirm) return { error: "The passwords do not match." };

  let user;
  try {
    const inserted = await db
      .insert(users)
      .values({ email, name, passwordHash: hashPassword(password), role: "admin", lastLoginAt: new Date() })
      .returning();
    user = inserted[0];
  } catch {
    return { error: "Setup could not be completed. Does an account already exist?" };
  }
  await createWorkspaceForUser({ userId: user.id, name: "SkillDesk", plan: "team", isPlatform: true });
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

export async function signupAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (process.env.SIGNUP_ENABLED === "false") {
    return { error: "Self-serve signup is currently disabled. Please contact us for access." };
  }
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const workspaceName = String(formData.get("workspace") ?? "").trim() || "My workspace";

  if (name.length < 2) return { error: "Enter your name (at least 2 characters)." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 10) return { error: "Choose a password with at least 10 characters." };
  if (workspaceName.length > 80) return { error: "The workspace name must be 80 characters or fewer." };

  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (existing) return { error: "An account with this email already exists. Try signing in instead." };

  let user;
  try {
    const inserted = await db
      .insert(users)
      .values({ email, name, passwordHash: hashPassword(password), role: "member", lastLoginAt: new Date() })
      .returning();
    user = inserted[0];
  } catch {
    return { error: "The account could not be created. Please try again." };
  }
  await createWorkspaceForUser({ userId: user.id, name: workspaceName, plan: "free", isPlatform: false });
  await db.insert(auditLogs).values({
    userId: user.id,
    action: "account.signup",
    entity: "user",
    entityId: user.id,
    metadata: { email: user.email, workspace: workspaceName },
  });
  await createSession(user);
  redirect("/console");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
