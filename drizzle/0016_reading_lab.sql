CREATE TYPE "public"."reading_difficulty" AS ENUM('beginner', 'intermediate', 'advanced');--> statement-breakpoint
ALTER TYPE "public"."limited_action" ADD VALUE 'reading_attempt_write';--> statement-breakpoint
ALTER TYPE "public"."limited_action" ADD VALUE 'reading_answer_save';--> statement-breakpoint
CREATE TABLE "reading_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"passage_id" text NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"marks" jsonb,
	"correct_count" smallint,
	"question_count" smallint,
	"checked_at" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reading_attempts_revision" CHECK ("reading_attempts"."revision" >= 0),
	CONSTRAINT "reading_attempts_checked_complete" CHECK (num_nulls("reading_attempts"."checked_at", "reading_attempts"."marks", "reading_attempts"."correct_count", "reading_attempts"."question_count") in (0, 4)),
	CONSTRAINT "reading_attempts_score" CHECK ("reading_attempts"."correct_count" is null or ("reading_attempts"."question_count" > 0 and "reading_attempts"."correct_count" between 0 and "reading_attempts"."question_count"))
);
--> statement-breakpoint
CREATE TABLE "reading_passages" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"topic" "topic" NOT NULL,
	"difficulty" "reading_difficulty" NOT NULL,
	"paragraphs" jsonb NOT NULL,
	"question_groups" jsonb NOT NULL,
	"suggested_minutes" integer NOT NULL,
	"status" "content_status" NOT NULL,
	"replaced_by" text,
	"source_id" text NOT NULL,
	"authored_by" text NOT NULL,
	"reviewed_by" text,
	"reviewed_on" date,
	"review_level" "review_level",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reading_passages_minutes" CHECK ("reading_passages"."suggested_minutes" > 0)
);
--> statement-breakpoint
ALTER TABLE "reading_attempts" ADD CONSTRAINT "reading_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_attempts" ADD CONSTRAINT "reading_attempts_passage_id_reading_passages_id_fk" FOREIGN KEY ("passage_id") REFERENCES "public"."reading_passages"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_passages" ADD CONSTRAINT "reading_passages_source_id_content_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."content_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_passages" ADD CONSTRAINT "reading_passages_replaced_by_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."reading_passages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reading_attempts_user_updated_idx" ON "reading_attempts" USING btree ("user_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "reading_attempts_passage_idx" ON "reading_attempts" USING btree ("passage_id");--> statement-breakpoint
CREATE INDEX "reading_passages_status_topic_idx" ON "reading_passages" USING btree ("status","topic");