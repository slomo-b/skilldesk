ALTER TYPE "public"."model_status" ADD VALUE 'candidate';--> statement-breakpoint
ALTER TYPE "public"."model_status" ADD VALUE 'rejected';--> statement-breakpoint
ALTER TYPE "public"."training_status" ADD VALUE 'queued';--> statement-breakpoint
ALTER TYPE "public"."training_status" ADD VALUE 'rejected';--> statement-breakpoint
ALTER TABLE "training_runs" ADD COLUMN "reason" text;