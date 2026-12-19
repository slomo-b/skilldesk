import "server-only";

import { db, getAppState, setAppState } from "./db";
import { users } from "./schema";

const SETUP_KEY = "setup_window_started_at";

export interface SetupState {
  hasUsers: boolean;
  modeEnabled: boolean;
  windowMinutes: number;
  startedAt: Date | null;
  expiresAt: Date | null;
  open: boolean;
}

export async function getSetupState(): Promise<SetupState> {
  const existing = await db.select({ id: users.id }).from(users).limit(1);
  const hasUsers = existing.length > 0;
  const modeEnabled = process.env.SETUP_MODE !== "false";
  const rawWindow = Number(process.env.SETUP_WINDOW_MINUTES ?? 60);
  const windowMinutes = Number.isFinite(rawWindow) ? Math.min(1440, Math.max(1, Math.trunc(rawWindow))) : 60;
  if (hasUsers || !modeEnabled) {
    return { hasUsers, modeEnabled, windowMinutes, startedAt: null, expiresAt: null, open: false };
  }
  let startedRaw = await getAppState<string | null>(SETUP_KEY, null);
  if (!startedRaw) {
    startedRaw = new Date().toISOString();
    await setAppState(SETUP_KEY, startedRaw);
  }
  const startedAt = new Date(startedRaw);
  const expiresAt = new Date(startedAt.getTime() + windowMinutes * 60 * 1000);
  return { hasUsers, modeEnabled, windowMinutes, startedAt, expiresAt, open: Date.now() < expiresAt.getTime() };
}

export async function closeSetupWindow(): Promise<void> {
  await setAppState(SETUP_KEY, new Date(0).toISOString());
}
