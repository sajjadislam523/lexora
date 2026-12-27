import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { languageContent } from "@/language";
import {
  getSpeakingAttemptWithQuestion,
  listAnswersToQuestion,
  type AttemptedQuestion,
  type SpeakingAttempt,
} from "@/server/repositories/speaking-attempts";
import { usedExpressions, type ExpressionsUsed } from "@/server/speaking/used-expressions";

import { compareAnswers, type AnswerComparison } from "./compare-answers";

/** How many of the learner's latest answers to a question its attempts are compared with. */
const COMPARED_ANSWERS = 10;

/**
 * The attempt a page shows, with its question, or null when it couldn't be read. An unknown or
 * malformed ID and another learner's attempt are the same 404. Read once per request, for the page
 * and its title. The user ID always comes from the session.
 */
export const loadAttempt = cache(async (userId: string, attemptId: string) => {
  const read = await getSpeakingAttemptWithQuestion(userId, attemptId).then(
    (found) => ({ found }),
    (error: unknown) => {
      console.error(
        "Speaking attempt failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    },
  );
  if (!read) return null;
  // Outside the guard above: notFound() works by throwing.
  if (!read.found) notFound();
  return read.found;
});

/**
 * The attempt beside the learner's other answers to its question (Phase 23), or null when they
 * couldn't be read: the rest of the attempt's page works without them.
 */
export async function loadComparison(
  userId: string,
  attempt: Pick<SpeakingAttempt, "id" | "questionId">,
): Promise<AnswerComparison | null> {
  try {
    const { answers, total } = await listAnswersToQuestion(
      userId,
      attempt.questionId,
      attempt.id,
      COMPARED_ANSWERS,
    );
    return compareAnswers(answers, total, attempt.id);
  } catch (error) {
    console.error("Speaking answers failed to load", error instanceof Error ? error.name : "error");
    return null;
  }
}

/**
 * The question's useful expressions found in the attempt's saved transcript (Phase 26), or null when
 * they couldn't be read: the rest of the attempt's page works without them.
 */
export async function loadExpressionsUsed(
  { transcript }: Pick<SpeakingAttempt, "transcript">,
  question: Pick<AttemptedQuestion, "part" | "topic">,
): Promise<ExpressionsUsed | null> {
  try {
    return await usedExpressions(transcript ?? "", question, languageContent);
  } catch (error) {
    console.error("Expressions used failed to load", error instanceof Error ? error.name : "error");
    return null;
  }
}
