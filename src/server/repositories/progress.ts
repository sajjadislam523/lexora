import "server-only";

import { and, count, desc, eq, gt, gte, isNotNull, isNull, lte, sql } from "drizzle-orm";

import { db } from "@/server/db/client";
import {
  languageItems,
  readingAttempts,
  readingPassages,
  reviewLog,
  savedSenses,
  senses,
  speakingAttempts,
  speakingQuestions,
  writingAssessments,
  writingAttempts,
  writingPrompts,
} from "@/server/db/schema";
import { answered, questionsNow } from "@/server/repositories/reading-attempts";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";
import type { SpeakingCriterion } from "@/speaking/self-assessment";
import type { Criterion } from "@/writing/criteria";
import type { WritingTaskType } from "@/writing/schema/vocabulary";

/**
 * What Progress reads (Phase 12; the metrics are defined in docs/ARCHITECTURE.md §9.2). Every
 * number is counted from the learner's own records when it is read; nothing is stored, scheduled or
 * scored here. Every function takes the user ID explicitly, from the session, and every query is
 * scoped by it. Vocabulary's own counts are the bank's (`bankCounts`).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** The window of "recent" practice. Whole elapsed days, not calendar ones: no time zones. */
export const RECENT_DAYS = 28;

export type RecentPractice = {
  reviews: number;
  writing: number;
  speaking: number;
  reading: number;
};

/** Answers reviewed, and Writing, Speaking and Reading attempts begun, in the last `RECENT_DAYS`. */
export async function recentPractice(userId: string, now: Date): Promise<RecentPractice> {
  const since = new Date(now.getTime() - RECENT_DAYS * DAY_MS);
  const [[reviews], [writing], [speaking], [reading]] = await Promise.all([
    db
      .select({ n: count() })
      .from(reviewLog)
      .where(and(eq(reviewLog.userId, userId), gte(reviewLog.reviewedAt, since))),
    db
      .select({ n: count() })
      .from(writingAttempts)
      .where(and(eq(writingAttempts.userId, userId), gte(writingAttempts.startedAt, since))),
    db
      .select({ n: count() })
      .from(speakingAttempts)
      .where(and(eq(speakingAttempts.userId, userId), gte(speakingAttempts.createdAt, since))),
    db
      .select({ n: count() })
      .from(readingAttempts)
      .where(and(eq(readingAttempts.userId, userId), gte(readingAttempts.startedAt, since))),
  ]);
  return { reviews: reviews!.n, writing: writing!.n, speaking: speaking!.n, reading: reading!.n };
}

/** Review answers in one seven-day period; `weeksAgo` 0 is the seven days up to now. */
export type ReviewWeek = { weeksAgo: number; answers: number; correct: number };

/** The seven-day periods that have answers, among the last `weeks`, oldest first. */
export async function reviewWeeks(userId: string, now: Date, weeks: number): Promise<ReviewWeek[]> {
  const weeksAgo = sql<number>`floor(extract(epoch from (${now.toISOString()}::timestamptz - ${reviewLog.reviewedAt})) / ${sql.raw(String((7 * DAY_MS) / 1000))})::int`;
  const since = new Date(now.getTime() - weeks * 7 * DAY_MS);
  return db
    .select({
      weeksAgo,
      answers: count(),
      correct: sql<number>`count(*) filter (where ${reviewLog.outcome} = 'correct')::int`,
    })
    .from(reviewLog)
    .where(
      and(
        eq(reviewLog.userId, userId),
        sql`${reviewLog.reviewedAt} > ${since.toISOString()}::timestamptz`,
        lte(reviewLog.reviewedAt, now),
      ),
    )
    .groupBy(sql`1`)
    .orderBy(sql`1 desc`);
}

export type WritingTaskProgress = {
  taskType: WritingTaskType;
  attempts: number;
  completed: number;
};

/** The learner's Writing attempts by task, with how many are finished. Tasks never tried are left out. */
export async function writingByTask(userId: string): Promise<WritingTaskProgress[]> {
  return db
    .select({
      taskType: writingPrompts.taskType,
      attempts: count(),
      completed: sql<number>`count(*) filter (where ${writingAttempts.completedAt} is not null)::int`,
    })
    .from(writingAttempts)
    .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
    .where(eq(writingAttempts.userId, userId))
    .groupBy(writingPrompts.taskType)
    .orderBy(writingPrompts.taskType);
}

type Ratings<C extends string> = Record<C, number>;

export type WritingAssessmentEntry = {
  id: string;
  attemptId: string;
  taskType: WritingTaskType;
  title: string;
  ratings: Ratings<Criterion>;
  /** The learner's assessment before this one on the same task, on any attempt. */
  previous: Ratings<Criterion> | null;
  createdAt: Date;
};

/** The learner's latest Writing self-assessments, newest first. Never their notes. */
export async function writingAssessmentHistory(
  userId: string,
  limit: number,
): Promise<WritingAssessmentEntry[]> {
  const before = (column: (typeof writingAssessments)[Criterion]) =>
    sql<
      number | null
    >`lag(${column}) over (partition by ${writingPrompts.taskType} order by ${writingAssessments.createdAt}, ${writingAssessments.id})`;
  const rows = await db
    .select({
      id: writingAssessments.id,
      attemptId: writingAssessments.attemptId,
      taskType: writingPrompts.taskType,
      title: sql<string>`coalesce(${writingAttempts.title}, ${writingPrompts.title})`,
      createdAt: writingAssessments.createdAt,
      ratings: {
        taskAchievementResponse: writingAssessments.taskAchievementResponse,
        coherenceCohesion: writingAssessments.coherenceCohesion,
        lexicalResource: writingAssessments.lexicalResource,
        grammarAccuracy: writingAssessments.grammarAccuracy,
      },
      previousTask: before(writingAssessments.taskAchievementResponse),
      previousCoherence: before(writingAssessments.coherenceCohesion),
      previousLexical: before(writingAssessments.lexicalResource),
      previousGrammar: before(writingAssessments.grammarAccuracy),
    })
    .from(writingAssessments)
    .innerJoin(writingAttempts, eq(writingAttempts.id, writingAssessments.attemptId))
    .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
    .where(and(eq(writingAssessments.userId, userId), eq(writingAttempts.userId, userId)))
    .orderBy(desc(writingAssessments.createdAt), desc(writingAssessments.id))
    .limit(limit);
  return rows.map(
    ({ previousTask, previousCoherence, previousLexical, previousGrammar, ...entry }) => ({
      ...entry,
      previous:
        previousTask === null
          ? null
          : {
              taskAchievementResponse: previousTask,
              coherenceCohesion: previousCoherence!,
              lexicalResource: previousLexical!,
              grammarAccuracy: previousGrammar!,
            },
    }),
  );
}

export type SpeakingPartProgress = { part: SpeakingPart; attempts: number; recorded: number };

/** The learner's Speaking attempts by part, with how many have a recording. */
export async function speakingByPart(userId: string): Promise<SpeakingPartProgress[]> {
  return db
    .select({
      part: speakingQuestions.part,
      attempts: count(),
      recorded: sql<number>`count(*) filter (where ${speakingAttempts.durationSeconds} > 0)::int`,
    })
    .from(speakingAttempts)
    .innerJoin(speakingQuestions, eq(speakingQuestions.id, speakingAttempts.questionId))
    .where(eq(speakingAttempts.userId, userId))
    .groupBy(speakingQuestions.part)
    .orderBy(speakingQuestions.part);
}

export type SpeakingAssessmentEntry = {
  attemptId: string;
  part: SpeakingPart;
  question: string;
  ratings: Ratings<SpeakingCriterion>;
  /** The rated attempt before this one, in any part: the criteria are the same. */
  previous: Ratings<SpeakingCriterion> | null;
  createdAt: Date;
};

/** The learner's latest rated Speaking attempts, newest first. An attempt has one self-assessment. */
export async function speakingAssessmentHistory(
  userId: string,
  limit: number,
): Promise<SpeakingAssessmentEntry[]> {
  const before = (column: (typeof speakingAttempts)[SpeakingCriterion]) =>
    sql<
      number | null
    >`lag(${column}) over (order by ${speakingAttempts.createdAt}, ${speakingAttempts.id})`;
  const rows = await db
    .select({
      attemptId: speakingAttempts.id,
      part: speakingQuestions.part,
      question: speakingQuestions.question,
      createdAt: speakingAttempts.createdAt,
      // All four are set together (a check constraint), and only rated attempts are read.
      ratings: {
        fluencyRating: sql<number>`${speakingAttempts.fluencyRating}`,
        vocabularyRating: sql<number>`${speakingAttempts.vocabularyRating}`,
        grammarRating: sql<number>`${speakingAttempts.grammarRating}`,
        pronunciationRating: sql<number>`${speakingAttempts.pronunciationRating}`,
      },
      previousFluency: before(speakingAttempts.fluencyRating),
      previousVocabulary: before(speakingAttempts.vocabularyRating),
      previousGrammar: before(speakingAttempts.grammarRating),
      previousPronunciation: before(speakingAttempts.pronunciationRating),
    })
    .from(speakingAttempts)
    .innerJoin(speakingQuestions, eq(speakingQuestions.id, speakingAttempts.questionId))
    .where(and(eq(speakingAttempts.userId, userId), isNotNull(speakingAttempts.fluencyRating)))
    .orderBy(desc(speakingAttempts.createdAt), desc(speakingAttempts.id))
    .limit(limit);
  return rows.map(
    ({
      previousFluency,
      previousVocabulary,
      previousGrammar,
      previousPronunciation,
      ...entry
    }) => ({
      ...entry,
      previous:
        previousFluency === null
          ? null
          : {
              fluencyRating: previousFluency,
              vocabularyRating: previousVocabulary!,
              grammarRating: previousGrammar!,
              pronunciationRating: previousPronunciation!,
            },
    }),
  );
}

export type ReadingCounts = { attempts: number; checked: number };

/** The learner's Reading attempts, and how many of them are checked. */
export async function readingCounts(userId: string): Promise<ReadingCounts> {
  const [row] = await db
    .select({ attempts: count(), checked: count(readingAttempts.checkedAt) })
    .from(readingAttempts)
    .where(eq(readingAttempts.userId, userId));
  return row!;
}

export type ReadingResultEntry = {
  attemptId: string;
  title: string;
  correctCount: number;
  questionCount: number;
  /** How long the timer ran; 0 when it never did. */
  elapsedSeconds: number;
  checkedAt: Date;
};

/**
 * The learner's latest checked Reading attempts, newest first (P33.1). Each stands on its own: a
 * passage done again after seeing its answers gives a higher score, so none is compared with
 * another. Never the passage's questions, which hold the answer key.
 */
export async function readingResults(userId: string, limit: number): Promise<ReadingResultEntry[]> {
  return db
    .select({
      attemptId: readingAttempts.id,
      title: readingPassages.title,
      // The score and `checked_at` are set together (a check constraint), and only checked attempts
      // are read.
      correctCount: sql<number>`${readingAttempts.correctCount}`,
      questionCount: sql<number>`${readingAttempts.questionCount}`,
      elapsedSeconds: readingAttempts.elapsedSeconds,
      checkedAt: sql<Date>`${readingAttempts.checkedAt}`.mapWith(readingAttempts.checkedAt),
    })
    .from(readingAttempts)
    .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId))
    .where(and(eq(readingAttempts.userId, userId), isNotNull(readingAttempts.checkedAt)))
    .orderBy(desc(readingAttempts.checkedAt), desc(readingAttempts.id))
    .limit(limit);
}

/** Reviews or saves this close together are one event. */
const SITTING_MINUTES = 30;

export type ActivityEvent =
  | { kind: "reviewed"; at: Date; answers: number; correct: number }
  /** `latest` is the last meaning saved then: its headword. */
  | { kind: "saved"; at: Date; meanings: number; latest: string }
  | {
      kind: "writing_started" | "writing_finished" | "writing_assessed";
      at: Date;
      attemptId: string;
      taskType: WritingTaskType;
      title: string;
    }
  | {
      kind: "speaking_saved";
      at: Date;
      attemptId: string;
      part: SpeakingPart;
      question: string;
    }
  | {
      kind: "reading_started" | "reading_checked";
      at: Date;
      attemptId: string;
      title: string;
    };

/**
 * What the learner did, newest first (P12.5): review sittings, saves, and each thing they did with
 * a Writing, Speaking or Reading attempt. Reviews and saves are grouped into sittings, so one session isn't
 * five rows. A removed save or a deleted attempt is gone from here too; review answers stay, as
 * everywhere (`review_log`).
 */
export async function recentActivity(userId: string, limit: number): Promise<ActivityEvent[]> {
  const gap = sql.raw(`interval '${SITTING_MINUTES} minutes'`);
  const writing = {
    attemptId: writingAttempts.id,
    taskType: writingPrompts.taskType,
    title: sql<string>`coalesce(${writingAttempts.title}, ${writingPrompts.title})`,
  };
  const reading = { attemptId: readingAttempts.id, title: readingPassages.title };
  const [reviews, saves, started, finished, assessed, speaking, opened, checked] =
    await Promise.all([
      db.execute<{ at: string | Date; answers: number; correct: number }>(sql`
      with answers as (
        select ${reviewLog.reviewedAt} as at, ${reviewLog.outcome} as outcome,
               coalesce(${reviewLog.reviewedAt} - lag(${reviewLog.reviewedAt}) over (order by ${reviewLog.reviewedAt}) > ${gap}, true) as begins
        from ${reviewLog} where ${reviewLog.userId} = ${userId}
      ), sittings as (
        select at, outcome, count(*) filter (where begins) over (order by at) as sitting from answers
      )
      select max(at) as at, count(*)::int as answers,
             count(*) filter (where outcome = 'correct')::int as correct
      from sittings group by sitting order by 1 desc limit ${limit}
    `),
      db.execute<{ at: string | Date; meanings: number; latest: string }>(sql`
      with saves as (
        select ${savedSenses.savedAt} as at, ${languageItems.headword} as term, ${savedSenses.senseId} as sense_id,
               coalesce(${savedSenses.savedAt} - lag(${savedSenses.savedAt}) over (order by ${savedSenses.savedAt}) > ${gap}, true) as begins
        from ${savedSenses}
        join ${senses} on ${senses.id} = ${savedSenses.senseId}
        join ${languageItems} on ${languageItems.id} = ${senses.itemId}
        where ${savedSenses.userId} = ${userId}
      ), sittings as (
        select at, term, sense_id, count(*) filter (where begins) over (order by at) as sitting from saves
      )
      select max(at) as at, count(*)::int as meanings,
             (array_agg(term order by at desc, sense_id))[1] as latest
      from sittings group by sitting order by 1 desc limit ${limit}
    `),
      db
        .select({ ...writing, at: writingAttempts.startedAt })
        .from(writingAttempts)
        .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
        .where(eq(writingAttempts.userId, userId))
        .orderBy(desc(writingAttempts.startedAt))
        .limit(limit),
      db
        .select({
          ...writing,
          at: sql<Date>`${writingAttempts.completedAt}`.mapWith(writingAttempts.completedAt),
        })
        .from(writingAttempts)
        .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
        .where(and(eq(writingAttempts.userId, userId), isNotNull(writingAttempts.completedAt)))
        .orderBy(desc(writingAttempts.completedAt))
        .limit(limit),
      db
        .select({ ...writing, at: writingAssessments.createdAt })
        .from(writingAssessments)
        .innerJoin(writingAttempts, eq(writingAttempts.id, writingAssessments.attemptId))
        .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
        .where(and(eq(writingAssessments.userId, userId), eq(writingAttempts.userId, userId)))
        .orderBy(desc(writingAssessments.createdAt))
        .limit(limit),
      db
        .select({
          attemptId: speakingAttempts.id,
          part: speakingQuestions.part,
          question: speakingQuestions.question,
          at: speakingAttempts.createdAt,
        })
        .from(speakingAttempts)
        .innerJoin(speakingQuestions, eq(speakingQuestions.id, speakingAttempts.questionId))
        .where(eq(speakingAttempts.userId, userId))
        .orderBy(desc(speakingAttempts.createdAt))
        .limit(limit),
      db
        .select({ ...reading, at: readingAttempts.startedAt })
        .from(readingAttempts)
        .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId))
        .where(eq(readingAttempts.userId, userId))
        .orderBy(desc(readingAttempts.startedAt))
        .limit(limit),
      db
        .select({
          ...reading,
          at: sql<Date>`${readingAttempts.checkedAt}`.mapWith(readingAttempts.checkedAt),
        })
        .from(readingAttempts)
        .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId))
        .where(and(eq(readingAttempts.userId, userId), isNotNull(readingAttempts.checkedAt)))
        .orderBy(desc(readingAttempts.checkedAt))
        .limit(limit),
    ]);
  const events: ActivityEvent[] = [
    ...reviews.map((row) => ({ ...row, kind: "reviewed" as const, at: new Date(row.at) })),
    ...saves.map((row) => ({ ...row, kind: "saved" as const, at: new Date(row.at) })),
    ...assessed.map((row) => ({ ...row, kind: "writing_assessed" as const })),
    ...finished.map((row) => ({ ...row, kind: "writing_finished" as const })),
    ...started.map((row) => ({ ...row, kind: "writing_started" as const })),
    ...speaking.map((row) => ({ ...row, kind: "speaking_saved" as const })),
    ...checked.map((row) => ({ ...row, kind: "reading_checked" as const })),
    ...opened.map((row) => ({ ...row, kind: "reading_started" as const })),
  ];
  return events.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
}

/** An unfinished attempt older than this isn't offered on Home. */
export const UNFINISHED_DAYS = 14;

export type UnfinishedAttempt = {
  attemptId: string;
  /** The learner's title or the prompt's; the Speaking question; or the passage's title. */
  title: string;
  updatedAt: Date;
} & ({ lab: "writing" | "speaking" } | { lab: "reading"; answered: number; questions: number });

/**
 * The learner's latest unfinished attempt, or null (P12.7): a Writing draft, a Speaking answer
 * saved without its self-assessment, or an unchecked Reading attempt (P33.2), last changed in the past `UNFINISHED_DAYS`. Three reads of
 * one row, each on its `(user_id, updated_at)` index.
 */
export async function latestUnfinishedAttempt(
  userId: string,
  now: Date,
): Promise<UnfinishedAttempt | null> {
  const since = new Date(now.getTime() - UNFINISHED_DAYS * DAY_MS);
  const [[writing], [speaking], [reading]] = await Promise.all([
    db
      .select({
        attemptId: writingAttempts.id,
        title: sql<string>`coalesce(${writingAttempts.title}, ${writingPrompts.title})`,
        updatedAt: writingAttempts.updatedAt,
      })
      .from(writingAttempts)
      .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
      .where(
        and(
          eq(writingAttempts.userId, userId),
          eq(writingAttempts.status, "draft"),
          gt(writingAttempts.updatedAt, since),
        ),
      )
      .orderBy(desc(writingAttempts.updatedAt), desc(writingAttempts.id))
      .limit(1),
    db
      .select({
        attemptId: speakingAttempts.id,
        title: speakingQuestions.question,
        updatedAt: speakingAttempts.updatedAt,
      })
      .from(speakingAttempts)
      .innerJoin(speakingQuestions, eq(speakingQuestions.id, speakingAttempts.questionId))
      .where(
        and(
          eq(speakingAttempts.userId, userId),
          isNull(speakingAttempts.fluencyRating),
          gt(speakingAttempts.updatedAt, since),
        ),
      )
      .orderBy(desc(speakingAttempts.updatedAt), desc(speakingAttempts.id))
      .limit(1),
    db
      .select({
        attemptId: readingAttempts.id,
        title: readingPassages.title,
        updatedAt: readingAttempts.updatedAt,
        answered,
        questions: questionsNow,
      })
      .from(readingAttempts)
      .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId))
      .where(
        and(
          eq(readingAttempts.userId, userId),
          isNull(readingAttempts.checkedAt),
          gt(readingAttempts.updatedAt, since),
        ),
      )
      .orderBy(desc(readingAttempts.updatedAt), desc(readingAttempts.id))
      .limit(1),
  ]);
  const latest: UnfinishedAttempt[] = [
    ...(writing ? [{ lab: "writing" as const, ...writing }] : []),
    ...(speaking ? [{ lab: "speaking" as const, ...speaking }] : []),
    ...(reading ? [{ lab: "reading" as const, ...reading }] : []),
  ];
  return latest.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0] ?? null;
}
