CREATE TYPE "public"."speaking_audio_storage_type" AS ENUM('indexeddb');--> statement-breakpoint
CREATE TYPE "public"."speaking_difficulty" AS ENUM('beginner', 'intermediate', 'advanced');--> statement-breakpoint
CREATE TYPE "public"."speaking_part" AS ENUM('part_1', 'part_2', 'part_3');--> statement-breakpoint
ALTER TYPE "public"."limited_action" ADD VALUE 'writing_attempt_write';--> statement-breakpoint
ALTER TYPE "public"."limited_action" ADD VALUE 'writing_draft_save';--> statement-breakpoint
ALTER TYPE "public"."limited_action" ADD VALUE 'writing_analyze';--> statement-breakpoint
ALTER TYPE "public"."limited_action" ADD VALUE 'speaking_attempt_write';--> statement-breakpoint
CREATE TABLE "speaking_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"question_id" text NOT NULL,
	"transcript" text,
	"audio_storage_type" "speaking_audio_storage_type",
	"audio_storage_key" text,
	"duration_seconds" integer DEFAULT 0 NOT NULL,
	"fluency_rating" smallint,
	"vocabulary_rating" smallint,
	"grammar_rating" smallint,
	"pronunciation_rating" smallint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "speaking_attempts_duration" CHECK ("speaking_attempts"."duration_seconds" >= 0),
	CONSTRAINT "speaking_attempts_audio_pair" CHECK (("speaking_attempts"."audio_storage_type" is null) = ("speaking_attempts"."audio_storage_key" is null)),
	CONSTRAINT "speaking_attempts_rating_range" CHECK (("speaking_attempts"."fluency_rating" is null or "speaking_attempts"."fluency_rating" between 1 and 9) and ("speaking_attempts"."vocabulary_rating" is null or "speaking_attempts"."vocabulary_rating" between 1 and 9) and ("speaking_attempts"."grammar_rating" is null or "speaking_attempts"."grammar_rating" between 1 and 9) and ("speaking_attempts"."pronunciation_rating" is null or "speaking_attempts"."pronunciation_rating" between 1 and 9)),
	CONSTRAINT "speaking_attempts_ratings_complete" CHECK (num_nulls("speaking_attempts"."fluency_rating", "speaking_attempts"."vocabulary_rating", "speaking_attempts"."grammar_rating", "speaking_attempts"."pronunciation_rating") in (0, 4)),
	CONSTRAINT "speaking_attempts_lengths" CHECK (("speaking_attempts"."transcript" is null or char_length("speaking_attempts"."transcript") <= 5000) and ("speaking_attempts"."notes" is null or char_length("speaking_attempts"."notes") <= 2000) and ("speaking_attempts"."audio_storage_key" is null or char_length("speaking_attempts"."audio_storage_key") <= 100))
);
--> statement-breakpoint
CREATE TABLE "speaking_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"part" "speaking_part" NOT NULL,
	"topic" "topic" NOT NULL,
	"difficulty" "speaking_difficulty" NOT NULL,
	"question" text NOT NULL,
	"cue_card_points" jsonb,
	"related_question_id" text,
	"follow_up_questions" jsonb NOT NULL,
	"preparation_seconds" integer NOT NULL,
	"speaking_seconds" integer NOT NULL,
	"status" "content_status" NOT NULL,
	"replaced_by" text,
	"source_id" text NOT NULL,
	"authored_by" text NOT NULL,
	"reviewed_by" text,
	"reviewed_on" date,
	"review_level" "review_level",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "speaking_questions_cue_card_part" CHECK (("speaking_questions"."part" = 'part_2') = ("speaking_questions"."cue_card_points" is not null)),
	CONSTRAINT "speaking_questions_related_part" CHECK (("speaking_questions"."part" = 'part_3') = ("speaking_questions"."related_question_id" is not null)),
	CONSTRAINT "speaking_questions_timings" CHECK ("speaking_questions"."speaking_seconds" > 0 and "speaking_questions"."preparation_seconds" >= 0 and ("speaking_questions"."part" = 'part_2') = ("speaking_questions"."preparation_seconds" > 0))
);
--> statement-breakpoint
ALTER TABLE "speaking_attempts" ADD CONSTRAINT "speaking_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_attempts" ADD CONSTRAINT "speaking_attempts_question_id_speaking_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."speaking_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_questions" ADD CONSTRAINT "speaking_questions_replaced_by_speaking_questions_id_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."speaking_questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_questions" ADD CONSTRAINT "speaking_questions_source_id_content_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."content_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_questions" ADD CONSTRAINT "speaking_questions_related_question_fk" FOREIGN KEY ("related_question_id") REFERENCES "public"."speaking_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "speaking_attempts_user_updated_idx" ON "speaking_attempts" USING btree ("user_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "speaking_attempts_question_idx" ON "speaking_attempts" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "speaking_questions_part_status_topic_idx" ON "speaking_questions" USING btree ("part","status","topic");--> statement-breakpoint
CREATE INDEX "speaking_questions_related_idx" ON "speaking_questions" USING btree ("related_question_id");