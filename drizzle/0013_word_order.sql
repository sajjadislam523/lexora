ALTER TYPE "public"."review_exercise_type" ADD VALUE 'word_order';--> statement-breakpoint
ALTER TABLE "examples" ADD COLUMN "practice_order" text;