import { NextResponse } from "next/server";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function apiError(status: number, code: string, message: string, details?: unknown): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function apiJson<T>(body: T, init?: { status?: number; headers?: HeadersInit }): NextResponse<T> {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) },
  });
}

export const DEFAULT_MAX_BODY_BYTES = 64 * 1024;

export async function readJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_BODY_BYTES,
): Promise<{ ok: true; value: unknown } | { ok: false; response: NextResponse }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    return {
      ok: false,
      response: apiError(413, "payload_too_large", `Der Request-Body darf maximal ${Math.round(maxBytes / 1024)} KB gross sein.`),
    };
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return { ok: false, response: apiError(415, "unsupported_media_type", "Bitte Content-Type: application/json senden.") };
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, response: apiError(400, "invalid_body", "Der Request-Body konnte nicht gelesen werden.") };
  }
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    return {
      ok: false,
      response: apiError(413, "payload_too_large", `Der Request-Body darf maximal ${Math.round(maxBytes / 1024)} KB gross sein.`),
    };
  }
  if (!raw.trim()) {
    return { ok: false, response: apiError(400, "invalid_json", "Der Request-Body ist leer.") };
  }
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, response: apiError(400, "invalid_json", "Der Request-Body ist kein gültiges JSON.") };
  }
}

export function zodDetails(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): Array<{ path: string; message: string }> {
  return error.issues.slice(0, 8).map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function getAppUrl(request?: Request): string {
  const configured = process.env.APP_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  if (request) {
    try {
      const url = new URL(request.url);
      return `${url.protocol}//${url.host}`;
    } catch {
      // ignore
    }
  }
  return "http://localhost:3000";
}
