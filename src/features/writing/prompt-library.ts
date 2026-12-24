import { DIFFICULTY_LABEL, TOPIC_LABEL } from "@/language/filter-labels";
import { filterUrlValue } from "@/language/filters";
import type { Topic } from "@/language/schema/vocabulary";
import { readTopicUrl, type SearchParams } from "@/language/topic-library";
import type { WritingPromptSummary } from "@/server/repositories/writing-prompts";
import { ESSAY_TYPE_LABEL, TASK_ONE_VISUAL_LABEL } from "@/writing/labels";
import {
  ESSAY_TYPES,
  type EssayType,
  WRITING_TASK_DEFAULTS,
  type WritingTaskType,
} from "@/writing/schema/vocabulary";

/** The prompt pages' URLs, the libraries' addresses, and their words. Pure. */

const LIBRARY_PATHS = {
  task_1: "/writing/task-1",
  task_2: "/writing/task-2",
} as const satisfies Record<WritingTaskType, string>;

/** What a library shows: every prompt, or those of one essay type (Task 2), one topic, or both. */
export type LibraryFilters = { essayType: EssayType | null; topic: Topic | null };

/** The filters as they stand in the URL: `type`, then `topic`, each left out when not set. */
function libraryParams({ essayType, topic }: Partial<LibraryFilters>) {
  const params: [string, string][] = [];
  if (essayType) params.push(["type", filterUrlValue(essayType)]);
  if (topic) params.push(["topic", topic]);
  return params;
}

export function libraryHref(taskType: WritingTaskType, filters: Partial<LibraryFilters> = {}) {
  const query = new URLSearchParams(libraryParams(filters)).toString();
  return query ? `${LIBRARY_PATHS[taskType]}?${query}` : LIBRARY_PATHS[taskType];
}

export const promptHref = (id: string) => `/writing/prompts/${id}`;

/**
 * Reads a library's `?type=` (Task 2 only) and `?topic=`, and the one URL of that view. Each is
 * read on its own, so a value that isn't known is dropped and the other filter kept. A repeated
 * parameter keeps its first value when that is known.
 */
export function readLibraryUrl(taskType: WritingTaskType, params: SearchParams) {
  const { topic } = readTopicUrl(params, () => "");
  const type = Array.isArray(params.type) ? params.type[0] : params.type;
  const essayType =
    (taskType === "task_2" && ESSAY_TYPES.find((value) => filterUrlValue(value) === type)) || null;
  const expected = libraryParams({ essayType, topic });
  const given = Object.entries(params).filter(([, value]) => value !== undefined);
  const isCanonical =
    given.length === expected.length &&
    given.every(([key, value], i) => key === expected[i]![0] && value === expected[i]![1]);
  return { essayType, topic, canonical: libraryHref(taskType, { essayType, topic }), isCanonical };
}

/**
 * The essay type row: All types, then each type that has a prompt. The current type stays even
 * with none, as in `topicFilters`. A prompt without a type yet counts under All types only.
 */
export function essayTypeFilters(
  items: { essayType: EssayType | null }[],
  current: EssayType | null,
) {
  const types = ESSAY_TYPES.map((essayType) => ({
    essayType,
    label: ESSAY_TYPE_LABEL[essayType],
    count: items.filter((item) => item.essayType === essayType).length,
  }));
  return [
    { essayType: null, label: "All types", count: items.length },
    ...types.filter(({ essayType, count }) => count > 0 || essayType === current),
  ];
}

const TASK_SUMMARIES: Record<WritingTaskType, string> = {
  task_1: "Describe a chart, table, process or map",
  task_2: "Write an essay on a question",
};

/** "Describe a chart, table, process or map in at least 150 words. About 20 minutes." */
export function taskDescription(taskType: WritingTaskType) {
  const { minimumWords, suggestedMinutes } = WRITING_TASK_DEFAULTS[taskType];
  return `${TASK_SUMMARIES[taskType]} in at least ${minimumWords} words. About ${suggestedMinutes} minutes.`;
}

/** "Line graph · Health · Advanced", or "Opinion · Health · Advanced" for Task 2. */
export function promptFacts(
  prompt: Pick<WritingPromptSummary, "visualKind" | "essayType" | "topic" | "difficulty">,
) {
  return [
    prompt.visualKind ? TASK_ONE_VISUAL_LABEL[prompt.visualKind] : null,
    prompt.essayType ? ESSAY_TYPE_LABEL[prompt.essayType] : null,
    TOPIC_LABEL[prompt.topic],
    DIFFICULTY_LABEL[prompt.difficulty],
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "At least 150 words · about 20 minutes", from the prompt itself. */
export function promptLength(
  prompt: Pick<WritingPromptSummary, "minimumWords" | "suggestedMinutes">,
) {
  return `At least ${prompt.minimumWords} words · about ${prompt.suggestedMinutes} minutes`;
}
