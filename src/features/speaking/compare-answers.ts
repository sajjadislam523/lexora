import type { AnswerToQuestion } from "@/server/repositories/speaking-attempts";
import { countWords } from "@/writing/word-count";

/** The learner's answers to one question, side by side (Phase 23). Pure. */

/** An answer's row: figures only, so the other answers' words stay on the server. */
export type ComparedAnswer = Omit<AnswerToQuestion, "transcript"> & {
  /** Null without a transcript, which isn't the same as no words. */
  words: number | null;
  current: boolean;
};

export type AnswerComparison = {
  /** Newest first, the page's own among them. */
  answers: ComparedAnswer[];
  /** How many answers there are, listed or not. */
  total: number;
  /** The transcript of the answer just before the page's own, when it has one. */
  previous: { number: number; transcript: string } | null;
};

export function compareAnswers(
  answers: AnswerToQuestion[],
  total: number,
  attemptId: string,
): AnswerComparison {
  const current = answers.find((answer) => answer.id === attemptId);
  const before = current && answers.find((answer) => answer.number === current.number - 1);
  return {
    answers: answers.map(({ transcript, ...answer }) => ({
      ...answer,
      words: transcript?.trim() ? countWords(transcript) : null,
      current: answer.id === attemptId,
    })),
    total,
    previous: before?.transcript?.trim()
      ? { number: before.number, transcript: before.transcript }
      : null,
  };
}
