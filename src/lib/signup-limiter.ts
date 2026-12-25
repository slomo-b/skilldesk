const WINDOW_MS = 60 * 60 * 1000;
const DEFAULT_LIMIT = 5;

interface SignupLimitEntry {
  count: number;
  resetAt: number;
}

const globalForSignupLimit = globalThis as unknown as {
  __skilldeskSignupLimits?: Map<string, SignupLimitEntry>;
};
const limits = globalForSignupLimit.__skilldeskSignupLimits ?? new Map<string, SignupLimitEntry>();
globalForSignupLimit.__skilldeskSignupLimits = limits;

/** Simple per-IP limit for new free workspaces (email + GitHub OAuth). */
export function consumeSignupAllowance(ip: string, limit = DEFAULT_LIMIT): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const key = ip.trim() || "unknown";
  const now = Date.now();
  let entry = limits.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + WINDOW_MS };
    limits.set(key, entry);
  }
  if (entry.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)), remaining: 0 };
  }
  entry.count += 1;
  if (limits.size > 5000) {
    for (const [k, v] of limits) if (v.resetAt <= now) limits.delete(k);
  }
  return { allowed: true, retryAfterSeconds: 0, remaining: Math.max(0, limit - entry.count) };
}
