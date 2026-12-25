CREATE TABLE IF NOT EXISTS "query_embedding_cache" (
  "model" text NOT NULL,
  "text_hash" text NOT NULL,
  "dim" integer NOT NULL,
  "vector" bytea NOT NULL,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("model", "text_hash")
);
