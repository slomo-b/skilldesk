"use server";

import { revalidatePath } from "next/cache";

import { createApiKey, isApiScope, listApiKeys, revokeApiKey } from "@/lib/api-keys";
import { requireWorkspace, getWorkspaceUsage } from "@/lib/workspaces";

export interface CreateKeyState {
  ok?: boolean;
  error?: string;
  secret?: string;
  name?: string;
  prefix?: string;
  scopes?: string[];
  rateLimit?: number;
}

const PLATFORM_SCOPES = new Set(["ingest", "manage"]);

export async function createKeyAction(_prev: CreateKeyState, formData: FormData): Promise<CreateKeyState> {
  const { user, workspace } = await requireWorkspace();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter a name with at least 2 characters." };
  if (name.length > 60) return { error: "The name must be 60 characters or fewer." };
  const rawScopes = formData.getAll("scopes").map(String);
  const requested = rawScopes.filter(isApiScope);
  const scopes = requested.filter((scope) => user.role === "admin" || !PLATFORM_SCOPES.has(scope));
  if (scopes.length === 0) return { error: "Select at least one scope." };
  if (requested.length !== scopes.length) {
    return { error: "The ingest and manage scopes are reserved for platform admin keys." };
  }
  const rateRaw = Number(formData.get("rateLimitPerMin") ?? 240);
  const rateLimitPerMin = Number.isFinite(rateRaw) ? Math.min(2000, Math.max(10, Math.trunc(rateRaw))) : 240;

  const [usage, existing] = await Promise.all([getWorkspaceUsage(workspace.id), listApiKeys(workspace.id)]);
  const activeCount = existing.filter((key) => !key.revokedAt).length;
  if (activeCount >= usage.apiKeysLimit) {
    return { error: `This workspace already has ${usage.apiKeysLimit} active API keys (${usage.planName} plan limit). Revoke one first.` };
  }

  try {
    const created = await createApiKey({
      name,
      scopes,
      workspaceId: workspace.id,
      rateLimitPerMin,
      createdBy: user.id,
      audit: true,
    });
    revalidatePath("/console/keys");
    revalidatePath("/console");
    return {
      ok: true,
      secret: created.secret,
      name: created.key.name,
      prefix: created.key.keyPrefix,
      scopes: created.key.scopes,
      rateLimit: created.key.rateLimitPerMin,
    };
  } catch (error) {
    console.error("create api key failed", error instanceof Error ? error.message : error);
    return { error: "The API key could not be created." };
  }
}

export async function revokeKeyAction(formData: FormData): Promise<void> {
  const { user, workspace } = await requireWorkspace();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  await revokeApiKey(id, user.id, workspace.id);
  revalidatePath("/console/keys");
  revalidatePath("/console");
}
