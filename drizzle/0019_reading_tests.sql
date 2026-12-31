CREATE TABLE "reading_sittings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"test_id" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"checked_at" timestamp with time zone,
	"correct_in_time" smallint,
	CONSTRAINT "reading_sittings_ends" CHECK ("reading_sittings"."ends_at" > "reading_sittings"."started_at"),
	CONSTRAINT "reading_sittings_checked_complete" CHECK (num_nulls("reading_sittings"."checked_at", "reading_sittings"."correct_in_time") in (0, 2)),
	CONSTRAINT "reading_sittings_score" CHECK ("reading_sittings"."correct_in_time" >= 0)
);
--> statement-breakpoint
CREATE TABLE "reading_tests" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"passage_ids" text[] NOT NULL,
	"status" "content_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reading_attempts" ADD COLUMN "sitting_id" uuid;--> statement-breakpoint
ALTER TABLE "reading_attempts" ADD COLUMN "answers_in_time" jsonb;--> statement-breakpoint
ALTER TABLE "reading_sittings" ADD CONSTRAINT "reading_sittings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_sittings" ADD CONSTRAINT "reading_sittings_test_id_reading_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."reading_tests"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reading_sittings_open_idx" ON "reading_sittings" USING btree ("user_id","test_id") WHERE "reading_sittings"."checked_at" is null;--> statement-breakpoint
CREATE INDEX "reading_sittings_user_started_idx" ON "reading_sittings" USING btree ("user_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "reading_sittings_test_idx" ON "reading_sittings" USING btree ("test_id");--> statement-breakpoint
ALTER TABLE "reading_attempts" ADD CONSTRAINT "reading_attempts_sitting_id_reading_sittings_id_fk" FOREIGN KEY ("sitting_id") REFERENCES "public"."reading_sittings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reading_attempts_sitting_idx" ON "reading_attempts" USING btree ("sitting_id","passage_id");