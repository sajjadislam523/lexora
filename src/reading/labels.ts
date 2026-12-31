/** What learners see for the Reading Lab's closed values. The one place these names live. */
import type { ReadingQuestionType, TruthValue, ViewValue } from "./schema/vocabulary";

export const QUESTION_TYPE_LABEL: Record<ReadingQuestionType, string> = {
  true_false_not_given: "True / False / Not Given",
  multiple_choice: "Multiple choice",
  sentence_completion: "Sentence completion",
  yes_no_not_given: "Yes / No / Not Given",
  summary_completion: "Summary completion",
  matching_headings: "Matching headings",
  matching_information: "Matching information",
};

export const TRUTH_LABEL: Record<TruthValue, string> = {
  true: "True",
  false: "False",
  not_given: "Not Given",
};

export const VIEW_LABEL: Record<ViewValue, string> = {
  yes: "Yes",
  no: "No",
  not_given: "Not Given",
};

/** "Paragraph B". */
export const paragraphName = (id: string) => `Paragraph ${id.toUpperCase()}`;
