CREATE TABLE "route_cache" (
	"fingerprint" text PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"route_event_id" bigint NOT NULL,
	"response" jsonb NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_hit_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "route_cache" ADD CONSTRAINT "route_cache_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_cache" ADD CONSTRAINT "route_cache_route_event_id_route_events_id_fk" FOREIGN KEY ("route_event_id") REFERENCES "public"."route_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "route_cache_workspace_idx" ON "route_cache" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "route_cache_event_idx" ON "route_cache" USING btree ("route_event_id");--> statement-breakpoint
CREATE INDEX "route_cache_expires_idx" ON "route_cache" USING btree ("expires_at");