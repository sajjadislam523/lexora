import "server-only";

import { and, desc, eq, isNull, sql } from "drizzle-orm";

import type { ReadingAnswers } from "@/reading/answers";
import type { PassageExpression } from "@/reading/schema/content";
import { TIME_UP_GRACE_SECONDS } from "@/reading/schema/vocabulary";
import { markAnswers, type QuestionResult, resultsOf } from "@/reading/marking";
import { countQuestions, isOpinionPiece, withoutAnswers } from "@/reading/questions";
import { db } from "@/server/db/client";
import {
  readingAttempts,
  readingPassages,
  readingSittings,
  readingTests,
} from "@/server/db/schema";
import { isUuid } from "@/server/repositories/ids";
import { isVisiblePassage, type ReadingPassage } from "@/server/repositories/reading-passages";

/**
 * Reading attempts (docs/specs/phase-31-reading-lab.md). Every function takes the user ID
 * explicitly; callers pass `session.user.id`, never one from the client. Every query is scoped by
 * `user_id`, so another learner's attempt, a missing one and a malformed id all read as not found.
 */

type AttemptRow = typeof readingAttempts.$inferSelect;

/**
 * An attempt as lists show it: how far it got, never the answers themselves. A sitting of a full
 * practice (Phase 35) is one of these, not three: its ID and title are the sitting's.
 */
export type ReadingAttemptSummary = Pick<
  AttemptRow,
  "id" | "correctCount" | "elapsedSeconds" | "checkedAt" | "startedAt" | "updatedAt"
> & {
  title: string;
  sitting: boolean;
  /** The attempts it stands for: itself, or the sitting's three. */
  attemptIds: string[];
  /** A sitting's score when its time ended. Null for another attempt, and before handing in. */
  correctInTime: number | null;
  /** Of the questions as they were when checked, or as they are now for an open attempt. */
  questionCount: number;
  answered: number;
};

export type OpenReadingAttempt = Pick<AttemptRow, "id" | "updatedAt"> & { answered: number };

export type ReadingAttemptWithPassage = {
  attempt: Pick<
    AttemptRow,
    "id" | "answers" | "revision" | "elapsedSeconds" | "startedAt" | "updatedAt"
  >;
  /** The sitting it belongs to, or null (Phase 35). */
  sittingId: string | null;
  /** Its questions carry no answers, reasons or evidence, also after checking. */
  passage: ReadingPassage;
  /** The score and each question's result. Null until the learner has checked the attempt. */
  result: ReadingResult | null;
};

export type ReadingResult = {
  checkedAt: Date;
  correctCount: number;
  questionCount: number;
  /** By question ID. */
  questions: Record<string, QuestionResult>;
  /** The passage's useful expressions, as it has them now. */
  expressions: PassageExpression[];
};

/** `finished`: the attempt was checked, so its answers can't change. */
export type SaveAnswersResult =
  | { status: "saved"; revision: number; updatedAt: Date }
  | { status: "stale"; revision: number }
  | { status: "finished" }
  | { status: "not_found" };

export type CheckAttemptResult =
  | { status: "checked"; correctCount: number; questionCount: number }
  /** The stored answers are newer than those the learner is looking at. */
  | { status: "stale"; revision: number }
  | { status: "not_found" };

const owned = (userId: string, attemptId: string) =>
  and(eq(readingAttempts.id, attemptId), eq(readingAttempts.userId, userId));

/**
 * An attempt on a passage practised by itself. One in a sitting (Phase 35) is checked and deleted
 * only with its sitting (reading-sittings.ts): the answers to one passage mustn't show during a test.
 */
const alone = isNull(readingAttempts.sittingId);
const ownedAlone = (userId: string, attemptId: string) => and(owned(userId, attemptId), alone);

/** Blank answers are never stored, so the keys are the answered questions. */
const answered = sql<number>`(select count(*)::int from jsonb_object_keys(${readingAttempts.answers}))`;

/** Counted in the database, so a list never reads the answer key. */
const questionsNow = sql<number>`(select sum(jsonb_array_length(g -> 'questions'))::int from jsonb_array_elements(${readingPassages.questionGroups}) as g)`;

/**
 * Keeps a sitting's answers as they were when its time ended, the first time a later save would
 * change them. The page saves at that moment, so a few seconds are allowed for the save to arrive.
 */
const ANSWERS_IN_TIME = sql`case when ${readingAttempts.answersInTime} is null and exists (select 1 from ${readingSittings} where ${readingSittings.id} = ${readingAttempts.sittingId} and now() > ${readingSittings.endsAt} + make_interval(secs => ${TIME_UP_GRACE_SECONDS})) then ${readingAttempts.answers} else ${readingAttempts.answersInTime} end`;

/**
 * Starts an attempt. Only a visible passage can be attempted: published, or a draft in local draft
 * preview (`includeDrafts`, from `showDrafts()`); never a retired one or one kept for a test. Null when it isn't visible or
 * doesn't exist.
 */
export async function createReadingAttempt(
  userId: string,
  passageId: string,
  options: { includeDrafts: boolean },
): Promise<{ id: string } | null> {
  const [passage] = await db
    .select({ id: readingPassages.id })
    .from(readingPassages)
    .where(and(eq(readingPassages.id, passageId), isVisiblePassage(options.includeDrafts)))
    .limit(1);
  if (!passage) return null;
  const [attempt] = await db
    .insert(readingAttempts)
    .values({ userId, passageId })
    .returning({ id: readingAttempts.id });
  return attempt ?? null;
}

/**
 * One of the learner's attempts with its passage, for the attempt's page. The passage's status
 * isn't checked: work on a passage retired since must still open, and one is reached only through
 * an attempt this learner already has.
 *
 * The answer key and the useful expressions are read here and leave only in `result`, which is null until the attempt is
 * checked.
 */
export async function getReadingAttemptWithPassage(
  userId: string,
  attemptId: string,
): Promise<ReadingAttemptWithPassage | null> {
  if (!isUuid(attemptId)) return null;
  const [found] = await selectWithPassage(db).where(owned(userId, attemptId)).limit(1);
  return found ? toAttemptWithPassage(found) : null;
}

/** An attempt's row with its passage, **answer key included**: only for `toAttemptWithPassage`. */
export const selectWithPassage = (from: Pick<typeof db, "select">) =>
  from
    .select({
      attempt: {
        id: readingAttempts.id,
        answers: readingAttempts.answers,
        revision: readingAttempts.revision,
        elapsedSeconds: readingAttempts.elapsedSeconds,
        startedAt: readingAttempts.startedAt,
        updatedAt: readingAttempts.updatedAt,
      },
      sittingId: readingAttempts.sittingId,
      passage: {
        id: readingPassages.id,
        title: readingPassages.title,
        summary: readingPassages.summary,
        topic: readingPassages.topic,
        difficulty: readingPassages.difficulty,
        suggestedMinutes: readingPassages.suggestedMinutes,
        status: readingPassages.status,
        paragraphs: readingPassages.paragraphs,
      },
      questionGroups: readingPassages.questionGroups,
      expressions: readingPassages.expressions,
      marks: readingAttempts.marks,
      checkedAt: readingAttempts.checkedAt,
      correctCount: readingAttempts.correctCount,
      questionCount: readingAttempts.questionCount,
    })
    .from(readingAttempts)
    .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId));

/** Leaves the answer key out until the attempt is checked. */
export function toAttemptWithPassage(
  found: Awaited<ReturnType<typeof selectWithPassage>>[number],
): ReadingAttemptWithPassage {
  const {
    attempt,
    sittingId,
    passage,
    questionGroups,
    marks,
    checkedAt,
    correctCount,
    questionCount,
  } = found;
  const { expressions } = found;
  return {
    attempt,
    sittingId,
    passage: {
      ...passage,
      questionCount: countQuestions(questionGroups),
      opinion: isOpinionPiece(questionGroups),
      groups: withoutAnswers(questionGroups),
    },
    // `reading_attempts_checked_complete`: a checked attempt always has all four.
    result:
      checkedAt && marks && correctCount !== null && questionCount !== null
        ? {
            checkedAt,
            correctCount,
            questionCount,
            questions: resultsOf(questionGroups, marks),
            expressions,
          }
        : null,
  };
}

/** The learner's latest unchecked attempt on a passage, or null. */
export async function getOpenReadingAttempt(
  userId: string,
  passageId: string,
): Promise<OpenReadingAttempt | null> {
  const [attempt] = await db
    .select({ id: readingAttempts.id, updatedAt: readingAttempts.updatedAt, answered })
    .from(readingAttempts)
    .where(
      and(
        eq(readingAttempts.userId, userId),
        eq(readingAttempts.passageId, passageId),
        alone,
        isNull(readingAttempts.checkedAt),
      ),
    )
    .orderBy(desc(readingAttempts.updatedAt), desc(readingAttempts.id))
    .limit(1);
  return attempt ?? null;
}

/**
 * The learner's Reading attempts for every list and count of them (P35.4), with a sitting's three as
 * one. Order, filter and limit it where it is used.
 */
export const readingWork = (userId: string) =>
  db
    .select({
      id: sql<string>`coalesce(${readingAttempts.sittingId}, ${readingAttempts.id})`.as("work_id"),
      sitting: sql<boolean>`${readingAttempts.sittingId} is not null`.as("work_sitting"),
      attemptIds: sql<string[]>`array_agg(${readingAttempts.id}::text)`.as("work_attempts"),
      title: sql<string>`min(coalesce(${readingTests.title}, ${readingPassages.title}))`.as(
        "work_title",
      ),
      // A sitting's attempts are checked all at once, so the sum is null until then.
      correctCount: sql<number | null>`sum(${readingAttempts.correctCount})::int`.as(
        "work_correct",
      ),
      correctInTime: sql<number | null>`min(${readingSittings.correctInTime})`.as("work_in_time"),
      questionCount:
        sql<number>`sum(coalesce(${readingAttempts.questionCount}, ${questionsNow}))::int`.as(
          "work_questions",
        ),
      answered: sql<number>`sum(${answered})::int`.as("work_answered"),
      elapsedSeconds: sql<number>`sum(${readingAttempts.elapsedSeconds})::int`.as("work_elapsed"),
      checkedAt: sql<Date | null>`max(${readingAttempts.checkedAt})`
        .mapWith(readingAttempts.checkedAt)
        .as("work_checked_at"),
      startedAt: sql<Date>`min(${readingAttempts.startedAt})`
        .mapWith(readingAttempts.startedAt)
        .as("work_started_at"),
      updatedAt: sql<Date>`max(${readingAttempts.updatedAt})`
        .mapWith(readingAttempts.updatedAt)
        .as("work_updated_at"),
    })
    .from(readingAttempts)
    .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId))
    .leftJoin(readingSittings, eq(readingSittings.id, readingAttempts.sittingId))
    .leftJoin(readingTests, eq(readingTests.id, readingSittings.testId))
    .where(eq(readingAttempts.userId, userId))
    .groupBy(sql`1`, sql`2`)
    .as("reading_work");

/** The learner's Reading attempts and sittings, the most recently changed first. */
export async function listReadingAttempts(
  userId: string,
  options: { limit: number; offset?: number },
): Promise<ReadingAttemptSummary[]> {
  const work = readingWork(userId);
  return db
    .select()
    .from(work)
    .orderBy(desc(work.updatedAt), desc(work.id))
    .limit(options.limit)
    .offset(options.offset ?? 0);
}

/** How many rows `listReadingAttempts` has for the learner, for the history's pages. */
export async function countReadingAttempts(userId: string): Promise<number> {
  return db.$count(readingWork(userId));
}

/** The timer's time, unless the stored one is longer: another tab's, for example. */
const longerTime = (elapsedSeconds: number | undefined) =>
  elapsedSeconds === undefined
    ? {}
    : {
        elapsedSeconds: sql`greatest(${readingAttempts.elapsedSeconds}, ${elapsedSeconds}::integer)`,
      };

function sameAnswers(a: ReadingAnswers, b: ReadingAnswers) {
  const ids = Object.keys(a);
  return ids.length === Object.keys(b).length && ids.every((id) => a[id] === b[id]);
}

/**
 * Saves every answer at once if they are based on the stored revision and the attempt is unchecked,
 * and bumps the revision. One conditional update decides, as for a Writing draft
 * (`saveWritingDraft`), so two tabs, a slow older request or an attempt being checked can never end
 * with older answers over newer. Saving the same answers again on the same revision is a retry
 * whose first answer was lost: it answers "saved" and writes nothing.
 *
 * `elapsedSeconds` is how long the timer has run (P33.3). It never lowers the stored time, and
 * without it that stays.
 */
export async function saveReadingAnswers(
  userId: string,
  attemptId: string,
  input: { answers: ReadingAnswers; expectedRevision: number; elapsedSeconds?: number },
): Promise<SaveAnswersResult> {
  if (!isUuid(attemptId)) return { status: "not_found" };
  const [saved] = await db
    .update(readingAttempts)
    .set({
      answers: input.answers,
      answersInTime: ANSWERS_IN_TIME,
      revision: input.expectedRevision + 1,
      ...longerTime(input.elapsedSeconds),
    })
    .where(
      and(
        owned(userId, attemptId),
        isNull(readingAttempts.checkedAt),
        eq(readingAttempts.revision, input.expectedRevision),
      ),
    )
    .returning({ revision: readingAttempts.revision, updatedAt: readingAttempts.updatedAt });
  if (saved) return { status: "saved", ...saved };

  const [current] = await db
    .select({
      answers: readingAttempts.answers,
      revision: readingAttempts.revision,
      checkedAt: readingAttempts.checkedAt,
      updatedAt: readingAttempts.updatedAt,
    })
    .from(readingAttempts)
    .where(owned(userId, attemptId))
    .limit(1);
  if (!current) return { status: "not_found" };
  if (current.checkedAt) return { status: "finished" };
  const { revision, updatedAt } = current;
  if (revision === input.expectedRevision + 1 && sameAnswers(current.answers, input.answers)) {
    return { status: "saved", revision, updatedAt };
  }
  return { status: "stale", revision };
}

/**
 * Marks the saved answers and closes the attempt (P31.4). One conditional update decides, as for a
 * save: it lands only on the revision that was read and marked, and only once. Checking an attempt
 * already checked returns its first result, so a retry whose first answer was lost is harmless.
 */
export async function checkReadingAttempt(
  userId: string,
  attemptId: string,
  { revision: expectedRevision, elapsedSeconds }: { revision: number; elapsedSeconds?: number },
): Promise<CheckAttemptResult> {
  if (!isUuid(attemptId)) return { status: "not_found" };
  const read = async () => {
    const [row] = await db
      .select({
        answers: readingAttempts.answers,
        revision: readingAttempts.revision,
        checkedAt: readingAttempts.checkedAt,
        correctCount: readingAttempts.correctCount,
        questionCount: readingAttempts.questionCount,
        questionGroups: readingPassages.questionGroups,
      })
      .from(readingAttempts)
      .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId))
      .where(ownedAlone(userId, attemptId))
      .limit(1);
    return row;
  };
  const settled = (row: Awaited<ReturnType<typeof read>>): CheckAttemptResult => {
    if (!row) return { status: "not_found" };
    const { checkedAt, correctCount, questionCount, revision } = row;
    return checkedAt && correctCount !== null && questionCount !== null
      ? { status: "checked", correctCount, questionCount }
      : { status: "stale", revision };
  };

  const current = await read();
  if (!current || current.checkedAt || current.revision !== expectedRevision) {
    return settled(current);
  }
  const marks = markAnswers(current.questionGroups, current.answers);
  const correctCount = marks.filter((mark) => mark.correct).length;
  const updated = await db
    .update(readingAttempts)
    .set({
      marks,
      correctCount,
      questionCount: marks.length,
      checkedAt: new Date(),
      ...longerTime(elapsedSeconds),
    })
    .where(
      and(
        ownedAlone(userId, attemptId),
        isNull(readingAttempts.checkedAt),
        eq(readingAttempts.revision, expectedRevision),
      ),
    )
    .returning({ id: readingAttempts.id });
  if (updated.length > 0) return { status: "checked", correctCount, questionCount: marks.length };
  // Another tab saved, checked or deleted the attempt in between.
  return settled(await read());
}

/**
 * Deletes the learner's attempt for good, checked or not (P31.5). False when the attempt is missing,
 * another learner's or its ID is malformed, and then nothing changes.
 */
export async function deleteReadingAttempt(userId: string, attemptId: string): Promise<boolean> {
  if (!isUuid(attemptId)) return false;
  const deleted = await db
    .delete(readingAttempts)
    .where(ownedAlone(userId, attemptId))
    .returning({ id: readingAttempts.id });
  return deleted.length > 0;
}
