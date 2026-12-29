import type { ReadingAnswers } from "./answers";
import type { QuestionGroup } from "./schema/content";

/**
 * Lexora's own marking (docs/specs/phase-31-reading-lab.md → Marking rules). One mark for each
 * right answer; nothing is taken away for a wrong or empty one. In a typed answer, capital letters,
 * extra spaces and a final full stop don't matter, nor does which apostrophe a keyboard types;
 * spelling does. Every accepted answer is listed in the passage's file, and none is over the word
 * limit, so a longer answer is always wrong. Pure.
 */

export type Mark = { question: string; answer: string; correct: boolean };

const wordsOf = (answer: string) => answer.trim().split(/\s+/).filter(Boolean);

function normalise(answer: string) {
  return wordsOf(answer)
    .join(" ")
    .replace(/\s?\.$/, "")
    .replaceAll("’", "'")
    .toLowerCase();
}

/** Whether a typed answer has more words than the question allows. */
export const isTooLong = (answer: string, maxWords: number) => wordsOf(answer).length > maxWords;

function isRight(group: QuestionGroup, index: number, answer: string) {
  if (answer.trim() === "") return false;
  if (group.type === "sentence_completion") {
    const given = normalise(answer);
    return group.questions[index]!.accept.some((accepted) => normalise(accepted) === given);
  }
  return group.questions[index]!.answer === answer;
}

/** Marks every question, in order. An answer to a question the passage doesn't have is ignored. */
export function markAnswers(groups: readonly QuestionGroup[], answers: ReadingAnswers): Mark[] {
  return groups.flatMap((group) =>
    group.questions.map(({ id }, i) => {
      const answer = Object.hasOwn(answers, id) ? answers[id]! : "";
      return { question: id, answer, correct: isRight(group, i, answer) };
    }),
  );
}

/** What a learner sees about one question after checking. */
export type QuestionResult = {
  /** Empty when the question wasn't answered. */
  answer: string;
  correct: boolean;
  /** A typed answer over the word limit, which is why it is wrong. */
  tooLong: boolean;
  /** The right answer: `true`, `b`, or every accepted wording. */
  right: string[];
  reason: string;
  /** The exact words of the passage that show it. */
  evidence: string;
};

/**
 * The results of a **checked** attempt by question ID: the marks as they were given, with today's
 * right answers, reasons and evidence. A question added since the check has no result.
 */
export function resultsOf(
  groups: readonly QuestionGroup[],
  marks: readonly Mark[],
): Record<string, QuestionResult> {
  const given = new Map(marks.map((mark) => [mark.question, mark]));
  return Object.fromEntries(
    groups.flatMap((group) =>
      group.questions.flatMap((question) => {
        const mark = given.get(question.id);
        if (!mark) return [];
        const result: QuestionResult = {
          answer: mark.answer,
          correct: mark.correct,
          tooLong:
            group.type === "sentence_completion" &&
            !mark.correct &&
            isTooLong(mark.answer, group.max_words),
          right: "accept" in question ? question.accept : [question.answer],
          reason: question.reason,
          evidence: question.evidence,
        };
        return [[question.id, result] as const];
      }),
    ),
  );
}
