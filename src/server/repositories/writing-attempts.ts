import "server-only";

import { and, count, desc, eq, inArray, lte, ne, or, sql } from "drizzle-orm";

import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import { writingAssessments, writingAttempts, writingPrompts } from "@/server/db/schema";
import { isUuid } from "@/server/repositories/ids";
import { writingPromptColumns, type WritingPrompt } from "@/server/repositories/writing-prompts";
import { countWords } from "@/writing/word-count";

/**
 * Writing attempts and their self-assessments (.devloop/SPEC.md → Writing API). Every function
 * takes the user ID explicitly; callers pass `session.user.id`, never one from the client. Every
 * query is scoped by `user_id`, so another learner's attempt, a missing one and a malformed id all
 * read as not found. Endpoints validate input with `WRITING_ATTEMPT_LIMITS`; the database checks
 * are the backstop.
 */

export type WritingAttempt = typeof writingAttempts.$inferSelect;
export type WritingAssessment = typeof writingAssessments.$inferSelect;

/** An attempt without its draft text, or its owner: the caller already knows who that is. */
const attemptColumns = {
  id: writingAttempts.id,
  promptId: writingAttempts.promptId,
  title: writingAttempts.title,
  revision: writingAttempts.revision,
  status: writingAttempts.status,
  startedAt: writingAttempts.startedAt,
  completedAt: writingAttempts.completedAt,
  elapsedSeconds: writingAttempts.elapsedSeconds,
  wordCount: writingAttempts.wordCount,
  createdAt: writingAttempts.createdAt,
  updatedAt: writingAttempts.updatedAt,
};

/** An attempt as lists show it: never the draft text. */
const summaryColumns = {
  ...attemptColumns,
  taskType: writingPrompts.taskType,
  promptTitle: writingPrompts.title,
};

export type WritingAttemptSummary = Omit<WritingAttempt, "userId" | "draft"> & {
  taskType: (typeof writingPrompts.$inferSelect)["taskType"];
  promptTitle: string;
};

/** An attempt as its own page shows it, with the prompt it answers. */
export type WritingAttemptWithPrompt = {
  attempt: Omit<WritingAttempt, "userId">;
  prompt: WritingPrompt;
};

/** What a prompt's page says about the attempt a learner can continue. */
export type UnfinishedWritingAttempt = Pick<
  WritingAttempt,
  "id" | "status" | "completedAt" | "wordCount" | "updatedAt"
>;

export type WritingAssessmentInput = Pick<
  typeof writingAssessments.$inferInsert,
  "taskAchievementResponse" | "coherenceCohesion" | "lexicalResource" | "grammarAccuracy" | "notes"
>;

export type SaveDraftResult =
  | { status: "saved"; revision: number; updatedAt: Date }
  | { status: "stale"; revision: number }
  | { status: "finished" }
  | { status: "not_found" };

/** `finished`: the attempt is archived, so it can't be completed. */
export type CompleteAttemptResult =
  | { status: "completed"; attempt: Omit<WritingAttempt, "userId" | "draft"> }
  | { status: "finished" }
  | { status: "not_found" };

const owned = (userId: string, attemptId: string) =>
  and(eq(writingAttempts.id, attemptId), eq(writingAttempts.userId, userId));

/**
 * Starts an attempt (P9.4). Only a visible prompt can be attempted: published, or a draft in local
 * draft preview (`includeDrafts`, from `showDrafts()`); never a retired one. Null when the prompt
 * isn't visible or doesn't exist.
 */
export async function createWritingAttempt(
  userId: string,
  input: { promptId: string; title?: string | null },
  options: { includeDrafts: boolean },
): Promise<WritingAttempt | null> {
  const [prompt] = await db
    .select({ id: writingPrompts.id })
    .from(writingPrompts)
    .where(
      and(
        eq(writingPrompts.id, input.promptId),
        inArray(writingPrompts.status, [...visibleContentStatuses(options.includeDrafts)]),
      ),
    )
    .limit(1);
  if (!prompt) return null;
  const [attempt] = await db
    .insert(writingAttempts)
    .values({ userId, promptId: input.promptId, title: input.title ?? null })
    .returning();
  return attempt ?? null;
}

/**
 * One of the learner's attempts with its prompt, for the attempt's page. The prompt's status isn't
 * checked: work on a prompt retired since must still open. That can't expose other prompts, because
 * one is reached only through an attempt this learner already has, never by a prompt's own ID.
 */
export async function getWritingAttemptWithPrompt(
  userId: string,
  attemptId: string,
): Promise<WritingAttemptWithPrompt | null> {
  if (!isUuid(attemptId)) return null;
  const [found] = await db
    .select({
      attempt: { ...attemptColumns, draft: writingAttempts.draft },
      prompt: writingPromptColumns,
    })
    .from(writingAttempts)
    .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
    .where(owned(userId, attemptId))
    .limit(1);
  return found ?? null;
}

/**
 * The learner's latest unfinished attempt on a prompt, or null. Latest by last change, as the
 * dashboard orders them. Completed and archived attempts are never offered to continue.
 */
export async function getUnfinishedWritingAttempt(
  userId: string,
  promptId: string,
): Promise<UnfinishedWritingAttempt | null> {
  const [attempt] = await db
    .select({
      id: writingAttempts.id,
      status: writingAttempts.status,
      completedAt: writingAttempts.completedAt,
      wordCount: writingAttempts.wordCount,
      updatedAt: writingAttempts.updatedAt,
    })
    .from(writingAttempts)
    .where(
      and(
        eq(writingAttempts.userId, userId),
        eq(writingAttempts.promptId, promptId),
        eq(writingAttempts.status, "draft"),
      ),
    )
    .orderBy(desc(writingAttempts.updatedAt), desc(writingAttempts.id))
    .limit(1);
  return attempt ?? null;
}

/** One of the learner's attempts, whatever its status. */
export async function getWritingAttempt(
  userId: string,
  attemptId: string,
): Promise<WritingAttempt | null> {
  if (!isUuid(attemptId)) return null;
  const [attempt] = await db
    .select()
    .from(writingAttempts)
    .where(owned(userId, attemptId))
    .limit(1);
  return attempt ?? null;
}

/**
 * The learner's attempts, newest activity first, without draft text (P9.1 recent, P9.9 history).
 * Archived attempts are hidden; attempts on prompts retired since stay listed. The history reads a page at a time (P13.6).
 */
export async function listWritingAttempts(
  userId: string,
  options: { limit?: number; offset?: number } = {},
): Promise<WritingAttemptSummary[]> {
  const query = db
    .select(summaryColumns)
    .from(writingAttempts)
    .innerJoin(writingPrompts, eq(writingPrompts.id, writingAttempts.promptId))
    .where(and(eq(writingAttempts.userId, userId), ne(writingAttempts.status, "archived")))
    .orderBy(desc(writingAttempts.updatedAt), desc(writingAttempts.id))
    .$dynamic();
  if (options.limit === undefined) return query;
  return query.limit(options.limit).offset(options.offset ?? 0);
}

/** How many attempts `listWritingAttempts` lists for the learner, for the history's pages (P13.6). */
export async function countWritingAttempts(userId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(writingAttempts)
    .where(and(eq(writingAttempts.userId, userId), ne(writingAttempts.status, "archived")));
  return row?.total ?? 0;
}

/** One of the learner's finished answers to a prompt, beside their others (Phase 24). */
export type FinishedAnswer = Pick<WritingAttempt, "id" | "elapsedSeconds" | "wordCount"> & {
  completedAt: Date;
  /** 1 for the first answer the learner still has. Deleting one renumbers the later ones. */
  number: number;
  /** The text of the answer finished just before the one asked for; null on every other. */
  previousDraft: string | null;
};

/**
 * The learner's latest finished answers to one prompt, newest first, and always `attemptId` itself
 * and the answer finished just before it, however old (Phase 24). `total` counts them all. In the
 * order they were finished. Unfinished and archived attempts are left out, so an `attemptId` that
 * isn't completed finds only the others.
 */
export async function listFinishedAnswersToPrompt(
  userId: string,
  promptId: string,
  attemptId: string,
  limit: number,
): Promise<{ answers: FinishedAnswer[]; total: number }> {
  const inOrder = sql`(order by ${writingAttempts.completedAt}, ${writingAttempts.id})`;
  const own = db
    .select({
      id: writingAttempts.id,
      elapsedSeconds: writingAttempts.elapsedSeconds,
      wordCount: writingAttempts.wordCount,
      completedAt: writingAttempts.completedAt,
      draft: writingAttempts.draft,
      number: sql<number>`(row_number() over ${inOrder})::int`.as("number"),
      /** The answer finished after this one. */
      next: sql<string | null>`lead(${writingAttempts.id}) over ${inOrder}`.as("next"),
      total: sql<number>`(count(*) over ())::int`.as("total"),
    })
    .from(writingAttempts)
    .where(
      and(
        eq(writingAttempts.userId, userId),
        eq(writingAttempts.promptId, promptId),
        eq(writingAttempts.status, "completed"),
      ),
    )
    .as("own");
  const rows = await db
    .select({
      id: own.id,
      elapsedSeconds: own.elapsedSeconds,
      wordCount: own.wordCount,
      completedAt: own.completedAt,
      number: own.number,
      previousDraft: sql<string | null>`case when ${own.next} = ${attemptId} then ${own.draft} end`,
      total: own.total,
    })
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
    // `writing_attempts_completion`: a completed attempt always has its completion time.
    answers: rows.map(({ total: _total, ...row }) => ({ ...row, completedAt: row.completedAt! })),
    total: rows[0]?.total ?? 0,
  };
}

/**
 * Saves the draft (P9.6a) if it is based on the stored revision and the attempt is unfinished, and
 * bumps the revision. One conditional update decides: Postgres re-checks both conditions after
 * waiting for the row lock, so two tabs, a slow older request or an attempt being completed can
 * never end with older text over newer. The read after it only explains why nothing was written.
 *
 * Saving the same text again on the same revision is a retry whose first answer was lost: the row
 * already holds that save, so it answers "saved" and writes nothing.
 *
 * Words are counted here, so a stored count always matches its text. `elapsedSeconds` is the
 * attempt's total writing time: it never goes down, and omitting it keeps the stored value.
 */
export async function saveWritingDraft(
  userId: string,
  attemptId: string,
  input: { draft: string; elapsedSeconds?: number; expectedRevision: number },
): Promise<SaveDraftResult> {
  if (!isUuid(attemptId)) return { status: "not_found" };
  const [saved] = await db
    .update(writingAttempts)
    .set({
      draft: input.draft,
      wordCount: countWords(input.draft),
      revision: input.expectedRevision + 1,
      ...(input.elapsedSeconds === undefined
        ? {}
        : {
            elapsedSeconds: sql`greatest(${writingAttempts.elapsedSeconds}, ${input.elapsedSeconds})`,
          }),
    })
    .where(
      and(
        owned(userId, attemptId),
        eq(writingAttempts.status, "draft"),
        eq(writingAttempts.revision, input.expectedRevision),
      ),
    )
    .returning({ revision: writingAttempts.revision, updatedAt: writingAttempts.updatedAt });
  if (saved) return { status: "saved", ...saved };

  const [current] = await db
    .select({
      status: writingAttempts.status,
      revision: writingAttempts.revision,
      draft: writingAttempts.draft,
      updatedAt: writingAttempts.updatedAt,
    })
    .from(writingAttempts)
    .where(owned(userId, attemptId))
    .limit(1);
  if (!current) return { status: "not_found" };
  if (current.status !== "draft") return { status: "finished" };
  const { revision, updatedAt } = current;
  if (revision === input.expectedRevision + 1 && current.draft === input.draft) {
    return { status: "saved", revision, updatedAt };
  }
  return { status: "stale", revision };
}

/**
 * Completes a draft attempt (P10.9a). One conditional update decides, as for a save. Completing an
 * attempt already completed returns it unchanged, with its first completion time, so a retry whose
 * first answer was lost is harmless. An archived attempt is refused. The draft, revision and
 * assessments are untouched. `elapsedSeconds` never lowers the stored writing time.
 */
export async function completeWritingAttempt(
  userId: string,
  attemptId: string,
  input: { elapsedSeconds: number },
): Promise<CompleteAttemptResult> {
  if (!isUuid(attemptId)) return { status: "not_found" };
  const [completed] = await db
    .update(writingAttempts)
    .set({
      status: "completed",
      completedAt: new Date(),
      elapsedSeconds: sql`greatest(${writingAttempts.elapsedSeconds}, ${input.elapsedSeconds})`,
    })
    .where(and(owned(userId, attemptId), eq(writingAttempts.status, "draft")))
    .returning(attemptColumns);
  if (completed) return { status: "completed", attempt: completed };

  const [current] = await db
    .select(attemptColumns)
    .from(writingAttempts)
    .where(owned(userId, attemptId))
    .limit(1);
  if (!current) return { status: "not_found" };
  return current.status === "completed"
    ? { status: "completed", attempt: current }
    : { status: "finished" };
}

/**
 * Deletes the learner's attempt for good (P9.9b), whatever its status (.devloop/SPEC.md → W8: a
 * completed attempt can be deleted too). Its self-assessments go with it through the cascade on
 * `writing_assessments_attempt_owner_fk`; its prompt stays. False when the attempt is missing,
 * another learner's or its ID is malformed, and then nothing changes.
 */
export async function deleteWritingAttempt(userId: string, attemptId: string): Promise<boolean> {
  if (!isUuid(attemptId)) return false;
  const deleted = await db
    .delete(writingAttempts)
    .where(owned(userId, attemptId))
    .returning({ id: writingAttempts.id });
  return deleted.length > 0;
}

/**
 * Adds a self-assessment of the learner's attempt (P10.7a). A reassessment adds a row and never
 * replaces one. The composite FK `writing_assessments_attempt_owner_fk` also guarantees, in the
 * database, that the assessment's owner is the attempt's owner.
 */
export async function addWritingAssessment(
  userId: string,
  attemptId: string,
  input: WritingAssessmentInput,
): Promise<WritingAssessment | null> {
  if (!isUuid(attemptId)) return null;
  const [attempt] = await db
    .select({ id: writingAttempts.id })
    .from(writingAttempts)
    .where(owned(userId, attemptId))
    .limit(1);
  if (!attempt) return null;
  const [assessment] = await db
    .insert(writingAssessments)
    .values({
      attemptId,
      userId,
      taskAchievementResponse: input.taskAchievementResponse,
      coherenceCohesion: input.coherenceCohesion,
      lexicalResource: input.lexicalResource,
      grammarAccuracy: input.grammarAccuracy,
      notes: input.notes ?? null,
    })
    .returning();
  return assessment ?? null;
}

/**
 * The self-assessments of one of the learner's attempts, newest first, so `[0]` is the latest
 * (P10.7b latest and history, P12.2 progress).
 */
export async function listWritingAssessments(
  userId: string,
  attemptId: string,
): Promise<WritingAssessment[]> {
  if (!isUuid(attemptId)) return [];
  return db
    .select()
    .from(writingAssessments)
    .where(and(eq(writingAssessments.attemptId, attemptId), eq(writingAssessments.userId, userId)))
    .orderBy(desc(writingAssessments.createdAt), desc(writingAssessments.id));
}

/** The latest self-assessment of one attempt, as the history shows it: ratings and date, no notes. */
export type LatestWritingAssessment = Pick<
  WritingAssessment,
  | "attemptId"
  | "taskAchievementResponse"
  | "coherenceCohesion"
  | "lexicalResource"
  | "grammarAccuracy"
  | "createdAt"
>;

/**
 * The latest self-assessment of each of the learner's attempts that has one (P10.7c), in no
 * particular order. Ratings and date only: notes stay on the attempt's page. One query, with
 * `distinct on (attempt_id)` and the same newest-first order as `listWritingAssessments`, so both
 * agree on which is the latest.
 */
export async function listLatestWritingAssessments(
  userId: string,
  attemptIds: string[],
): Promise<LatestWritingAssessment[]> {
  if (attemptIds.length === 0) return [];
  return db
    .selectDistinctOn([writingAssessments.attemptId], {
      attemptId: writingAssessments.attemptId,
      taskAchievementResponse: writingAssessments.taskAchievementResponse,
      coherenceCohesion: writingAssessments.coherenceCohesion,
      lexicalResource: writingAssessments.lexicalResource,
      grammarAccuracy: writingAssessments.grammarAccuracy,
      createdAt: writingAssessments.createdAt,
    })
    .from(writingAssessments)
    .where(
      and(eq(writingAssessments.userId, userId), inArray(writingAssessments.attemptId, attemptIds)),
    )
    .orderBy(
      writingAssessments.attemptId,
      desc(writingAssessments.createdAt),
      desc(writingAssessments.id),
    );
}
