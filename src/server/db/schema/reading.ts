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
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { PassageExpression, QuestionGroup } from "@/reading/schema/content";
import { READING_DIFFICULTIES } from "@/reading/schema/vocabulary";

import { users } from "./auth";
import { contentSources, contentStatus, reviewLevel, topic } from "./language";

/**
 * The Reading Lab (Phase 31, docs/specs/phase-31-reading-lab.md → Data). Passages are global
 * content like Writing prompts: written only by the content importer from `content/reading/`,
 * never deleted once published, only retired. Attempts are learner data: they cascade from `users`
 * and reference passages with restrict.
 */

/** One enum per lab, as in Writing and Speaking. */
export const readingDifficulty = pgEnum("reading_difficulty", READING_DIFFICULTIES);

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const readingPassages = pgTable(
  "reading_passages",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    summary: text().notNull(),
    topic: topic().notNull(),
    difficulty: readingDifficulty().notNull(),
    paragraphs: jsonb().$type<string[]>().notNull(),
    /**
     * The questions **with their answers, reasons and evidence**. Never send this column to the
     * browser before the learner has checked the attempt: read it through the repository, which
     * leaves them out.
     */
    questionGroups: jsonb().$type<QuestionGroup[]>().notNull(),
    /**
     * Useful expressions and the meanings they have in the passage (Phase 32). Like the answers,
     * never sent to the browser before checking.
     */
    expressions: jsonb().$type<PassageExpression[]>().notNull().default([]),
    suggestedMinutes: integer().notNull(),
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
    foreignKey({
      name: "reading_passages_replaced_by_fk",
      columns: [table.replacedBy],
      foreignColumns: [table.id],
    }),
    index("reading_passages_status_topic_idx").on(table.status, table.topic),
    check("reading_passages_minutes", sql`${table.suggestedMinutes} > 0`),
  ],
);

/**
 * A full practice (Phase 35, docs/specs/phase-35-full-reading-practice.md): three passages taken as
 * one sitting. Global content, like the passages. While it isn't retired, its passages are read
 * only in a sitting, never by themselves (reading-passages.ts).
 */
export const readingTests = pgTable("reading_tests", {
  id: text().primaryKey(),
  title: text().notNull(),
  /** In the order of the test. The importer checks that they exist, and never changes a published test's. */
  passageIds: text().array().notNull(),
  status: contentStatus().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/**
 * A learner's sitting of a test: three ordinary attempts held together, handed in at once. Its
 * clock is `ends_at`, set when it starts, so it runs on while the page is closed.
 */
export const readingSittings = pgTable(
  "reading_sittings",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    testId: text()
      .notNull()
      .references(() => readingTests.id, { onDelete: "restrict" }),
    startedAt: createdAt(),
    endsAt: timestamp({ withTimezone: true }).notNull(),
    /** Set once, when the learner hands the three passages in. */
    checkedAt: timestamp({ withTimezone: true }),
    /** The score of the answers given within the time. The score at the end is the attempts' own. */
    correctInTime: smallint(),
  },
  (table) => [
    // One open sitting of a test for each learner, so that starting again can't turn back the clock.
    uniqueIndex("reading_sittings_open_idx")
      .on(table.userId, table.testId)
      .where(sql`${table.checkedAt} is null`),
    index("reading_sittings_user_started_idx").on(table.userId, table.startedAt.desc()),
    index("reading_sittings_test_idx").on(table.testId),
    check("reading_sittings_ends", sql`${table.endsAt} > ${table.startedAt}`),
    check(
      "reading_sittings_checked_complete",
      sql`num_nulls(${table.checkedAt}, ${table.correctInTime}) in (0, 2)`,
    ),
    check("reading_sittings_score", sql`${table.correctInTime} >= 0`),
  ],
);

/** One question's mark, as it was given when the attempt was checked. */
export type ReadingMark = { question: string; answer: string; correct: boolean };

export const readingAttempts = pgTable(
  "reading_attempts",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    passageId: text()
      .notNull()
      .references(() => readingPassages.id, { onDelete: "restrict" }),
    /** The sitting it belongs to (Phase 35); null for a passage practised by itself. */
    sittingId: uuid().references(() => readingSittings.id, { onDelete: "cascade" }),
    /** The learner's answers by question ID; a question without one is unanswered. */
    answers: jsonb().$type<Record<string, string>>().notNull().default({}),
    /** In a sitting: the answers as they were when its time ended, once a later save changed them. */
    answersInTime: jsonb().$type<Record<string, string>>(),
    /** Counts the saves: a save based on an older one is refused, as in Writing. */
    revision: integer().notNull().default(0),
    /** How long the learner's timer ran on the attempt (P33.3); 0 when it never did. It never goes down. */
    elapsedSeconds: integer().notNull().default(0),
    /** Kept as given: a later correction to a question doesn't change an old score. */
    marks: jsonb().$type<ReadingMark[]>(),
    correctCount: smallint(),
    questionCount: smallint(),
    /** Set once, when the learner checks the answers. Nothing changes after it. */
    checkedAt: timestamp({ withTimezone: true }),
    startedAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("reading_attempts_user_updated_idx").on(table.userId, table.updatedAt.desc()),
    index("reading_attempts_passage_idx").on(table.passageId),
    uniqueIndex("reading_attempts_sitting_idx").on(table.sittingId, table.passageId),
    check("reading_attempts_revision", sql`${table.revision} >= 0`),
    check("reading_attempts_elapsed", sql`${table.elapsedSeconds} >= 0`),
    check(
      "reading_attempts_checked_complete",
      sql`num_nulls(${table.checkedAt}, ${table.marks}, ${table.correctCount}, ${table.questionCount}) in (0, 4)`,
    ),
    check(
      "reading_attempts_score",
      sql`${table.correctCount} is null or (${table.questionCount} > 0 and ${table.correctCount} between 0 and ${table.questionCount})`,
    ),
  ],
);
