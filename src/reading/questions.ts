import type { QuestionGroup } from "./schema/content";
import {
  GAP,
  type OptionId,
  type ParagraphId,
  type ReadingQuestionType,
} from "./schema/vocabulary";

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
    }
  | { type: "yes_no_not_given"; questions: { id: string; statement: string }[] }
  | {
      type: "summary_completion";
      /** The longest answer allowed, in words. */
      maxWords: number;
      title: string;
      /** Has a gap for each question, in order. */
      text: string;
      questions: { id: string }[];
    }
  | {
      type: "matching_headings";
      /** Numbered by HEADING_IDS, in this order. */
      headings: string[];
      questions: { id: string; paragraph: ParagraphId }[];
    }
  | { type: "matching_information"; questions: { id: string; statement: string }[] };

/**
 * Leaves the answer key out. Each field is named, so a field added to the format later stays out
 * until someone adds it here.
 */
export function withoutAnswers(groups: readonly QuestionGroup[]): OpenQuestionGroup[] {
  return groups.map((group): OpenQuestionGroup => {
    switch (group.type) {
      case "true_false_not_given":
      case "yes_no_not_given":
      case "matching_information":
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
      case "summary_completion":
        return {
          type: group.type,
          maxWords: group.max_words,
          title: group.title,
          text: group.text,
          questions: group.questions.map(({ id }) => ({ id })),
        };
      case "matching_headings":
        return {
          type: group.type,
          headings: group.headings,
          questions: group.questions.map(({ id, paragraph }) => ({ id, paragraph })),
        };
    }
  });
}

type Counted = { type: ReadingQuestionType; questions: readonly unknown[] };

export const countQuestions = (groups: readonly Counted[]) =>
  groups.reduce((total, group) => total + group.questions.length, 0);

/**
 * The number of each group's first question: questions are numbered across the groups, from 1, or
 * from the passage's first number in a full practice (Phase 35).
 */
export function firstNumbers(groups: readonly Counted[], from = 1): number[] {
  let next = from;
  return groups.map((group) => {
    const first = next;
    next += group.questions.length;
    return first;
  });
}

/**
 * Whether the passage argues its writer's view (Phase 34): the only kind with Yes / No / Not Given
 * questions, so nothing else has to say it.
 */
export const isOpinionPiece = (groups: readonly Counted[]) =>
  groups.some((group) => group.type === "yes_no_not_given");

/** Whether the passage shows its paragraphs' letters: only when a question names one (P34.3). */
export const hasLetters = (groups: readonly Counted[]) =>
  groups.some(({ type }) => type === "matching_headings" || type === "matching_information");

/**
 * The sentence of a summary that has the gap, with only that gap in it: the others show the number
 * of their question. It names the gap's field, and stands beside its result.
 */
export function gapSentence(text: string, index: number, firstNumber: number): string {
  let gap = 0;
  const sentences = text.split(/(?<=[.!?])\s+/).map((sentence) => {
    const from = gap;
    gap += sentence.split(GAP).length - 1;
    return { sentence, from, to: gap };
  });
  const found = sentences.find(({ from, to }) => index >= from && index < to);
  if (!found) return GAP;
  let next = found.from;
  return found.sentence.replaceAll(GAP, () => {
    const at = next++;
    return at === index ? GAP : `(${firstNumber + at})`;
  });
}
