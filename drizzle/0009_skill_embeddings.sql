CREATE TABLE IF NOT EXISTS "skill_embeddings" (
  "slug" text PRIMARY KEY REFERENCES "skills"("slug") ON DELETE CASCADE,
  "model" text NOT NULL,
  "dim" integer NOT NULL,
  "metadata_hash" text NOT NULL,
  "vector" bytea NOT NULL,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skill_embeddings_model_idx" ON "skill_embeddings" ("model");
