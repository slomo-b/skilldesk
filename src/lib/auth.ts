import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";

import { db } from "./db";
import { users, type User } from "./schema";

export { hashPassword, verifyPassword } from "./password";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

interface SessionPayload {
  sub: string;
  email: string;
  role: "admin" | "member";
  iat: number;
  exp: number;
}

interface LoginLimiterEntry {
  failures: number;
  resetAt: number;
}

const globalForAuth = globalThis as unknown as {
  __skilldeskLoginLimiter?: Map<string, LoginLimiterEntry>;
};
const loginLimiter = globalForAuth.__skilldeskLoginLimiter ?? new Map<string, LoginLimiterEntry>();
globalForAuth.__skilldeskLoginLimiter = loginLimiter;

function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV !== "production") return "skilldesk-local-development-secret-change-me";
  throw new Error("AUTH_SECRET is not configured");
}

export function secureCookiesEnabled(): boolean {
  if (process.env.COOKIE_SECURE) return process.env.COOKIE_SECURE === "true";
  const appUrl = process.env.APP_URL ?? "";
  if (appUrl.startsWith("https://")) return true;
  if (appUrl.startsWith("http://")) return false;
  return process.env.NODE_ENV === "production";
}

function sessionCookieName(): string {
  return secureCookiesEnabled() ? "__Host-skilldesk_session" : "skilldesk_session";
}

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function signJwt(payload: SessionPayload): string {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(payload));
  const signature = createHmac("sha256", authSecret()).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${signature}`;
}

function verifyJwt(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expected = createHmac("sha256", authSecret()).update(`${header}.${body}`).digest("base64url");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp * 1000 < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sessionCookieFor(user: Pick<User, "id" | "email" | "role">): {
  name: string;
  value: string;
  options: { httpOnly: true; sameSite: "lax"; secure: boolean; path: string; maxAge: number };
} {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  return {
    name: sessionCookieName(),
    value: signJwt(payload),
    options: {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookiesEnabled(),
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    },
  };
}

export async function createSession(user: Pick<User, "id" | "email" | "role">): Promise<void> {
  const cookie = sessionCookieFor(user);
  const store = await cookies();
  store.set(cookie.name, cookie.value, cookie.options);
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(sessionCookieName());
  // Also clear the non-prefixed cookie in case the scheme changed during an upgrade.
  store.delete("skilldesk_session");
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const store = await cookies();
  const token = store.get(sessionCookieName())?.value ?? store.get("skilldesk_session")?.value;
  if (!token) return null;
  const payload = verifyJwt(token);
  if (!payload) return null;
  const user = await db.query.users.findFirst({ where: eq(users.id, payload.sub) });
  return user ?? null;
});

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/console");
  return user;
}

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const entry = loginLimiter.get(key);
  const now = Date.now();
  if (!entry || entry.resetAt <= now) return { allowed: true, retryAfterSeconds: 0 };
  if (entry.failures < 8) return { allowed: true, retryAfterSeconds: 0 };
  return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = loginLimiter.get(key);
  if (!entry || entry.resetAt <= now) {
    loginLimiter.set(key, { failures: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    entry.failures += 1;
  }
  if (loginLimiter.size > 5000) {
    for (const [k, v] of loginLimiter) if (v.resetAt <= now) loginLimiter.delete(k);
  }
}

export function clearLoginFailures(key: string): void {
  loginLimiter.delete(key);
}

export async function countUsers(): Promise<number> {
  const rows = await db.select({ id: users.id }).from(users).limit(1);
  return rows.length;
}
