import "server-only";

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";

import { db } from "./db";
import { hashPassword } from "./password";
import { auditLogs, users, type User } from "./schema";
import { consumeSignupAllowance } from "./signup-limiter";
import { createWorkspaceForUser } from "./workspaces";

export function isGithubOAuthEnabled(): boolean {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
}

export function githubCallbackUrl(appUrl: string): string {
  return `${appUrl.replace(/\/+$/, "")}/api/auth/github/callback`;
}

export function buildGithubAuthorizeUrl(input: { clientId: string; redirectUri: string; state: string }): string {
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", input.state);
  url.searchParams.set("allow_signup", "true");
  return url.toString();
}

export async function exchangeGithubCode(input: { code: string; redirectUri: string }): Promise<string> {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("GitHub OAuth is not configured.");

  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "SkillDesk",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code: input.code,
      redirect_uri: input.redirectUri,
    }),
  });
  const data = (await response.json().catch(() => null)) as { access_token?: string; error?: string; error_description?: string } | null;
  if (!response.ok || !data?.access_token) {
    throw new Error(`GitHub token exchange failed: ${data?.error_description || data?.error || `HTTP ${response.status}`}`);
  }
  return data.access_token;
}

export interface GithubProfile {
  id: string;
  login: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

interface GithubUserResponse {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatar_url?: string | null;
}

interface GithubEmailResponse {
  email: string;
  primary: boolean;
  verified: boolean;
}

export async function fetchGithubProfile(accessToken: string): Promise<GithubProfile> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillDesk",
  };
  const userResponse = await fetch("https://api.github.com/user", { headers });
  if (!userResponse.ok) throw new Error(`GitHub profile request failed: HTTP ${userResponse.status}`);
  const githubUser = (await userResponse.json()) as GithubUserResponse;
  if (!githubUser?.id || !githubUser.login) throw new Error("GitHub profile response was incomplete.");

  let email: string | null = null;
  try {
    const emailResponse = await fetch("https://api.github.com/user/emails", { headers });
    if (emailResponse.ok) {
      const emails = (await emailResponse.json()) as GithubEmailResponse[];
      if (Array.isArray(emails)) {
        const verified = emails.filter((item) => item.verified && item.email);
        const preferred = verified.find((item) => item.primary) ?? verified[0];
        if (preferred?.email) email = preferred.email;
      }
    }
  } catch {
    // Fall back to the public profile email or GitHub's noreply address below.
  }
  if (!email && githubUser.email) email = githubUser.email;
  if (!email) email = `${githubUser.id}+${githubUser.login}@users.noreply.github.com`;

  const name = (githubUser.name ?? "").trim() || githubUser.login;
  return {
    id: String(githubUser.id),
    login: githubUser.login,
    name: name.slice(0, 80),
    email: email.trim().toLowerCase(),
    avatarUrl: githubUser.avatar_url ?? null,
  };
}

export type GithubSignInResult =
  | { ok: true; user: User }
  | { ok: false; code: "signup_disabled" | "signup_rate_limited" | "github_email_conflict" | "github_account_failed" };

export async function signInWithGithub(profile: GithubProfile, options: { signupEnabled: boolean; ip?: string }): Promise<GithubSignInResult> {
  const now = new Date();

  const existingByGithub = await db.query.users.findFirst({ where: eq(users.githubId, profile.id) });
  if (existingByGithub) {
    const [updated] = await db
      .update(users)
      .set({ githubLogin: profile.login, avatarUrl: profile.avatarUrl, lastLoginAt: now })
      .where(eq(users.id, existingByGithub.id))
      .returning();
    return { ok: true, user: updated ?? existingByGithub };
  }

  const existingByEmail = await db.query.users.findFirst({ where: eq(users.email, profile.email) });
  if (existingByEmail) {
    if (existingByEmail.githubId && existingByEmail.githubId !== profile.id) {
      return { ok: false, code: "github_email_conflict" };
    }
    const [updated] = await db
      .update(users)
      .set({ githubId: profile.id, githubLogin: profile.login, avatarUrl: profile.avatarUrl, lastLoginAt: now })
      .where(eq(users.id, existingByEmail.id))
      .returning();
    await db.insert(auditLogs).values({
      userId: updated.id,
      action: "account.github_linked",
      entity: "user",
      entityId: updated.id,
      metadata: { githubLogin: profile.login },
    });
    return { ok: true, user: updated ?? existingByEmail };
  }

  if (!options.signupEnabled) return { ok: false, code: "signup_disabled" };
  const allowance = await consumeSignupAllowance(options.ip ?? "unknown");
  if (!allowance.allowed) return { ok: false, code: "signup_rate_limited" };

  let user: User;
  try {
    const inserted = await db
      .insert(users)
      .values({
        email: profile.email,
        name: profile.name,
        passwordHash: hashPassword(randomBytes(32).toString("hex")),
        role: "member",
        githubId: profile.id,
        githubLogin: profile.login,
        avatarUrl: profile.avatarUrl,
        lastLoginAt: now,
      })
      .returning();
    user = inserted[0];
  } catch {
    const raced = await db.query.users.findFirst({ where: eq(users.githubId, profile.id) });
    if (raced) {
      const [updated] = await db
        .update(users)
        .set({ githubLogin: profile.login, avatarUrl: profile.avatarUrl, lastLoginAt: now })
        .where(eq(users.id, raced.id))
        .returning();
      return { ok: true, user: updated ?? raced };
    }
    return { ok: false, code: "github_account_failed" };
  }

  const firstName = user.name.split(/\s+/)[0] || profile.login || "My";
  await createWorkspaceForUser({ userId: user.id, name: `${firstName}'s workspace`, plan: "free", isPlatform: false });
  await db.insert(auditLogs).values({
    userId: user.id,
    action: "account.signup",
    entity: "user",
    entityId: user.id,
    metadata: { email: user.email, provider: "github", githubLogin: profile.login },
  });
  return { ok: true, user };
}
