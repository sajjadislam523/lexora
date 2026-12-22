import { DIFFICULTY_LABEL, TOPIC_LABEL } from "@/language/filter-labels";
import type { Topic } from "@/language/schema/vocabulary";
import { readTopicUrl, type SearchParams } from "@/language/topic-library";
import type { SpeakingQuestion } from "@/server/repositories/speaking-questions";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";

/** The question libraries' URLs, order and words. Pure. */

const LIBRARY_PATHS = {
  part_1: "/speaking/part-1",
  part_2: "/speaking/part-2",
  part_3: "/speaking/part-3",
} as const satisfies Record<SpeakingPart, string>;

export function libraryHref(part: SpeakingPart, topic: Topic | null = null) {
  return topic ? `${LIBRARY_PATHS[part]}?topic=${topic}` : LIBRARY_PATHS[part];
}

export const questionHref = (id: string) => `/speaking/questions/${id}`;

/** Reads a library's `?topic=`, and the one URL of that view. */
export const readLibraryUrl = (part: SpeakingPart, params: SearchParams) =>
  readTopicUrl(params, (topic) => libraryHref(part, topic));

const PART_LABELS: Record<SpeakingPart, string> = {
  part_1: "Part 1",
  part_2: "Part 2",
  part_3: "Part 3",
};

export const partLabel = (part: SpeakingPart) => PART_LABELS[part];

const PART_DESCRIPTIONS: Record<SpeakingPart, string> = {
  part_1: "Short questions about you and your everyday life.",
  part_2: "Speak on a cue card for up to two minutes, after a minute to prepare.",
  part_3: "Longer questions that discuss the ideas behind a Part 2 card.",
};

export const partDescription = (part: SpeakingPart) => PART_DESCRIPTIONS[part];

/** What a part's entries are called: Part 2's are cue cards. */
export const entriesName = (part: SpeakingPart) => (part === "part_2" ? "cue cards" : "questions");

/** "30 seconds", "1 minute", "1 minute 30 seconds". */
export function durationText(seconds: number) {
  const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return [
    minutes > 0 ? count(minutes, "minute") : null,
    rest > 0 || minutes === 0 ? count(rest, "second") : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/** "Technology and media · Intermediate". */
export const questionFacts = (question: Pick<SpeakingQuestion, "topic" | "difficulty">) =>
  `${TOPIC_LABEL[question.topic]} · ${DIFFICULTY_LABEL[question.difficulty]}`;

/** "1 minute to prepare · speak for up to 2 minutes", or "About 30 seconds" without preparation. */
export function questionLength(
  question: Pick<SpeakingQuestion, "preparationSeconds" | "speakingSeconds">,
) {
  const speaking = durationText(question.speakingSeconds);
  return question.preparationSeconds > 0
    ? `${durationText(question.preparationSeconds)} to prepare · speak for up to ${speaking}`
    : `About ${speaking}`;
}

export type QuestionGroup = {
  /** The Part 2 card these questions follow. Null for questions whose card isn't visible. */
  card: { id: string; question: string } | null;
  questions: SpeakingQuestion[];
};

/**
 * Part 3 questions under the card they follow, in the order each card first appears. Questions
 * whose card isn't visible come last, together.
 */
export function groupByCard(questions: SpeakingQuestion[]): QuestionGroup[] {
  const groups = new Map<string | null, QuestionGroup>();
  for (const question of questions) {
    const key = question.relatedCard?.id ?? null;
    const group = groups.get(key) ?? { card: question.relatedCard, questions: [] };
    group.questions.push(question);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => Number(!a.card) - Number(!b.card));
}
