import { ANSWER_MAX_CHARS } from "./schema/vocabulary";

/** A learner's answers by question ID. A question without one is unanswered. */
export type ReadingAnswers = Record<string, string>;

/**
 * The answers as one text, for the shared autosave (src/writing/autosave.ts), which compares and
 * repeats texts. In the questions' order, so the same answers are always the same text, whatever
 * order they were given in. Blank ones are left out.
 */
export function packAnswers(questionIds: readonly string[], answers: ReadingAnswers): string {
  return JSON.stringify(
    Object.fromEntries(
      questionIds.flatMap((id) => {
        const answer = Object.hasOwn(answers, id) ? answers[id]! : "";
        return answer.trim() === "" ? [] : [[id, answer.slice(0, ANSWER_MAX_CHARS)]];
      }),
    ),
  );
}

export const unpackAnswers = (text: string) => JSON.parse(text) as ReadingAnswers;

export const countAnswered = (answers: ReadingAnswers) =>
  Object.values(answers).filter((answer) => answer.trim() !== "").length;
