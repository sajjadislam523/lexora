import "server-only";

import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";

import { KEY_PATTERN } from "@/language/schema/content";
import { markAnswers } from "@/reading/marking";
import { TEST_MINUTES } from "@/reading/schema/vocabulary";
import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import {
  readingAttempts,
  readingPassages,
  readingSittings,
  readingTests,
} from "@/server/db/schema";
import { isUuid } from "@/server/repositories/ids";
import {
  type ReadingAttemptWithPassage,
  selectWithPassage,
  toAttemptWithPassage,
} from "@/server/repositories/reading-attempts";

/**
 * Full practices and learners' sittings of them (docs/specs/phase-35-full-reading-practice.md). A
 * sitting holds three ordinary attempts, saved through reading-attempts.ts and handed in together
 * here. Every function about a sitting takes the user ID explicitly, from the session, and another
 * learner's sitting, a missing one and a malformed ID all read as not found.
 */

type SittingRow = typeof readingSittings.$inferSelect;

export type ReadingTest = Pick<typeof readingTests.$inferSelect, "id" | "title" | "status">;

export type ReadingSitting = Pick<
  SittingRow,
  "id" | "testId" | "startedAt" | "endsAt" | "checkedAt" | "correctInTime"
> & {
  title: string;
  /** Milliseconds until the time is over, by the database's clock; never below 0. */
  remainingMs: number;
  /** In the order of the test. No answer key before the sitting is handed in. */
  parts: ReadingAttemptWithPassage[];
};

export type HandInResult =
  | { status: "checked"; correctCount: number; questionCount: number }
  /** Newer answers are stored for a passage than those the learner is looking at. */
  | { status: "stale" }
  | { status: "not_found" };

const isVisibleTest = (includeDrafts: boolean) =>
  inArray(readingTests.status, [...visibleContentStatuses(includeDrafts)]);

const testColumns = {
  id: readingTests.id,
  title: readingTests.title,
  status: readingTests.status,
};

/** The full practices a learner may see. */
export async function listReadingTests(options: {
  includeDrafts: boolean;
}): Promise<ReadingTest[]> {
  return db
    .select(testColumns)
    .from(readingTests)
    .where(isVisibleTest(options.includeDrafts))
    .orderBy(asc(readingTests.title), asc(readingTests.id));
}

/** One full practice, or null when it doesn't exist or the learner may not see it. */
export async function getReadingTest(
  id: string,
  options: { includeDrafts: boolean },
): Promise<ReadingTest | null> {
  // The id comes from a URL. PostgreSQL rejects a NUL byte, which would look like an outage.
  if (!KEY_PATTERN.test(id)) return null;
  const [test] = await db
    .select(testColumns)
    .from(readingTests)
    .where(and(eq(readingTests.id, id), isVisibleTest(options.includeDrafts)));
  return test ?? null;
}

const owned = (userId: string, sittingId: string) =>
  and(eq(readingSittings.id, sittingId), eq(readingSittings.userId, userId));

const openSitting = (userId: string, testId: string) =>
  and(
    eq(readingSittings.userId, userId),
    eq(readingSittings.testId, testId),
    isNull(readingSittings.checkedAt),
  );

/** The learner's sitting of a test that isn't handed in yet, or null. There is one at most. */
export async function getOpenReadingSitting(
  userId: string,
  testId: string,
): Promise<{ id: string } | null> {
  const [open] = await db
    .select({ id: readingSittings.id })
    .from(readingSittings)
    .where(openSitting(userId, testId))
    .limit(1);
  return open ?? null;
}

/**
 * Starts a sitting with its three attempts, and its clock. A learner who has an open sitting of the
 * test gets that one, so a second click or a second tab never turns the clock back. Null when the
 * test isn't visible or doesn't exist.
 */
export async function startReadingSitting(
  userId: string,
  testId: string,
  options: { includeDrafts: boolean },
): Promise<{ id: string } | null> {
  return db.transaction(async (tx) => {
    const [test] = await tx
      .select({ passageIds: readingTests.passageIds })
      .from(readingTests)
      .where(and(eq(readingTests.id, testId), isVisibleTest(options.includeDrafts)))
      .limit(1);
    if (!test) return null;
    const [sitting] = await tx
      .insert(readingSittings)
      .values({ userId, testId, endsAt: sql`now() + make_interval(mins => ${TEST_MINUTES})` })
      .onConflictDoNothing()
      .returning({ id: readingSittings.id });
    if (!sitting) {
      const [open] = await tx
        .select({ id: readingSittings.id })
        .from(readingSittings)
        .where(openSitting(userId, testId))
        .limit(1);
      return open ?? null;
    }
    await tx
      .insert(readingAttempts)
      .values(test.passageIds.map((passageId) => ({ userId, passageId, sittingId: sitting.id })));
    return sitting;
  });
}

/** By the database's clock, which set the end. */
const remainingMs = sql<number>`greatest(0, floor(extract(epoch from ${readingSittings.endsAt} - now()) * 1000))::int`;

/** Its attempts in the order of the test. */
const inTestOrder = sql`array_position(${readingTests.passageIds}, ${readingAttempts.passageId})`;

/**
 * One of the learner's sittings with its passages, for its page. As for an attempt, a test or a
 * passage retired since still opens, and the answer key leaves only once it is handed in.
 */
export async function getReadingSitting(
  userId: string,
  sittingId: string,
): Promise<ReadingSitting | null> {
  if (!isUuid(sittingId)) return null;
  const [sitting] = await db
    .select({
      id: readingSittings.id,
      testId: readingSittings.testId,
      title: readingTests.title,
      startedAt: readingSittings.startedAt,
      endsAt: readingSittings.endsAt,
      checkedAt: readingSittings.checkedAt,
      correctInTime: readingSittings.correctInTime,
      remainingMs,
    })
    .from(readingSittings)
    .innerJoin(readingTests, eq(readingTests.id, readingSittings.testId))
    .where(owned(userId, sittingId))
    .limit(1);
  if (!sitting) return null;
  const rows = await selectWithPassage(db)
    .innerJoin(readingSittings, eq(readingSittings.id, readingAttempts.sittingId))
    .innerJoin(readingTests, eq(readingTests.id, readingSittings.testId))
    .where(owned(userId, sittingId))
    .orderBy(inTestOrder);
  return { ...sitting, parts: rows.map(toAttemptWithPassage) };
}

/**
 * Hands the sitting in: marks its three attempts and closes them together, or changes nothing. The
 * attempts are locked while they are marked, so a save can't slip in between. Each must be at the
 * revision the learner is looking at. Handing in again returns the first result.
 *
 * The score within the time counts the answers kept when it ended (`answers_in_time`), or the
 * stored ones when nothing was saved after it.
 */
export async function handInReadingSitting(
  userId: string,
  sittingId: string,
  revisions: Readonly<Record<string, number>>,
): Promise<HandInResult> {
  if (!isUuid(sittingId)) return { status: "not_found" };
  return db.transaction(async (tx): Promise<HandInResult> => {
    const [sitting] = await tx
      .select({ checkedAt: readingSittings.checkedAt })
      .from(readingSittings)
      .where(owned(userId, sittingId))
      .for("update");
    if (!sitting) return { status: "not_found" };
    const attempts = await tx
      .select({
        id: readingAttempts.id,
        answers: readingAttempts.answers,
        answersInTime: readingAttempts.answersInTime,
        revision: readingAttempts.revision,
        checkedAt: readingAttempts.checkedAt,
        correctCount: readingAttempts.correctCount,
        questionCount: readingAttempts.questionCount,
        questionGroups: readingPassages.questionGroups,
      })
      .from(readingAttempts)
      .innerJoin(readingPassages, eq(readingPassages.id, readingAttempts.passageId))
      .where(eq(readingAttempts.sittingId, sittingId))
      .for("update", { of: readingAttempts });
    if (sitting.checkedAt) {
      return {
        status: "checked",
        correctCount: attempts.reduce((n, { correctCount }) => n + (correctCount ?? 0), 0),
        questionCount: attempts.reduce((n, { questionCount }) => n + (questionCount ?? 0), 0),
      };
    }
    if (attempts.some(({ id, revision }) => revisions[id] !== revision)) return { status: "stale" };

    const checkedAt = new Date();
    let correctCount = 0;
    let questionCount = 0;
    let correctInTime = 0;
    for (const attempt of attempts) {
      const marks = markAnswers(attempt.questionGroups, attempt.answers);
      const correct = marks.filter((mark) => mark.correct).length;
      correctCount += correct;
      questionCount += marks.length;
      correctInTime += attempt.answersInTime
        ? markAnswers(attempt.questionGroups, attempt.answersInTime).filter((mark) => mark.correct)
            .length
        : correct;
      await tx
        .update(readingAttempts)
        .set({ marks, correctCount: correct, questionCount: marks.length, checkedAt })
        .where(eq(readingAttempts.id, attempt.id));
    }
    await tx
      .update(readingSittings)
      .set({ checkedAt, correctInTime })
      .where(eq(readingSittings.id, sittingId));
    return { status: "checked", correctCount, questionCount };
  });
}

/**
 * How long the sitting's clock still has, by the database's clock: the page asks when it opens and
 * when the learner comes back to it. Null when it isn't the learner's.
 */
export async function readingSittingRemainingMs(
  userId: string,
  sittingId: string,
): Promise<number | null> {
  if (!isUuid(sittingId)) return null;
  const [row] = await db
    .select({ remainingMs })
    .from(readingSittings)
    .where(owned(userId, sittingId))
    .limit(1);
  return row?.remainingMs ?? null;
}

/** Deletes the learner's sitting with its three attempts, handed in or not. False when not found. */
export async function deleteReadingSitting(userId: string, sittingId: string): Promise<boolean> {
  if (!isUuid(sittingId)) return false;
  const deleted = await db
    .delete(readingSittings)
    .where(owned(userId, sittingId))
    .returning({ id: readingSittings.id });
  return deleted.length > 0;
}
