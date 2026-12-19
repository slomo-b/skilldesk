import { config } from "dotenv";

/** Loads .env.local first, then .env, without overriding already-set variables. */
export function loadScriptEnv(): void {
  config({ path: ".env.local", quiet: true });
  config({ path: ".env", quiet: true });
}
