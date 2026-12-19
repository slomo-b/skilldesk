export const API_SCOPES = ["route", "search", "read", "ingest", "manage"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const SCOPE_LABELS: Record<ApiScope, string> = {
  route: "Routing & Feedback",
  search: "Search",
  read: "Read skills",
  ingest: "Import skills",
  manage: "Models & admin",
};

export const DEFAULT_AGENT_SCOPES: ApiScope[] = ["route", "search", "read"];

export function isApiScope(value: string): value is ApiScope {
  return (API_SCOPES as readonly string[]).includes(value);
}
