import "server-only";

import {
  listFinishedAnswersToPrompt,
  listLatestWritingAssessments,
  type FinishedAnswer,
  type WritingAttempt,
} from "@/server/repositories/writing-attempts";
import type { Ratings } from "@/writing/self-assessment";

export type AnswerComparison = {
  /** Newest first, the page's own among them. */
  answers: (Omit<FinishedAnswer, "previousDraft"> & {
    /** The learner's latest self-assessment of it; null without one. */
    ratings: Ratings | null;
    current: boolean;
  })[];
  /** How many finished answers there are, listed or not. */
  total: number;
  /** The text of the answer finished just before the page's own, when it has any. */
  previous: { number: number; draft: string } | null;
};

/** How many of the learner's latest answers to a prompt a finished attempt is compared with. */
const COMPARED_ANSWERS = 10;

/**
 * A finished attempt beside the learner's other finished answers to its prompt (Phase 24), or null
 * when they couldn't be read: the rest of the attempt's page works without them. The user ID comes
 * from the session.
 */
export async function loadComparison(
  userId: string,
  attempt: Pick<WritingAttempt, "id" | "promptId">,
): Promise<AnswerComparison | null> {
  try {
    const { answers, total } = await listFinishedAnswersToPrompt(
      userId,
      attempt.promptId,
      attempt.id,
      COMPARED_ANSWERS,
    );
    const latest = new Map(
      (
        await listLatestWritingAssessments(
          userId,
          answers.map(({ id }) => id),
        )
      ).map(({ attemptId, createdAt: _createdAt, ...ratings }) => [attemptId, ratings]),
    );
    const before = answers.find((answer) => answer.previousDraft?.trim());
    return {
      answers: answers.map(({ previousDraft: _previousDraft, ...answer }) => ({
        ...answer,
        ratings: latest.get(answer.id) ?? null,
        current: answer.id === attempt.id,
      })),
      total,
      previous: before ? { number: before.number, draft: before.previousDraft! } : null,
    };
  } catch (error) {
    console.error("Writing answers failed to load", error instanceof Error ? error.name : "error");
    return null;
  }
}
