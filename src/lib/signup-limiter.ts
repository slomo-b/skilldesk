import { sha256Hex } from "./text";
import { consumeRateLimitWindow } from "./rate-limit";

const WINDOW_MS = 60 * 60 * 1000;
const DEFAULT_LIMIT = 5;

/** Shared per-IP limit for new free workspaces (email + GitHub OAuth). */
export async function consumeSignupAllowance(
  ip: string,
  limit = DEFAULT_LIMIT,
): Promise<{ allowed: boolean; retryAfterSeconds: number; remaining: number }> {
  const key = ip.trim() || "unknown";
  const result = await consumeRateLimitWindow(`signup:${sha256Hex(key)}`, limit, WINDOW_MS);
  return { allowed: result.allowed, retryAfterSeconds: result.retryAfterSeconds, remaining: result.remaining };
}
