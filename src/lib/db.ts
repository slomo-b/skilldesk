import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

const DEFAULT_DATABASE_URL = "postgres://skilldesk:skilldesk@localhost:55432/skilldesk";

const globalForDb = globalThis as unknown as {
  __skilldeskClient?: ReturnType<typeof postgres>;
};

function createClient() {
  const url = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  return postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    onnotice: () => {},
  });
}

export const client = globalForDb.__skilldeskClient ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.__skilldeskClient = client;

export const db = drizzle(client, { schema });

export async function getAppState<T>(key: string, fallback: T): Promise<T> {
  const row = await db.query.appState.findFirst({ where: (t, { eq }) => eq(t.key, key) });
  if (!row) return fallback;
  return row.value as T;
}

export async function setAppState(key: string, value: unknown): Promise<void> {
  const now = new Date();
  await db
    .insert(schema.appState)
    .values({ key, value, updatedAt: now })
    .onConflictDoUpdate({ target: schema.appState.key, set: { value, updatedAt: now } });
}

export async function getLibraryRevision(): Promise<number> {
  return getAppState<number>("library_revision", 0);
}

export async function bumpLibraryRevision(): Promise<number> {
  const next = (await getLibraryRevision()) + 1;
  await setAppState("library_revision", next);
  return next;
}

export async function pingDatabase(): Promise<boolean> {
  try {
    await client`select 1`;
    return true;
  } catch {
    return false;
  }
}
