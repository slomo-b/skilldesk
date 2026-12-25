import { client } from "./db";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Unix epoch milliseconds when the current fixed window resets. */
  resetAt: number;
  retryAfterSeconds: number;
}

/**
 * Shared fixed-window rate limiter backed by Postgres. Every app worker/replica
 * sees the same counters, so scaling horizontally cannot multiply a workspace's
 * or key's allowance. One atomic upsert per request; rows are tiny and pruned
 * by the daily maintenance task.
 */
export async function consumeRateLimitWindow(
  bucket: string,
  limit: number,
  windowMs = 60_000,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStartMs = Math.floor(now / windowMs) * windowMs;
  const resetAt = windowStartMs + windowMs;
  const windowStart = new Date(windowStartMs).toISOString();
  const updatedAt = new Date(now).toISOString();
  const rows = await client<Array<{ count: number }>>`
    INSERT INTO rate_limit_windows (bucket, window_start, count, updated_at)
    VALUES (${bucket}, ${windowStart}::timestamptz, 1, ${updatedAt}::timestamptz)
    ON CONFLICT (bucket) DO UPDATE SET
      count = CASE
        WHEN rate_limit_windows.window_start = ${windowStart}::timestamptz THEN rate_limit_windows.count + 1
        ELSE 1
      END,
      window_start = ${windowStart}::timestamptz,
      updated_at = ${updatedAt}::timestamptz
    RETURNING count
  `;
  const count = Number(rows[0]?.count ?? 1);
  const allowed = count <= limit;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt,
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}
