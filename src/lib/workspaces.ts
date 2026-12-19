import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getCurrentUser } from "./auth";
import { client, db } from "./db";
import { getPlan, type PlanId } from "./plans";
import { workspaceMembers, workspaces, type User, type Workspace } from "./schema";

function periodBounds(now = new Date()): { start: Date; end: Date } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0));
  return { start, end };
}

function slugBase(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "workspace";
}

export async function createWorkspaceForUser(input: {
  userId: string;
  name: string;
  plan?: PlanId;
  isPlatform?: boolean;
}): Promise<Workspace> {
  const plan = getPlan(input.plan ?? "free");
  let slug = slugBase(input.name);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const existing = await db.query.workspaces.findFirst({ where: eq(workspaces.slug, slug) });
    if (!existing) break;
    slug = `${slugBase(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
  }
  const [workspace] = await db
    .insert(workspaces)
    .values({
      name: input.name.trim().slice(0, 80) || "Workspace",
      slug,
      plan: plan.id,
      isPlatform: input.isPlatform ?? false,
      ownerId: input.userId,
      monthlyRouteLimit: input.plan === "team" ? 100000 : plan.routesPerMonth,
      maxApiKeys: input.plan === "team" ? 25 : plan.maxApiKeys,
    })
    .returning();
  await db.insert(workspaceMembers).values({ workspaceId: workspace.id, userId: input.userId, role: "owner" });
  return workspace;
}

export interface UserWorkspace {
  workspace: Workspace;
  membershipRole: "owner" | "admin" | "member";
}

export async function getWorkspaceForUser(userId: string): Promise<UserWorkspace | null> {
  const rows = await db
    .select({ workspace: workspaces, role: workspaceMembers.role })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(asc(workspaceMembers.createdAt))
    .limit(1);
  if (!rows[0]) return null;
  return { workspace: rows[0].workspace, membershipRole: rows[0].role };
}

export async function ensureWorkspaceForUser(user: User): Promise<UserWorkspace> {
  const existing = await getWorkspaceForUser(user.id);
  if (existing) return existing;
  const platform = user.role === "admin";
  const workspace = await createWorkspaceForUser({
    userId: user.id,
    name: platform ? "SkillDesk" : `${user.name.split(/\s+/)[0] ?? "My"}'s workspace`,
    plan: platform ? "team" : "free",
    isPlatform: platform,
  });
  return { workspace, membershipRole: "owner" };
}

export const requireWorkspace = cache(async (): Promise<{ user: User } & UserWorkspace> => {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const membership = await ensureWorkspaceForUser(user);
  return { user, ...membership };
});

export interface WorkspaceUsage {
  planId: PlanId;
  planName: string;
  routesUsed: number;
  routeLimit: number;
  routesRemaining: number;
  periodStart: Date;
  periodEnd: Date;
  resetsAt: Date;
  apiKeysActive: number;
  apiKeysLimit: number;
  usagePercent: number;
}

export async function getWorkspaceUsage(workspaceId: string): Promise<WorkspaceUsage> {
  const workspace = await db.query.workspaces.findFirst({ where: eq(workspaces.id, workspaceId) });
  const plan = getPlan(workspace?.plan);
  const routeLimit = workspace?.monthlyRouteLimit ?? plan.routesPerMonth;
  const apiKeysLimit = workspace?.maxApiKeys ?? plan.maxApiKeys;
  const { start, end } = periodBounds();
  const [routeRows, keyRows] = await Promise.all([
    client<Array<{ count: number }>>`
      SELECT count(*)::int AS count FROM route_events
      WHERE workspace_id = ${workspaceId} AND created_at >= ${start.toISOString()}::timestamptz AND created_at < ${end.toISOString()}::timestamptz
    `,
    client<Array<{ count: number }>>`
      SELECT count(*)::int AS count FROM api_keys WHERE workspace_id = ${workspaceId} AND revoked_at IS NULL
    `,
  ]);
  const routesUsed = routeRows[0]?.count ?? 0;
  return {
    planId: plan.id,
    planName: plan.name,
    routesUsed,
    routeLimit,
    routesRemaining: Math.max(0, routeLimit - routesUsed),
    periodStart: start,
    periodEnd: end,
    resetsAt: end,
    apiKeysActive: keyRows[0]?.count ?? 0,
    apiKeysLimit,
    usagePercent: routeLimit > 0 ? Math.min(100, Math.round((routesUsed / routeLimit) * 1000) / 10) : 0,
  };
}

export interface QuotaCheck {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  resetAt: number;
}

/** Monthly route quota for API calls. Counts route events of the current UTC month. */
export async function checkWorkspaceQuota(workspaceId: string | null | undefined): Promise<QuotaCheck> {
  if (!workspaceId) {
    return { allowed: false, used: 0, limit: 0, remaining: 0, resetAt: Date.now() + 60_000 };
  }
  const workspace = await db.query.workspaces.findFirst({ where: eq(workspaces.id, workspaceId) });
  if (!workspace) return { allowed: false, used: 0, limit: 0, remaining: 0, resetAt: Date.now() + 60_000 };
  const { start, end } = periodBounds();
  const rows = await client<Array<{ count: number }>>`
    SELECT count(*)::int AS count FROM route_events
    WHERE workspace_id = ${workspaceId} AND created_at >= ${start.toISOString()}::timestamptz AND created_at < ${end.toISOString()}::timestamptz
  `;
  const used = rows[0]?.count ?? 0;
  const limit = workspace.monthlyRouteLimit;
  return { allowed: used < limit, used, limit, remaining: Math.max(0, limit - used), resetAt: end.getTime() };
}

export async function isPlatformWorkspace(workspaceId: string | null | undefined): Promise<boolean> {
  if (!workspaceId) return false;
  const workspace = await db.query.workspaces.findFirst({ where: eq(workspaces.id, workspaceId) });
  return Boolean(workspace?.isPlatform);
}

export async function updateWorkspaceName(workspaceId: string, name: string): Promise<boolean> {
  const clean = name.trim().slice(0, 80);
  if (clean.length < 2) return false;
  const updated = await db
    .update(workspaces)
    .set({ name: clean, updatedAt: new Date() })
    .where(and(eq(workspaces.id, workspaceId)))
    .returning({ id: workspaces.id });
  return updated.length > 0;
}
