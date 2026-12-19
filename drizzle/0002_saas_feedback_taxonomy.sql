CREATE TYPE "public"."feedback_outcome" AS ENUM('solved', 'partially_solved', 'not_solved', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."workspace_role" AS ENUM('owner', 'admin', 'member');--> statement-breakpoint
CREATE TABLE "skill_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid,
	"route_event_id" bigint NOT NULL,
	"skill_id" uuid,
	"correct_skill_id" uuid,
	"api_key_id" uuid,
	"schema_version" integer DEFAULT 2 NOT NULL,
	"outcome" "feedback_outcome" NOT NULL,
	"helpfulness" integer NOT NULL,
	"accuracy" integer,
	"actionability" integer,
	"completeness" integer,
	"clarity" integer,
	"would_reuse" boolean,
	"failure_mode" text,
	"note" text,
	"improvement" text,
	"agent_name" text,
	"agent_model" text,
	"agent_version" text,
	"execution_duration_ms" integer,
	"execution_steps" integer,
	"execution_tool_calls" integer,
	"execution_tokens" integer,
	"execution" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"raw" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skill_feedback_route_event_id_unique" UNIQUE("route_event_id")
);
--> statement-breakpoint
CREATE TABLE "workspace_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "workspace_role" DEFAULT 'member' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"is_platform" boolean DEFAULT false NOT NULL,
	"owner_id" uuid,
	"monthly_route_limit" integer DEFAULT 1000 NOT NULL,
	"max_api_keys" integer DEFAULT 3 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspaces_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "skills" ALTER COLUMN "category" SET DEFAULT 'Build & Implement';--> statement-breakpoint
ALTER TABLE "api_keys" ADD COLUMN "workspace_id" uuid;--> statement-breakpoint
ALTER TABLE "route_events" ADD COLUMN "workspace_id" uuid;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "domain" text DEFAULT 'General' NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "feedback_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "outcome_solved" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "outcome_partial" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "outcome_failed" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "wrong_skill_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "helpfulness_sum" real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "avg_helpfulness" real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "quality_score" real DEFAULT 0.55 NOT NULL;--> statement-breakpoint
ALTER TABLE "skill_feedback" ADD CONSTRAINT "skill_feedback_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_feedback" ADD CONSTRAINT "skill_feedback_route_event_id_route_events_id_fk" FOREIGN KEY ("route_event_id") REFERENCES "public"."route_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_feedback" ADD CONSTRAINT "skill_feedback_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_feedback" ADD CONSTRAINT "skill_feedback_correct_skill_id_skills_id_fk" FOREIGN KEY ("correct_skill_id") REFERENCES "public"."skills"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_feedback" ADD CONSTRAINT "skill_feedback_api_key_id_api_keys_id_fk" FOREIGN KEY ("api_key_id") REFERENCES "public"."api_keys"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "skill_feedback_workspace_created_idx" ON "skill_feedback" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE INDEX "skill_feedback_skill_idx" ON "skill_feedback" USING btree ("skill_id");--> statement-breakpoint
CREATE INDEX "skill_feedback_outcome_idx" ON "skill_feedback" USING btree ("outcome");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_members_workspace_user_idx" ON "workspace_members" USING btree ("workspace_id","user_id");--> statement-breakpoint
CREATE INDEX "workspace_members_user_idx" ON "workspace_members" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_events" ADD CONSTRAINT "route_events_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "route_events_workspace_created_idx" ON "route_events" USING btree ("workspace_id","created_at");--> statement-breakpoint
INSERT INTO "workspaces" ("name", "slug", "plan", "is_platform", "owner_id", "monthly_route_limit", "max_api_keys")
SELECT 'SkillDesk', 'skilldesk', 'team', true, "id", 100000, 25
FROM "users" WHERE "role" = 'admin' ORDER BY "created_at" ASC LIMIT 1
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "workspaces" ("name", "slug", "plan", "is_platform", "owner_id", "monthly_route_limit", "max_api_keys")
SELECT u."name" || '''s workspace', 'user-' || substring(replace(u."id"::text, '-', '') from 1 for 12), 'free', false, u."id", 1000, 3
FROM "users" u
WHERE u."role" <> 'admin' AND NOT EXISTS (SELECT 1 FROM "workspace_members" m WHERE m."user_id" = u."id")
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "workspace_members" ("workspace_id", "user_id", "role")
SELECT w."id", w."owner_id", 'owner' FROM "workspaces" w WHERE w."owner_id" IS NOT NULL
ON CONFLICT ("workspace_id", "user_id") DO NOTHING;--> statement-breakpoint
UPDATE "api_keys" SET "workspace_id" = (SELECT "id" FROM "workspaces" ORDER BY "is_platform" DESC, "created_at" ASC LIMIT 1) WHERE "workspace_id" IS NULL;--> statement-breakpoint
UPDATE "route_events" e SET "workspace_id" = COALESCE(
  (SELECT k."workspace_id" FROM "api_keys" k WHERE k."id" = e."api_key_id"),
  (SELECT "id" FROM "workspaces" ORDER BY "is_platform" DESC, "created_at" ASC LIMIT 1)
) WHERE e."workspace_id" IS NULL;--> statement-breakpoint
UPDATE "skills" SET "domain" = "category" WHERE "domain" = 'General';--> statement-breakpoint
INSERT INTO "skill_feedback" ("workspace_id", "route_event_id", "skill_id", "correct_skill_id", "api_key_id", "schema_version", "outcome", "helpfulness", "failure_mode", "note", "raw", "created_at")
SELECT e."workspace_id", e."id", e."skill_id", e."correct_skill_id", e."api_key_id", 1,
  CASE e."feedback"
    WHEN 'helpful' THEN 'solved'::"feedback_outcome"
    WHEN 'not_helpful' THEN 'not_solved'::"feedback_outcome"
    ELSE 'not_solved'::"feedback_outcome"
  END,
  CASE e."feedback" WHEN 'helpful' THEN 5 WHEN 'not_helpful' THEN 2 ELSE 1 END,
  CASE e."feedback" WHEN 'wrong_skill' THEN 'wrong_skill' ELSE NULL END,
  e."feedback_note",
  jsonb_build_object('legacy', e."feedback"),
  COALESCE(e."feedback_at", e."created_at")
FROM "route_events" e WHERE e."feedback" IS NOT NULL
ON CONFLICT ("route_event_id") DO NOTHING;--> statement-breakpoint
WITH samples AS (
  SELECT f."skill_id", f."outcome", f."helpfulness", f."failure_mode" FROM "skill_feedback" f WHERE f."skill_id" IS NOT NULL
  UNION ALL
  SELECT f."correct_skill_id", 'solved'::"feedback_outcome", 5, NULL
  FROM "skill_feedback" f
  WHERE f."correct_skill_id" IS NOT NULL AND f."correct_skill_id" IS DISTINCT FROM f."skill_id"
),
agg AS (
  SELECT "skill_id",
    count(*)::int AS feedback_count,
    count(*) FILTER (WHERE "outcome" = 'solved')::int AS solved,
    count(*) FILTER (WHERE "outcome" = 'partially_solved')::int AS partial,
    count(*) FILTER (WHERE "outcome" NOT IN ('solved', 'partially_solved'))::int AS failed,
    count(*) FILTER (WHERE "failure_mode" = 'wrong_skill')::int AS wrong,
    sum("helpfulness")::real AS helpfulness_sum,
    avg("helpfulness")::real AS avg_helpfulness,
    (sum(CASE "outcome"
      WHEN 'solved' THEN 0.75 + 0.25 * ("helpfulness" / 5.0)
      WHEN 'partially_solved' THEN 0.45 + 0.2 * ("helpfulness" / 5.0)
      WHEN 'not_solved' THEN 0.08 + 0.1 * ("helpfulness" / 5.0)
      ELSE 0.05 END) + 0.55 * 4) / (count(*) + 4) AS quality
  FROM samples GROUP BY "skill_id"
)
UPDATE "skills" s SET
  "feedback_count" = agg.feedback_count,
  "outcome_solved" = agg.solved,
  "outcome_partial" = agg.partial,
  "outcome_failed" = agg.failed,
  "wrong_skill_count" = agg.wrong,
  "helpfulness_sum" = agg.helpfulness_sum,
  "avg_helpfulness" = agg.avg_helpfulness,
  "quality_score" = agg.quality
FROM agg WHERE s."id" = agg."skill_id";
