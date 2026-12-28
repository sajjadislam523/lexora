import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import type { WritingAnnotationFile } from "@/writing/schema/model-answers";
import {
  SPEAKING_AUDIO_STORAGE_TYPES,
  SPEAKING_DIFFICULTIES,
  SPEAKING_PARTS,
} from "@/speaking/schema/vocabulary";

import { users } from "./auth";
import { contentSources, contentStatus, reviewLevel, topic } from "./language";

/**
 * The Speaking Lab (Phase 8, .devloop/SPEC.md → Data model). Questions are global content like
 * Writing prompts: written only by the content importer (P8.10b) from `content/speaking/`, keyed by
 * their authored IDs, never deleted once published, only retired. Attempts are learner data: they
 * cascade from `users` and reference questions with restrict.
 *
 * No audio is stored here, ever (SPEC S3): recordings stay in the learner's browser, and an attempt
 * keeps only where the recording lives and an opaque key to find it there.
 */

export const speakingPart = pgEnum("speaking_part", SPEAKING_PARTS);
/** One enum per lab, as in Writing. */
export const speakingDifficulty = pgEnum("speaking_difficulty", SPEAKING_DIFFICULTIES);
export const speakingAudioStorageType = pgEnum(
  "speaking_audio_storage_type",
  SPEAKING_AUDIO_STORAGE_TYPES,
);

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ── Content ────────────────────────────────────────────────────────────────────────────────

export const speakingQuestions = pgTable(
  "speaking_questions",
  {
    id: text().primaryKey(),
    part: speakingPart().notNull(),
    topic: topic().notNull(),
    difficulty: speakingDifficulty().notNull(),
    question: text().notNull(),
    /** The Part 2 cue card's points; null for Parts 1 and 3. */
    cueCardPoints: jsonb().$type<string[]>(),
    /** The Part 2 card a Part 3 question follows; null for Parts 1 and 2. */
    relatedQuestionId: text(),
    /** Empty when the question has none. */
    followUpQuestions: jsonb().$type<string[]>().notNull(),
    /** Only Part 2 has preparation time; 0 for Parts 1 and 3. */
    preparationSeconds: integer().notNull(),
    speakingSeconds: integer().notNull(),
    status: contentStatus().notNull(),
    replacedBy: text().references((): AnyPgColumn => speakingQuestions.id),
    sourceId: text()
      .notNull()
      .references(() => contentSources.id),
    authoredBy: text().notNull(),
    reviewedBy: text(),
    reviewedOn: date(),
    reviewLevel: reviewLevel(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // Named here: the default name would be exactly Postgres's 63-character limit. That the target
    // is a Part 2 card is checked by the content validator (P8.4), not the database.
    foreignKey({
      name: "speaking_questions_related_question_fk",
      columns: [table.relatedQuestionId],
      foreignColumns: [table.id],
    }).onDelete("restrict"),
    index("speaking_questions_part_status_topic_idx").on(table.part, table.status, table.topic),
    index("speaking_questions_related_idx").on(table.relatedQuestionId),
    check(
      "speaking_questions_cue_card_part",
      sql`(${table.part} = 'part_2') = (${table.cueCardPoints} is not null)`,
    ),
    check(
      "speaking_questions_related_part",
      sql`(${table.part} = 'part_3') = (${table.relatedQuestionId} is not null)`,
    ),
    // Exact ranges stay in content validation, so changing a content limit needs no migration.
    check(
      "speaking_questions_timings",
      sql`${table.speakingSeconds} > 0 and ${table.preparationSeconds} >= 0 and (${table.part} = 'part_2') = (${table.preparationSeconds} > 0)`,
    ),
  ],
);

/** Like Writing's (Phase 28), without a band: a text can't show fluency or pronunciation. */
export const speakingModelAnswers = pgTable(
  "speaking_model_answers",
  {
    id: text().primaryKey(),
    questionId: text()
      .notNull()
      .references(() => speakingQuestions.id, { onDelete: "restrict" }),
    /** The paragraphs joined by blank lines. */
    content: text().notNull(),
    /** The editorial note shown before the answer; not part of the answer. */
    intro: text(),
    annotations: jsonb().$type<WritingAnnotationFile[]>().notNull(),
    status: contentStatus().notNull(),
    replacedBy: text(),
    sourceId: text()
      .notNull()
      .references(() => contentSources.id),
    authoredBy: text().notNull(),
    reviewedBy: text(),
    reviewedOn: date(),
    reviewLevel: reviewLevel(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // Named here for the same reason as the question's link above.
    foreignKey({
      name: "speaking_model_answers_replaced_by_fk",
      columns: [table.replacedBy],
      foreignColumns: [table.id],
    }),
    index("speaking_model_answers_question_status_idx").on(table.questionId, table.status),
  ],
);

// ── Learner data ───────────────────────────────────────────────────────────────────────────

export const speakingAttempts = pgTable(
  "speaking_attempts",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: text()
      .notNull()
      .references(() => speakingQuestions.id, { onDelete: "restrict" }),
    transcript: text(),
    audioStorageType: speakingAudioStorageType(),
    /**
     * An opaque random identifier made in the browser (P11.6a) to find the recording there. Never
     * audio, and never derived from user data.
     */
    audioStorageKey: text(),
    /** 0 when the attempt is saved without a recording. */
    durationSeconds: integer().notNull().default(0),
    /** Self-assessed whole bands, 1–9: all four or none (SPEAKING_RATING_RANGE). */
    fluencyRating: smallint(),
    vocabularyRating: smallint(),
    grammarRating: smallint(),
    pronunciationRating: smallint(),
    notes: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("speaking_attempts_user_updated_idx").on(table.userId, table.updatedAt.desc()),
    index("speaking_attempts_question_idx").on(table.questionId),
    check("speaking_attempts_duration", sql`${table.durationSeconds} >= 0`),
    check(
      "speaking_attempts_audio_pair",
      sql`(${table.audioStorageType} is null) = (${table.audioStorageKey} is null)`,
    ),
    check(
      "speaking_attempts_rating_range",
      sql`(${table.fluencyRating} is null or ${table.fluencyRating} between 1 and 9) and (${table.vocabularyRating} is null or ${table.vocabularyRating} between 1 and 9) and (${table.grammarRating} is null or ${table.grammarRating} between 1 and 9) and (${table.pronunciationRating} is null or ${table.pronunciationRating} between 1 and 9)`,
    ),
    // A self-assessment is complete or absent, so "saved without its self-assessment" is clear.
    check(
      "speaking_attempts_ratings_complete",
      sql`num_nulls(${table.fluencyRating}, ${table.vocabularyRating}, ${table.grammarRating}, ${table.pronunciationRating}) in (0, 4)`,
    ),
    // The same numbers as SPEAKING_ATTEMPT_LIMITS (literals: a check constraint can't take a
    // parameter).
    check(
      "speaking_attempts_lengths",
      sql`(${table.transcript} is null or char_length(${table.transcript}) <= 5000) and (${table.notes} is null or char_length(${table.notes}) <= 2000) and (${table.audioStorageKey} is null or char_length(${table.audioStorageKey}) <= 100)`,
    ),
  ],
);
