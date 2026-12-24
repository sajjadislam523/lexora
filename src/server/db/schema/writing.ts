import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import type { TaskOneVisualData } from "@/writing/schema/content";
import type { WritingAnnotationFile } from "@/writing/schema/model-answers";
import {
  ESSAY_TYPES,
  WRITING_ATTEMPT_STATUSES,
  WRITING_DIFFICULTIES,
  WRITING_TASK_TYPES,
} from "@/writing/schema/vocabulary";

import { users } from "./auth";
import { contentSources, contentStatus, reviewLevel, topic } from "./language";

/**
 * The Writing Lab (Phase 8, .devloop/SPEC.md → Data model). Prompts and model answers are global
 * content like the language engine's: written only by the content importer (P8.10a) from
 * `content/writing/`, keyed by their authored IDs, never deleted once published, only retired.
 * Attempts and assessments are learner data: they cascade from `users`, and they reference content
 * with restrict, so a prompt someone has written about can't disappear under them.
 */

export const writingTaskType = pgEnum("writing_task_type", WRITING_TASK_TYPES);
export const writingEssayType = pgEnum("writing_essay_type", ESSAY_TYPES);
/** One enum per lab: Speaking has its own (P8.9b), so the two can't be changed together by mistake. */
export const writingDifficulty = pgEnum("writing_difficulty", WRITING_DIFFICULTIES);
export const writingAttemptStatus = pgEnum("writing_attempt_status", WRITING_ATTEMPT_STATUSES);

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ── Content ────────────────────────────────────────────────────────────────────────────────

export const writingPrompts = pgTable(
  "writing_prompts",
  {
    id: text().primaryKey(),
    taskType: writingTaskType().notNull(),
    /** Null for Task 1, and for a Task 2 prompt stored before migration 0012 until the next import. */
    essayType: writingEssayType(),
    title: text().notNull(),
    prompt: text().notNull(),
    instructions: text().notNull(),
    topic: topic().notNull(),
    difficulty: writingDifficulty().notNull(),
    /** Stored with the task's default filled in (src/writing/schema/vocabulary.ts). */
    minimumWords: integer().notNull(),
    suggestedMinutes: integer().notNull(),
    /** The Task 1 chart, table or diagram as authored; null for Task 2. */
    visual: jsonb().$type<TaskOneVisualData>(),
    status: contentStatus().notNull(),
    replacedBy: text().references((): AnyPgColumn => writingPrompts.id),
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
    index("writing_prompts_task_status_topic_idx").on(table.taskType, table.status, table.topic),
    check(
      "writing_prompts_visual_task",
      sql`(${table.taskType} = 'task_1') = (${table.visual} is not null)`,
    ),
    check(
      "writing_prompts_essay_type_task",
      sql`${table.essayType} is null or ${table.taskType} = 'task_2'`,
    ),
    // Exact ranges stay in content validation, so changing a content limit needs no migration.
    check(
      "writing_prompts_positive",
      sql`${table.minimumWords} > 0 and ${table.suggestedMinutes} > 0`,
    ),
  ],
);

export const writingModelAnswers = pgTable(
  "writing_model_answers",
  {
    id: text().primaryKey(),
    promptId: text()
      .notNull()
      .references(() => writingPrompts.id, { onDelete: "restrict" }),
    /** The paragraphs joined by blank lines (P8.10a). */
    content: text().notNull(),
    /** The editorial note shown before the answer; not part of the answer. */
    intro: text(),
    annotations: jsonb().$type<WritingAnnotationFile[]>().notNull(),
    /** Lexora's estimate of the level shown, 6–9 in half steps; never an official score. */
    editorialBandLabel: numeric({ precision: 2, scale: 1 }),
    status: contentStatus().notNull(),
    replacedBy: text().references((): AnyPgColumn => writingModelAnswers.id),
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
    index("writing_model_answers_prompt_status_idx").on(table.promptId, table.status),
    check(
      "writing_model_answers_band_range",
      sql`${table.editorialBandLabel} is null or (${table.editorialBandLabel} between 6.0 and 9.0 and mod(${table.editorialBandLabel} * 2, 1) = 0)`,
    ),
  ],
);

// ── Learner data ───────────────────────────────────────────────────────────────────────────

export const writingAttempts = pgTable(
  "writing_attempts",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    promptId: text()
      .notNull()
      .references(() => writingPrompts.id, { onDelete: "restrict" }),
    title: text(),
    draft: text().notNull().default(""),
    /**
     * 0 when created. Each save sets it to `revision + 1`, in a conditional update on the ID, the
     * owner, the status and the revision. A save based on another revision is refused, unless it
     * repeats the last save (P9.6a). It is not `$onUpdate`.
     */
    revision: integer().notNull().default(0),
    status: writingAttemptStatus().notNull().default("draft"),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp({ withTimezone: true }),
    elapsedSeconds: integer().notNull().default(0),
    wordCount: integer().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // The target of the assessments' composite foreign key.
    unique("writing_attempts_id_user_key").on(table.id, table.userId),
    index("writing_attempts_user_updated_idx").on(table.userId, table.updatedAt.desc()),
    index("writing_attempts_prompt_idx").on(table.promptId),
    check(
      "writing_attempts_counts",
      sql`${table.revision} >= 0 and ${table.elapsedSeconds} >= 0 and ${table.wordCount} >= 0`,
    ),
    // The same numbers as WRITING_ATTEMPT_LIMITS (literals: an interpolated value would be a
    // parameter, which a check constraint can't take).
    check(
      "writing_attempts_lengths",
      sql`char_length(${table.draft}) <= 20000 and (${table.title} is null or char_length(${table.title}) <= 100)`,
    ),
    // A completed attempt has a completion time, and a draft never has one; archived may have either.
    check(
      "writing_attempts_completion",
      sql`(${table.status} <> 'completed' or ${table.completedAt} is not null) and (${table.status} <> 'draft' or ${table.completedAt} is null)`,
    ),
  ],
);

/** One row per assessment of an attempt. Rows are never updated: a reassessment adds a row. */
export const writingAssessments = pgTable(
  "writing_assessments",
  {
    id: uuid().primaryKey().defaultRandom(),
    attemptId: uuid().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Whole bands, 1–9 (ASSESSMENT_SCORE_RANGE). */
    taskAchievementResponse: smallint().notNull(),
    coherenceCohesion: smallint().notNull(),
    lexicalResource: smallint().notNull(),
    grammarAccuracy: smallint().notNull(),
    notes: text(),
    createdAt: createdAt(),
  },
  (table) => [
    // The assessment's owner is always the attempt's owner.
    foreignKey({
      name: "writing_assessments_attempt_owner_fk",
      columns: [table.attemptId, table.userId],
      foreignColumns: [writingAttempts.id, writingAttempts.userId],
    }).onDelete("cascade"),
    index("writing_assessments_attempt_created_idx").on(table.attemptId, table.createdAt.desc()),
    index("writing_assessments_user_created_idx").on(table.userId, table.createdAt.desc()),
    check(
      "writing_assessments_score_range",
      sql`${table.taskAchievementResponse} between 1 and 9 and ${table.coherenceCohesion} between 1 and 9 and ${table.lexicalResource} between 1 and 9 and ${table.grammarAccuracy} between 1 and 9`,
    ),
    check(
      "writing_assessments_notes_length",
      sql`${table.notes} is null or char_length(${table.notes}) <= 2000`,
    ),
  ],
);
