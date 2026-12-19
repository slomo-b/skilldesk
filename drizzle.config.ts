import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/lib/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://skilldesk:skilldesk@localhost:55432/skilldesk",
  },
  strict: true,
  verbose: true,
});
