import type { QuestionGroup } from "./schema/content";
import type { OptionId, ReadingQuestionType } from "./schema/vocabulary";

/**
 * A passage's questions as a learner sees them **before** checking: no answers, reasons or
 * evidence. The only shape of a question that may reach the browser until then.
 */
export type OpenQuestionGroup =
  | { type: "true_false_not_given"; questions: { id: string; statement: string }[] }
  | {
      type: "multiple_choice";
      questions: { id: string; question: string; options: Record<OptionId, string> }[];
    }
  | {
      type: "sentence_completion";
      /** The longest answer allowed, in words. */
      maxWords: number;
      questions: { id: string; sentence: string }[];
    };

/**
 * Leaves the answer key out. Each field is named, so a field added to the format later stays out
 * until someone adds it here.
 */
export function withoutAnswers(groups: readonly QuestionGroup[]): OpenQuestionGroup[] {
  return groups.map((group): OpenQuestionGroup => {
    switch (group.type) {
      case "true_false_not_given":
        return {
          type: group.type,
          questions: group.questions.map(({ id, statement }) => ({ id, statement })),
        };
      case "multiple_choice":
        return {
          type: group.type,
          questions: group.questions.map(({ id, question, options }) => ({
            id,
            question,
            options: { a: options.a, b: options.b, c: options.c, d: options.d },
          })),
        };
      case "sentence_completion":
        return {
          type: group.type,
          maxWords: group.max_words,
          questions: group.questions.map(({ id, sentence }) => ({ id, sentence })),
        };
    }
  });
}

type Counted = { type: ReadingQuestionType; questions: readonly unknown[] };

export const countQuestions = (groups: readonly Counted[]) =>
  groups.reduce((total, group) => total + group.questions.length, 0);

/** The number of each group's first question: questions are numbered across the groups, from 1. */
export function firstNumbers(groups: readonly Counted[]): number[] {
  let next = 1;
  return groups.map((group) => {
    const first = next;
    next += group.questions.length;
    return first;
  });
}
