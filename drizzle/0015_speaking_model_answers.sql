CREATE TABLE "speaking_model_answers" (
	"id" text PRIMARY KEY NOT NULL,
	"question_id" text NOT NULL,
	"content" text NOT NULL,
	"intro" text,
	"annotations" jsonb NOT NULL,
	"status" "content_status" NOT NULL,
	"replaced_by" text,
	"source_id" text NOT NULL,
	"authored_by" text NOT NULL,
	"reviewed_by" text,
	"reviewed_on" date,
	"review_level" "review_level",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "speaking_model_answers" ADD CONSTRAINT "speaking_model_answers_question_id_speaking_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."speaking_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_model_answers" ADD CONSTRAINT "speaking_model_answers_source_id_content_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."content_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_model_answers" ADD CONSTRAINT "speaking_model_answers_replaced_by_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."speaking_model_answers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "speaking_model_answers_question_status_idx" ON "speaking_model_answers" USING btree ("question_id","status");