import { DIFFICULTY_LABEL, TOPIC_LABEL } from "@/language/filter-labels";
import { QUESTION_TYPE_LABEL } from "@/reading/labels";
import type { OpenQuestionGroup } from "@/reading/questions";
import type { ReadingPassageSummary } from "@/server/repositories/reading-passages";

/** The passage pages' addresses and words. Pure. */

export const READING_HREF = "/reading";
export const passageHref = (id: string) => `/reading/passages/${id}`;

/** "1 question", "13 questions". */
export const questionTotal = (count: number) =>
  `${count} ${count === 1 ? "question" : "questions"}`;

/** "Environment · Intermediate", and "· An opinion piece" when it argues a view. */
export const passageFacts = (
  passage: Pick<ReadingPassageSummary, "topic" | "difficulty" | "opinion">,
) =>
  `${TOPIC_LABEL[passage.topic]} · ${DIFFICULTY_LABEL[passage.difficulty]}${passage.opinion ? " · An opinion piece" : ""}`;

/** "13 questions · about 20 minutes". */
export const passageLength = (
  passage: Pick<ReadingPassageSummary, "questionCount" | "suggestedMinutes">,
) => `${questionTotal(passage.questionCount)} · about ${passage.suggestedMinutes} minutes`;

/** "Multiple choice, 4 questions", for each group in the order they come. */
export const groupLine = (group: OpenQuestionGroup) =>
  `${QUESTION_TYPE_LABEL[group.type]}, ${questionTotal(group.questions.length)}`;

/** The passage's length to the nearest 50 words: "About 750 words". */
export function wordsLine(paragraphs: readonly string[]) {
  const words = paragraphs.reduce((n, text) => n + text.split(/\s+/).filter(Boolean).length, 0);
  return `About ${Math.max(50, Math.round(words / 50) * 50).toLocaleString("en-GB")} words`;
}
