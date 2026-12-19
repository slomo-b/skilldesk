export const API_SCOPES = ["route", "search", "read", "ingest", "manage"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const SCOPE_LABELS: Record<ApiScope, string> = {
  route: "Routing & Feedback",
  search: "Suche",
  read: "Skills lesen",
  ingest: "Skills importieren",
  manage: "Modelle & Verwaltung",
};

export const DEFAULT_AGENT_SCOPES: ApiScope[] = ["route", "search", "read"];

export function isApiScope(value: string): value is ApiScope {
  return (API_SCOPES as readonly string[]).includes(value);
}
