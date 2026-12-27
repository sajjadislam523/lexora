import "server-only";

import { and, count, desc, eq, inArray, lte, or, sql } from "drizzle-orm";

import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import { speakingAttempts, speakingQuestions } from "@/server/db/schema";
import { isUuid } from "@/server/repositories/ids";
import type { SpeakingAudioStorageType } from "@/speaking/schema/vocabulary";

/**
 * Speaking attempts (.devloop/SPEC.md → Speaking API). Every function takes the user ID explicitly;
 * callers pass `session.user.id`, never one from the client. Every query is scoped by `user_id`, so
 * another learner's attempt, a missing one and a malformed id all read as not found. Endpoints
 * validate input with `SPEAKING_ATTEMPT_LIMITS` and `SPEAKING_RATING_RANGE`; the database checks
 * are the backstop.
 *
 * No audio passes through here: an attempt holds only a reference to a recording in the browser.
 */

export type SpeakingAttempt = typeof speakingAttempts.$inferSelect;

/** A self-assessment, by column name: all four ratings or none. */
export type SpeakingRatings = {
  fluencyRating: number;
  vocabularyRating: number;
  grammarRating: number;
  pronunciationRating: number;
};

type SpeakingRatingColumn = keyof SpeakingRatings;

/** Where the browser keeps the recording: both fields or neither. */
export type SpeakingAudioReference = {
  audioStorageType: SpeakingAudioStorageType;
  audioStorageKey: string;
};

export type SpeakingAttemptInput = {
  questionId: string;
  /** 0 when there is no recording. */
  durationSeconds: number;
  transcript?: string | null;
  audio?: SpeakingAudioReference | null;
  ratings?: SpeakingRatings | null;
  notes?: string | null;
};

/** An omitted field keeps its stored value; null clears it. */
export type SpeakingAttemptChanges = {
  transcript?: string | null;
  ratings?: SpeakingRatings | null;
  notes?: string | null;
};

/** An attempt as lists show it: never the transcript or notes. */
const summaryColumns = {
  id: speakingAttempts.id,
  questionId: speakingAttempts.questionId,
  audioStorageType: speakingAttempts.audioStorageType,
  audioStorageKey: speakingAttempts.audioStorageKey,
  durationSeconds: speakingAttempts.durationSeconds,
  fluencyRating: speakingAttempts.fluencyRating,
  vocabularyRating: speakingAttempts.vocabularyRating,
  grammarRating: speakingAttempts.grammarRating,
  pronunciationRating: speakingAttempts.pronunciationRating,
  createdAt: speakingAttempts.createdAt,
  updatedAt: speakingAttempts.updatedAt,
  part: speakingQuestions.part,
  question: speakingQuestions.question,
};

export type SpeakingAttemptSummary = Omit<SpeakingAttempt, "userId" | "transcript" | "notes"> & {
  part: (typeof speakingQuestions.$inferSelect)["part"];
  question: string;
};

const owned = (userId: string, attemptId: string) =>
  and(eq(speakingAttempts.id, attemptId), eq(speakingAttempts.userId, userId));

/** Always all four columns, so one self-assessment never mixes with another. */
const ratingColumns = (ratings: SpeakingRatings | null) => ({
  fluencyRating: ratings?.fluencyRating ?? null,
  vocabularyRating: ratings?.vocabularyRating ?? null,
  grammarRating: ratings?.grammarRating ?? null,
  pronunciationRating: ratings?.pronunciationRating ?? null,
});

/**
 * Saves a new attempt (P11.7). Only a visible question can be attempted: published, or a draft in
 * local draft preview (`includeDrafts`, from `showDrafts()`); never a retired one. Null when the
 * question isn't visible or doesn't exist. The question, duration and audio reference are fixed
 * from here on.
 *
 * A recording is one attempt: its key is random, so saving it again means that the first answer was
 * lost on the way (P11.7b). That attempt is changed instead of saving a second one, and
 * keeps what this request leaves out: the learner may have added to it since. Two at the very
 * same moment could still both save; the learner can delete one.
 */
export async function createSpeakingAttempt(
  userId: string,
  input: SpeakingAttemptInput,
  options: { includeDrafts: boolean },
): Promise<SpeakingAttempt | null> {
  const [question] = await db
    .select({ id: speakingQuestions.id })
    .from(speakingQuestions)
    .where(
      and(
        eq(speakingQuestions.id, input.questionId),
        inArray(speakingQuestions.status, [...visibleContentStatuses(options.includeDrafts)]),
      ),
    )
    .limit(1);
  if (!question) return null;
  const again = input.audio && (await attemptWithRecording(userId, input, input.audio));
  if (again) {
    return updateSpeakingAttempt(userId, again, {
      transcript: input.transcript ?? undefined,
      ratings: input.ratings ?? undefined,
      notes: input.notes ?? undefined,
    });
  }
  const [attempt] = await db
    .insert(speakingAttempts)
    .values({
      userId,
      questionId: input.questionId,
      durationSeconds: input.durationSeconds,
      transcript: input.transcript ?? null,
      audioStorageType: input.audio?.audioStorageType ?? null,
      audioStorageKey: input.audio?.audioStorageKey ?? null,
      ...ratingColumns(input.ratings ?? null),
      notes: input.notes ?? null,
    })
    .returning();
  return attempt ?? null;
}

/** The learner's attempt on this question that already holds this recording. */
async function attemptWithRecording(
  userId: string,
  { questionId }: SpeakingAttemptInput,
  audio: SpeakingAudioReference,
): Promise<string | undefined> {
  const [found] = await db
    .select({ id: speakingAttempts.id })
    .from(speakingAttempts)
    .where(
      and(
        eq(speakingAttempts.userId, userId),
        eq(speakingAttempts.questionId, questionId),
        eq(speakingAttempts.audioStorageKey, audio.audioStorageKey),
      ),
    )
    .limit(1);
  return found?.id;
}

/** One of the learner's attempts (P11.8 open). */
export async function getSpeakingAttempt(
  userId: string,
  attemptId: string,
): Promise<SpeakingAttempt | null> {
  if (!isUuid(attemptId)) return null;
  const [attempt] = await db
    .select()
    .from(speakingAttempts)
    .where(owned(userId, attemptId))
    .limit(1);
  return attempt ?? null;
}

/** What an attempt's page shows about its question, whatever its status now. */
export type AttemptedQuestion = Pick<
  typeof speakingQuestions.$inferSelect,
  "id" | "part" | "topic" | "difficulty" | "question" | "cueCardPoints" | "status"
>;

/**
 * One of the learner's attempts with the question it answers (P11.8). A question retired since
 * still shows: the learner answered it. Its `status` says whether it can be practised again.
 */
export async function getSpeakingAttemptWithQuestion(
  userId: string,
  attemptId: string,
): Promise<{ attempt: SpeakingAttempt; question: AttemptedQuestion } | null> {
  if (!isUuid(attemptId)) return null;
  const [found] = await db
    .select({
      attempt: speakingAttempts,
      question: {
        id: speakingQuestions.id,
        part: speakingQuestions.part,
        topic: speakingQuestions.topic,
        difficulty: speakingQuestions.difficulty,
        question: speakingQuestions.question,
        cueCardPoints: speakingQuestions.cueCardPoints,
        status: speakingQuestions.status,
      },
    })
    .from(speakingAttempts)
    .innerJoin(speakingQuestions, eq(speakingQuestions.id, speakingAttempts.questionId))
    .where(owned(userId, attemptId))
    .limit(1);
  return found ?? null;
}

/**
 * The learner's attempts, newest activity first, without transcripts or notes (P11.1 recent, P11.8
 * history). Attempts on questions retired since stay listed. The history reads a page at a time (P13.6).
 */
export async function listSpeakingAttempts(
  userId: string,
  options: { limit?: number; offset?: number } = {},
): Promise<SpeakingAttemptSummary[]> {
  const query = db
    .select(summaryColumns)
    .from(speakingAttempts)
    .innerJoin(speakingQuestions, eq(speakingQuestions.id, speakingAttempts.questionId))
    .where(eq(speakingAttempts.userId, userId))
    .orderBy(desc(speakingAttempts.updatedAt), desc(speakingAttempts.id))
    .$dynamic();
  if (options.limit === undefined) return query;
  return query.limit(options.limit).offset(options.offset ?? 0);
}

/** How many attempts `listSpeakingAttempts` lists for the learner, for the history's pages (P13.6). */
export async function countSpeakingAttempts(userId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(speakingAttempts)
    .where(eq(speakingAttempts.userId, userId));
  return row?.total ?? 0;
}

/** One of the learner's answers to a question, beside their others (Phase 23). */
export type AnswerToQuestion = Pick<
  SpeakingAttempt,
  "id" | "durationSeconds" | "transcript" | "createdAt" | SpeakingRatingColumn
> & {
  /** 1 for the first answer the learner still has. Deleting one renumbers the later ones. */
  number: number;
};

/**
 * The learner's latest answers to one question, newest first, and always `attemptId` itself and
 * the answer just before it, however old (Phase 23). `total` counts them all. Answers are in the order they were made: changing an
 * old one's notes doesn't move it.
 */
export async function listAnswersToQuestion(
  userId: string,
  questionId: string,
  attemptId: string,
  limit: number,
): Promise<{ answers: AnswerToQuestion[]; total: number }> {
  const own = db
    .select({
      id: speakingAttempts.id,
      durationSeconds: speakingAttempts.durationSeconds,
      transcript: speakingAttempts.transcript,
      createdAt: speakingAttempts.createdAt,
      fluencyRating: speakingAttempts.fluencyRating,
      vocabularyRating: speakingAttempts.vocabularyRating,
      grammarRating: speakingAttempts.grammarRating,
      pronunciationRating: speakingAttempts.pronunciationRating,
      number:
        sql<number>`(row_number() over (order by ${speakingAttempts.createdAt}, ${speakingAttempts.id}))::int`.as(
          "number",
        ),
      /** The answer made after this one. */
      next: sql<
        string | null
      >`lead(${speakingAttempts.id}) over (order by ${speakingAttempts.createdAt}, ${speakingAttempts.id})`.as(
        "next",
      ),
      total: sql<number>`(count(*) over ())::int`.as("total"),
    })
    .from(speakingAttempts)
    .where(and(eq(speakingAttempts.userId, userId), eq(speakingAttempts.questionId, questionId)))
    .as("own");
  const rows = await db
    .select()
    .from(own)
    .where(
      or(
        lte(sql`${own.total} - ${own.number}`, limit - 1),
        eq(own.id, attemptId),
        eq(own.next, attemptId),
      ),
    )
    .orderBy(desc(own.number));
  return {
    answers: rows.map(({ total: _total, next: _next, ...answer }) => answer),
    total: rows[0]?.total ?? 0,
  };
}

/**
 * Changes the transcript, self-assessment or notes (P11.7, P11.8). Only the supplied fields are
 * written, in one statement: edits to different fields both survive, and on the same field the last
 * write wins (there is no autosave here, so no revision check). Nothing supplied changes nothing,
 * not even `updatedAt`. Null when the attempt isn't found.
 */
export async function updateSpeakingAttempt(
  userId: string,
  attemptId: string,
  changes: SpeakingAttemptChanges,
): Promise<SpeakingAttempt | null> {
  if (!isUuid(attemptId)) return null;
  const set = {
    ...(changes.transcript === undefined ? {} : { transcript: changes.transcript }),
    ...(changes.ratings === undefined ? {} : ratingColumns(changes.ratings)),
    ...(changes.notes === undefined ? {} : { notes: changes.notes }),
  };
  if (Object.keys(set).length === 0) return getSpeakingAttempt(userId, attemptId);
  const [updated] = await db
    .update(speakingAttempts)
    .set(set)
    .where(owned(userId, attemptId))
    .returning();
  return updated ?? null;
}

/**
 * Deletes the learner's attempt for good (P11.8); false when it isn't found. The recording is in
 * the browser, out of the server's reach: the client removes it by the `audioStorageKey` it got
 * from reading or listing the attempt, after a success or a 404.
 */
export async function deleteSpeakingAttempt(userId: string, attemptId: string): Promise<boolean> {
  if (!isUuid(attemptId)) return false;
  const deleted = await db
    .delete(speakingAttempts)
    .where(owned(userId, attemptId))
    .returning({ id: speakingAttempts.id });
  return deleted.length > 0;
}
