import "server-only";

import { and, asc, eq, inArray, sql } from "drizzle-orm";

import { KEY_PATTERN } from "@/language/schema/content";
import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import { writingPrompts } from "@/server/db/schema";
import type { TaskOneVisualKind, WritingTaskType } from "@/writing/schema/vocabulary";

/**
 * Writing prompts as learners may read them (.devloop/SPEC.md → Writing Lab). Prompts are global
 * content, so nothing here takes a user id. Every read filters by `visibleContentStatuses`:
 * published only, plus drafts when the caller passes `includeDrafts` (pages: `showDrafts()`). The
 * one exception is a learner's own attempt, which shows its prompt whatever became of it since
 * (`writing-attempts.ts`).
 */

type PromptRow = typeof writingPrompts.$inferSelect;

/** A prompt as the libraries list it: never its question text or chart data. */
export type WritingPromptSummary = Pick<
  PromptRow,
  | "id"
  | "essayType"
  | "title"
  | "topic"
  | "difficulty"
  | "minimumWords"
  | "suggestedMinutes"
  | "status"
> & {
  /** What a Task 1 prompt shows; null for Task 2. */
  visualKind: TaskOneVisualKind | null;
};

/** A prompt as its own page shows it. The source, author and review stay in the database. */
export type WritingPrompt = Pick<
  PromptRow,
  | "id"
  | "taskType"
  | "essayType"
  | "title"
  | "topic"
  | "difficulty"
  | "minimumWords"
  | "suggestedMinutes"
  | "status"
  | "prompt"
  | "instructions"
  | "visual"
>;

/** The columns of a `WritingPrompt`. The learner's own attempt reads them too (writing-attempts.ts). */
export const writingPromptColumns = {
  id: writingPrompts.id,
  taskType: writingPrompts.taskType,
  essayType: writingPrompts.essayType,
  title: writingPrompts.title,
  topic: writingPrompts.topic,
  difficulty: writingPrompts.difficulty,
  minimumWords: writingPrompts.minimumWords,
  suggestedMinutes: writingPrompts.suggestedMinutes,
  status: writingPrompts.status,
  prompt: writingPrompts.prompt,
  instructions: writingPrompts.instructions,
  visual: writingPrompts.visual,
};

/**
 * Every visible prompt for a task, easiest first, then by title. The whole task in one statement:
 * the lists are short, and the topic counts and the filtered rows then always agree.
 */
export function listWritingPrompts(
  taskType: WritingTaskType,
  options: { includeDrafts: boolean },
): Promise<WritingPromptSummary[]> {
  return db
    .select({
      id: writingPrompts.id,
      essayType: writingPrompts.essayType,
      title: writingPrompts.title,
      topic: writingPrompts.topic,
      difficulty: writingPrompts.difficulty,
      minimumWords: writingPrompts.minimumWords,
      suggestedMinutes: writingPrompts.suggestedMinutes,
      status: writingPrompts.status,
      // Only the kind: the visual's data stays in the database until a prompt is opened.
      visualKind: sql<TaskOneVisualKind | null>`${writingPrompts.visual} ->> 'kind'`,
    })
    .from(writingPrompts)
    .where(
      and(
        eq(writingPrompts.taskType, taskType),
        inArray(writingPrompts.status, [...visibleContentStatuses(options.includeDrafts)]),
      ),
    )
    .orderBy(asc(writingPrompts.difficulty), asc(writingPrompts.title), asc(writingPrompts.id));
}

/** One prompt, or null when it doesn't exist or the learner may not see it. */
export async function getWritingPrompt(
  id: string,
  options: { includeDrafts: boolean },
): Promise<WritingPrompt | null> {
  // The id comes from a URL. PostgreSQL rejects a NUL byte, which would look like an outage.
  if (!KEY_PATTERN.test(id)) return null;
  const [prompt] = await db
    .select(writingPromptColumns)
    .from(writingPrompts)
    .where(
      and(
        eq(writingPrompts.id, id),
        inArray(writingPrompts.status, [...visibleContentStatuses(options.includeDrafts)]),
      ),
    );
  return prompt ?? null;
}
