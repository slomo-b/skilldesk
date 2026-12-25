CREATE INDEX IF NOT EXISTS "skills_active_search_vector_idx" ON "skills" USING gin ("search_vector") WHERE "status" = 'active';--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skills_active_popular_idx" ON "skills" ("route_count" DESC, "updated_at" DESC) WHERE "status" = 'active';--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skills_active_category_domain_idx" ON "skills" ("category", "domain") WHERE "status" = 'active';--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skills_active_name_trgm_idx" ON "skills" USING gin ("name" gin_trgm_ops) WHERE "status" = 'active';--> statement-breakpoint
ANALYZE "skills";
