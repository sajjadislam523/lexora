/**
 * The closed value sets and limits of the Reading content model (content/README.md → Reading
 * passages) and of learners' attempts. Pure constants, like src/speaking/schema/vocabulary.ts: the
 * content schema and the database (src/server/db/schema/reading.ts) share them.
 */

export const READING_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type ReadingDifficulty = (typeof READING_DIFFICULTIES)[number];

/** Stored inside the passage's question groups, not as a database enum: a new type needs no migration. */
export const READING_QUESTION_TYPES = [
  "true_false_not_given",
  "multiple_choice",
  "sentence_completion",
  "yes_no_not_given",
  "summary_completion",
] as const;
export type ReadingQuestionType = (typeof READING_QUESTION_TYPES)[number];

export const TRUTH_VALUES = ["true", "false", "not_given"] as const;
export type TruthValue = (typeof TRUTH_VALUES)[number];

/** Whether a statement agrees with the writer's view (P34.1). Only an argued passage has one. */
export const VIEW_VALUES = ["yes", "no", "not_given"] as const;
export type ViewValue = (typeof VIEW_VALUES)[number];

export const OPTION_IDS = ["a", "b", "c", "d"] as const;
export type OptionId = (typeof OPTION_IDS)[number];

export const PASSAGE_ID_PREFIX = "reading-";
/** Where a sentence or a summary to complete has a gap. */
export const GAP = "___";

/** Inclusive `[min, max]` bounds. */
export const PASSAGE_WORDS = [600, 1000] as const;
export const PASSAGE_PARAGRAPHS = [4, 9] as const;
export const PASSAGE_QUESTIONS = [10, 14] as const;
export const QUESTION_GROUPS = [2, 4] as const;
export const PASSAGE_EXPRESSIONS = [4, 10] as const;
export const GROUP_QUESTIONS = [2, 8] as const;
export const SUGGESTED_MINUTES_RANGE = [10, 30] as const;
export const DEFAULT_SUGGESTED_MINUTES = 20;
/** The longest answer a gap may ask for, in words. */
export const ANSWER_WORDS_RANGE = [1, 3] as const;

/** Length limits: words, or characters where the name says so. */
export const READING_LIMITS = {
  titleChars: 100,
  summaryWords: 30,
  paragraphWords: 220,
  questionWords: 40,
  summaryTextWords: 150,
  optionWords: 25,
  reasonWords: 60,
  evidenceWords: 60,
  expressionChars: 60,
} as const;

/** The longest answer an attempt stores for one question, in characters. */
export const ANSWER_MAX_CHARS = 100;
