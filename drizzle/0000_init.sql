CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE OR REPLACE FUNCTION skilldesk_skills_search_vector_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.name, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.summary, '') || ' ' || coalesce(NEW.when_to_use, '') || ' ' || coalesce(NEW.description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(NEW.tags, ' '), '') || ' ' || coalesce(array_to_string(NEW.triggers, ' '), '') || ' ' || coalesce(array_to_string(NEW.tools, ' '), '') || ' ' || coalesce(NEW.category, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(NEW.content, '')), 'D');
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TYPE "public"."model_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."risk_level" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."route_decision" AS ENUM('routed', 'review', 'no_match');--> statement-breakpoint
CREATE TYPE "public"."route_feedback" AS ENUM('helpful', 'not_helpful', 'wrong_skill');--> statement-breakpoint
CREATE TYPE "public"."route_source" AS ENUM('api', 'cli', 'playground');--> statement-breakpoint
CREATE TYPE "public"."skill_status" AS ENUM('active', 'draft', 'archived');--> statement-breakpoint
CREATE TYPE "public"."training_status" AS ENUM('running', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'member');--> statement-breakpoint
CREATE TABLE "api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"key_prefix" text NOT NULL,
	"key_hash" text NOT NULL,
	"scopes" text[] DEFAULT ARRAY['route','search','read']::text[] NOT NULL,
	"rate_limit_per_min" integer DEFAULT 240 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "api_keys_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
CREATE TABLE "app_state" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "models" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"kind" text NOT NULL,
	"status" "model_status" DEFAULT 'archived' NOT NULL,
	"artifact" jsonb NOT NULL,
	"skill_count" integer DEFAULT 0 NOT NULL,
	"class_count" integer DEFAULT 0 NOT NULL,
	"feedback_examples" integer DEFAULT 0 NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"metrics" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"library_revision" integer DEFAULT 0 NOT NULL,
	"activated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "models_version_unique" UNIQUE("version")
);
--> statement-breakpoint
CREATE TABLE "route_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"request_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"api_key_id" uuid,
	"source" "route_source" DEFAULT 'api' NOT NULL,
	"task" text NOT NULL,
	"context" text,
	"filters" jsonb,
	"skill_id" uuid,
	"skill_slug" text,
	"decision" "route_decision" NOT NULL,
	"confidence" real DEFAULT 0 NOT NULL,
	"runner_up_slug" text,
	"margin" real DEFAULT 0 NOT NULL,
	"candidates" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"model_id" uuid,
	"model_version" text,
	"decision_mode" text DEFAULT 'retrieval' NOT NULL,
	"retrieval_ms" real DEFAULT 0 NOT NULL,
	"decision_ms" real DEFAULT 0 NOT NULL,
	"total_ms" real DEFAULT 0 NOT NULL,
	"feedback" "route_feedback",
	"correct_skill_id" uuid,
	"feedback_note" text,
	"feedback_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "route_events_request_id_unique" UNIQUE("request_id")
);
--> statement-breakpoint
CREATE TABLE "skills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"summary" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"when_to_use" text DEFAULT '' NOT NULL,
	"when_not_to_use" text DEFAULT '' NOT NULL,
	"category" text DEFAULT 'General' NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"tools" text[] DEFAULT '{}'::text[] NOT NULL,
	"triggers" text[] DEFAULT '{}'::text[] NOT NULL,
	"examples" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"content" text NOT NULL,
	"risk_level" "risk_level" DEFAULT 'low' NOT NULL,
	"status" "skill_status" DEFAULT 'active' NOT NULL,
	"version" text DEFAULT '1.0.0' NOT NULL,
	"author" text,
	"license" text,
	"source_url" text,
	"source" text DEFAULT 'import' NOT NULL,
	"extra" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"search_text" text DEFAULT '' NOT NULL,
	"search_vector" "tsvector",
	"route_count" integer DEFAULT 0 NOT NULL,
	"positive_feedback" integer DEFAULT 0 NOT NULL,
	"negative_feedback" integer DEFAULT 0 NOT NULL,
	"last_routed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skills_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "training_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" "training_status" DEFAULT 'running' NOT NULL,
	"trigger" text DEFAULT 'manual' NOT NULL,
	"stage" text DEFAULT 'queued' NOT NULL,
	"skill_count" integer DEFAULT 0 NOT NULL,
	"example_count" integer DEFAULT 0 NOT NULL,
	"feedback_examples" integer DEFAULT 0 NOT NULL,
	"metrics" jsonb,
	"error" text,
	"model_id" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'admin' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_events" ADD CONSTRAINT "route_events_api_key_id_api_keys_id_fk" FOREIGN KEY ("api_key_id") REFERENCES "public"."api_keys"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_events" ADD CONSTRAINT "route_events_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_events" ADD CONSTRAINT "route_events_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_events" ADD CONSTRAINT "route_events_correct_skill_id_skills_id_fk" FOREIGN KEY ("correct_skill_id") REFERENCES "public"."skills"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_runs" ADD CONSTRAINT "training_runs_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "api_keys_active_idx" ON "api_keys" USING btree ("revoked_at");--> statement-breakpoint
CREATE INDEX "audit_logs_created_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "models_status_idx" ON "models" USING btree ("status");--> statement-breakpoint
CREATE INDEX "route_events_created_idx" ON "route_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "route_events_skill_idx" ON "route_events" USING btree ("skill_id");--> statement-breakpoint
CREATE INDEX "route_events_feedback_idx" ON "route_events" USING btree ("feedback");--> statement-breakpoint
CREATE INDEX "skills_status_idx" ON "skills" USING btree ("status");--> statement-breakpoint
CREATE INDEX "skills_category_idx" ON "skills" USING btree ("category");--> statement-breakpoint
CREATE INDEX "skills_tags_idx" ON "skills" USING gin ("tags");--> statement-breakpoint
CREATE INDEX "skills_search_vector_idx" ON "skills" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "skills_route_count_idx" ON "skills" USING btree ("route_count");--> statement-breakpoint
CREATE INDEX "skills_name_trgm_idx" ON "skills" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "skills_search_text_trgm_idx" ON "skills" USING gin ("search_text" gin_trgm_ops);--> statement-breakpoint
CREATE TRIGGER skills_search_vector
  BEFORE INSERT OR UPDATE OF name, summary, when_to_use, description, tags, triggers, tools, category, content
  ON "skills" FOR EACH ROW EXECUTE FUNCTION skilldesk_skills_search_vector_update();