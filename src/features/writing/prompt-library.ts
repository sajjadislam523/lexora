import { DIFFICULTY_LABEL, TOPIC_LABEL } from "@/language/filter-labels";
import type { Topic } from "@/language/schema/vocabulary";
import { readTopicUrl, type SearchParams } from "@/language/topic-library";
import type { WritingPromptSummary } from "@/server/repositories/writing-prompts";
import { TASK_ONE_VISUAL_LABEL } from "@/writing/labels";
import { WRITING_TASK_DEFAULTS, type WritingTaskType } from "@/writing/schema/vocabulary";

/** The prompt pages' URLs, the libraries' addresses, and their words. Pure. */

const LIBRARY_PATHS = {
  task_1: "/writing/task-1",
  task_2: "/writing/task-2",
} as const satisfies Record<WritingTaskType, string>;

export function libraryHref(taskType: WritingTaskType, topic: Topic | null = null) {
  return topic ? `${LIBRARY_PATHS[taskType]}?topic=${topic}` : LIBRARY_PATHS[taskType];
}

export const promptHref = (id: string) => `/writing/prompts/${id}`;

/** Reads a library's `?topic=`, and the one URL of that view. */
export const readLibraryUrl = (taskType: WritingTaskType, params: SearchParams) =>
  readTopicUrl(params, (topic) => libraryHref(taskType, topic));

const TASK_SUMMARIES: Record<WritingTaskType, string> = {
  task_1: "Describe a chart, table or process",
  task_2: "Write an essay on a question",
};

/** "Describe a chart, table or process in at least 150 words. About 20 minutes." */
export function taskDescription(taskType: WritingTaskType) {
  const { minimumWords, suggestedMinutes } = WRITING_TASK_DEFAULTS[taskType];
  return `${TASK_SUMMARIES[taskType]} in at least ${minimumWords} words. About ${suggestedMinutes} minutes.`;
}

/** "Line graph · Health · Advanced", or "Health · Advanced" for Task 2. */
export function promptFacts(
  prompt: Pick<WritingPromptSummary, "visualKind" | "topic" | "difficulty">,
) {
  return [
    prompt.visualKind ? TASK_ONE_VISUAL_LABEL[prompt.visualKind] : null,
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
