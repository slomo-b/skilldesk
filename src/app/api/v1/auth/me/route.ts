import { eq } from "drizzle-orm";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { db } from "@/lib/db";
import { apiError, apiJson } from "@/lib/http";
import { workspaces } from "@/lib/schema";

export const dynamic = "force-dynamic";

/** Lightweight key introspection used by `skilldesk auth` to verify a pasted API key. */
export async function GET(request: Request) {
  const auth = await authenticateApiKey(request);
  if (!auth.ok) return auth.response;
  const limit = await checkRateLimit(`auth-me:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limit.allowed) {
    return apiError(429, "rate_limited", "Rate limit reached. Retry later.", { retryAfterSeconds: limit.retryAfterSeconds });
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  const workspace = auth.key.workspaceId
    ? await db.query.workspaces.findFirst({ where: eq(workspaces.id, auth.key.workspaceId) })
    : null;
  if (!workspace) return apiError(403, "workspace_missing", "This API key is not attached to a workspace.");

  return apiJson(
    {
      ok: true,
      key: {
        name: auth.key.name,
        prefix: auth.key.keyPrefix,
        scopes: auth.key.scopes,
        rateLimitPerMin: auth.key.rateLimitPerMin,
      },
      workspace: {
        name: workspace.name,
        slug: workspace.slug,
        plan: workspace.plan,
      },
    },
    { headers: rateLimitHeaders(limit) },
  );
}
