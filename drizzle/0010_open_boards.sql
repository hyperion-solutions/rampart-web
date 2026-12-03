ALTER TYPE "public"."bingo_completion_source" ADD VALUE 'open';--> statement-breakpoint
ALTER TABLE "bingo_boards" ADD COLUMN "is_open" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "bingo_completions" ADD COLUMN "completed_by_name" text;--> statement-breakpoint
ALTER TABLE "bingo_tile_progress" ADD COLUMN "obtained_by_name" text;