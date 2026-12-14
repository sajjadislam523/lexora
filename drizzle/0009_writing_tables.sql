CREATE TYPE "public"."writing_attempt_status" AS ENUM('draft', 'completed', 'archived');--> statement-breakpoint
CREATE TYPE "public"."writing_difficulty" AS ENUM('beginner', 'intermediate', 'advanced');--> statement-breakpoint
CREATE TYPE "public"."writing_task_type" AS ENUM('task_1', 'task_2');--> statement-breakpoint
CREATE TABLE "writing_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"task_achievement_response" smallint NOT NULL,
	"coherence_cohesion" smallint NOT NULL,
	"lexical_resource" smallint NOT NULL,
	"grammar_accuracy" smallint NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_assessments_score_range" CHECK ("writing_assessments"."task_achievement_response" between 1 and 9 and "writing_assessments"."coherence_cohesion" between 1 and 9 and "writing_assessments"."lexical_resource" between 1 and 9 and "writing_assessments"."grammar_accuracy" between 1 and 9),
	CONSTRAINT "writing_assessments_notes_length" CHECK ("writing_assessments"."notes" is null or char_length("writing_assessments"."notes") <= 2000)
);
--> statement-breakpoint
CREATE TABLE "writing_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"prompt_id" text NOT NULL,
	"title" text,
	"draft" text DEFAULT '' NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"status" "writing_attempt_status" DEFAULT 'draft' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"elapsed_seconds" integer DEFAULT 0 NOT NULL,
	"word_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_attempts_id_user_key" UNIQUE("id","user_id"),
	CONSTRAINT "writing_attempts_counts" CHECK ("writing_attempts"."revision" >= 0 and "writing_attempts"."elapsed_seconds" >= 0 and "writing_attempts"."word_count" >= 0),
	CONSTRAINT "writing_attempts_lengths" CHECK (char_length("writing_attempts"."draft") <= 20000 and ("writing_attempts"."title" is null or char_length("writing_attempts"."title") <= 100)),
	CONSTRAINT "writing_attempts_completion" CHECK (("writing_attempts"."status" <> 'completed' or "writing_attempts"."completed_at" is not null) and ("writing_attempts"."status" <> 'draft' or "writing_attempts"."completed_at" is null))
);
--> statement-breakpoint
CREATE TABLE "writing_model_answers" (
	"id" text PRIMARY KEY NOT NULL,
	"prompt_id" text NOT NULL,
	"content" text NOT NULL,
	"intro" text,
	"annotations" jsonb NOT NULL,
	"editorial_band_label" numeric(2, 1),
	"status" "content_status" NOT NULL,
	"replaced_by" text,
	"source_id" text NOT NULL,
	"authored_by" text NOT NULL,
	"reviewed_by" text,
	"reviewed_on" date,
	"review_level" "review_level",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_model_answers_band_range" CHECK ("writing_model_answers"."editorial_band_label" is null or ("writing_model_answers"."editorial_band_label" between 6.0 and 9.0 and mod("writing_model_answers"."editorial_band_label" * 2, 1) = 0))
);
--> statement-breakpoint
CREATE TABLE "writing_prompts" (
	"id" text PRIMARY KEY NOT NULL,
	"task_type" "writing_task_type" NOT NULL,
	"title" text NOT NULL,
	"prompt" text NOT NULL,
	"instructions" text NOT NULL,
	"topic" "topic" NOT NULL,
	"difficulty" "writing_difficulty" NOT NULL,
	"minimum_words" integer NOT NULL,
	"suggested_minutes" integer NOT NULL,
	"visual" jsonb,
	"status" "content_status" NOT NULL,
	"replaced_by" text,
	"source_id" text NOT NULL,
	"authored_by" text NOT NULL,
	"reviewed_by" text,
	"reviewed_on" date,
	"review_level" "review_level",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_prompts_visual_task" CHECK (("writing_prompts"."task_type" = 'task_1') = ("writing_prompts"."visual" is not null)),
	CONSTRAINT "writing_prompts_positive" CHECK ("writing_prompts"."minimum_words" > 0 and "writing_prompts"."suggested_minutes" > 0)
);
--> statement-breakpoint
ALTER TABLE "writing_assessments" ADD CONSTRAINT "writing_assessments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_assessments" ADD CONSTRAINT "writing_assessments_attempt_owner_fk" FOREIGN KEY ("attempt_id","user_id") REFERENCES "public"."writing_attempts"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_attempts" ADD CONSTRAINT "writing_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_attempts" ADD CONSTRAINT "writing_attempts_prompt_id_writing_prompts_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."writing_prompts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_model_answers" ADD CONSTRAINT "writing_model_answers_prompt_id_writing_prompts_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."writing_prompts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_model_answers" ADD CONSTRAINT "writing_model_answers_replaced_by_writing_model_answers_id_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."writing_model_answers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_model_answers" ADD CONSTRAINT "writing_model_answers_source_id_content_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."content_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_prompts" ADD CONSTRAINT "writing_prompts_replaced_by_writing_prompts_id_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."writing_prompts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_prompts" ADD CONSTRAINT "writing_prompts_source_id_content_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."content_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "writing_assessments_attempt_created_idx" ON "writing_assessments" USING btree ("attempt_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "writing_assessments_user_created_idx" ON "writing_assessments" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "writing_attempts_user_updated_idx" ON "writing_attempts" USING btree ("user_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "writing_attempts_prompt_idx" ON "writing_attempts" USING btree ("prompt_id");--> statement-breakpoint
CREATE INDEX "writing_model_answers_prompt_status_idx" ON "writing_model_answers" USING btree ("prompt_id","status");--> statement-breakpoint
CREATE INDEX "writing_prompts_task_status_topic_idx" ON "writing_prompts" USING btree ("task_type","status","topic");