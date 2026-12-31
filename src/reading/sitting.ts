import type { QuestionResult } from "./marking";
import { countQuestions, type OpenQuestionGroup } from "./questions";
import { READING_QUESTION_TYPES, type ReadingQuestionType } from "./schema/vocabulary";

/** A full practice's numbers (Phase 35), counted from its three passages. Pure. */

/** The number of each passage's first question: numbered through, from 1. */
export function firstOfEach(parts: readonly { groups: readonly OpenQuestionGroup[] }[]): number[] {
  let next = 1;
  return parts.map(({ groups }) => {
    const first = next;
    next += countQuestions(groups);
    return first;
  });
}

export type TypeScore = { type: ReadingQuestionType; correct: number; total: number };

/**
 * How each question type went, in the order of the format; a type the test doesn't have is left
 * out. Only marked questions count: one added to a passage since has no mark.
 */
export function scoreByType(
  parts: readonly {
    groups: readonly OpenQuestionGroup[];
    questions: Readonly<Record<string, Pick<QuestionResult, "correct">>>;
  }[],
): TypeScore[] {
  return READING_QUESTION_TYPES.flatMap((type) => {
    const marks = parts.flatMap(({ groups, questions }) =>
      groups
        .filter((group) => group.type === type)
        .flatMap((group) =>
          group.questions.flatMap(({ id }) =>
            Object.hasOwn(questions, id) ? [questions[id]!.correct] : [],
          ),
        ),
    );
    return marks.length > 0
      ? [{ type, correct: marks.filter(Boolean).length, total: marks.length }]
      : [];
  });
}

/**
 * What a list adds to a sitting's score: ", 24 within the time", or nothing when that is the same
 * score, or there is no sitting.
 */
export const inTimeText = ({
  correctCount,
  correctInTime,
}: {
  correctCount: number | null;
  correctInTime: number | null;
}) =>
  correctInTime === null || correctInTime === correctCount
    ? ""
    : `, ${correctInTime} within the time`;
