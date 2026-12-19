"use server";

import { revalidatePath } from "next/cache";

import { createApiKey, isApiScope, revokeApiKey } from "@/lib/api-keys";
import { requireAdmin } from "@/lib/auth";

export interface CreateKeyState {
  ok?: boolean;
  error?: string;
  secret?: string;
  name?: string;
  prefix?: string;
  scopes?: string[];
  rateLimit?: number;
}

export async function createKeyAction(_prev: CreateKeyState, formData: FormData): Promise<CreateKeyState> {
  const user = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Bitte einen Namen mit mindestens 2 Zeichen angeben." };
  if (name.length > 60) return { error: "Der Name darf maximal 60 Zeichen lang sein." };
  const rawScopes = formData.getAll("scopes").map(String);
  const scopes = rawScopes.filter(isApiScope);
  if (scopes.length === 0) return { error: "Bitte mindestens einen Scope auswählen." };
  const rateRaw = Number(formData.get("rateLimitPerMin") ?? 240);
  const rateLimitPerMin = Number.isFinite(rateRaw) ? Math.min(2000, Math.max(10, Math.trunc(rateRaw))) : 240;
  try {
    const created = await createApiKey({ name, scopes, rateLimitPerMin, createdBy: user.id, audit: true });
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
    return { error: "Der API-Key konnte nicht erstellt werden." };
  }
}

export async function revokeKeyAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  await revokeApiKey(id, user.id);
  revalidatePath("/console/keys");
}
