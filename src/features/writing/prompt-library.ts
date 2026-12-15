import { z } from "zod";

import { TOPIC_LABEL } from "@/language/filter-labels";
import { TOPICS, type Topic } from "@/language/schema/vocabulary";
import type { WritingPromptSummary } from "@/server/repositories/writing-prompts";
import {
  WRITING_TASK_DEFAULTS,
  type TaskOneVisualKind,
  type WritingDifficulty,
  type WritingTaskType,
} from "@/writing/schema/vocabulary";

/** The prompt libraries' URLs, topic filter and words. Pure. */

const LIBRARY_PATHS = {
  task_1: "/writing/task-1",
  task_2: "/writing/task-2",
} as const satisfies Record<WritingTaskType, string>;

export function libraryHref(taskType: WritingTaskType, topic: Topic | null = null) {
  return topic ? `${LIBRARY_PATHS[taskType]}?topic=${topic}` : LIBRARY_PATHS[taskType];
}

export type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Reads `?topic=`. Each view has one URL, so an unknown topic, a repeated parameter or any other
 * parameter isn't canonical, and the page redirects to `canonical`. A repeated topic keeps its
 * first value when that is a topic.
 */
export function readLibraryUrl(taskType: WritingTaskType, params: SearchParams) {
  const first = Array.isArray(params.topic) ? params.topic[0] : params.topic;
  const topic = z.enum(TOPICS).safeParse(first).data ?? null;
  const given = Object.entries(params).filter(([, value]) => value !== undefined);
  const isCanonical =
    given.length === 0 || (given.length === 1 && topic !== null && params.topic === topic);
  return { topic, canonical: libraryHref(taskType, topic), isCanonical };
}

export type TopicFilter = { topic: Topic | null; label: string; count: number };

/**
 * The filter row: All, then each topic that has a prompt, so no filter leads nowhere. The current
 * topic stays in the row even with no prompts, because its URL can still be opened.
 */
export function topicFilters(
  prompts: Pick<WritingPromptSummary, "topic">[],
  current: Topic | null,
): TopicFilter[] {
  const topics = TOPICS.map((topic) => ({
    topic,
    label: TOPIC_LABEL[topic],
    count: prompts.filter((prompt) => prompt.topic === topic).length,
  }));
  return [
    { topic: null, label: "All", count: prompts.length },
    ...topics.filter(({ topic, count }) => count > 0 || topic === current),
  ];
}

const TASK_SUMMARIES: Record<WritingTaskType, string> = {
  task_1: "Describe a chart, table or process",
  task_2: "Write an essay on a question",
};

/** "Describe a chart, table or process in at least 150 words. About 20 minutes." */
export function taskDescription(taskType: WritingTaskType) {
  const { minimumWords, suggestedMinutes } = WRITING_TASK_DEFAULTS[taskType];
  return `${TASK_SUMMARIES[taskType]} in at least ${minimumWords} words. About ${suggestedMinutes} minutes.`;
}

const VISUAL_LABELS: Record<TaskOneVisualKind, string> = {
  line: "Line graph",
  bar: "Bar chart",
  pie: "Pie chart",
  table: "Table",
  process: "Process diagram",
};

const DIFFICULTY_LABELS: Record<WritingDifficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

/** "Line graph · Health · Advanced", or "Health · Advanced" for Task 2. */
export function promptFacts(
  prompt: Pick<WritingPromptSummary, "visualKind" | "topic" | "difficulty">,
) {
  return [
    prompt.visualKind ? VISUAL_LABELS[prompt.visualKind] : null,
    TOPIC_LABEL[prompt.topic],
    DIFFICULTY_LABELS[prompt.difficulty],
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
