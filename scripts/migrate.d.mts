export function runMigrations(options?: {
  envLoaded?: boolean;
  databaseUrl?: string;
  migrationsDir?: string;
}): Promise<{ applied: string[]; total: number }>;
