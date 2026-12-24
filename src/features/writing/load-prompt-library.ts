import "server-only";

import { redirect } from "next/navigation";

import type { SearchParams } from "@/language/topic-library";
import { showDrafts } from "@/server/content/draft-preview";
import {
  listWritingPrompts,
  type WritingPromptSummary,
} from "@/server/repositories/writing-prompts";
import type { WritingTaskType } from "@/writing/schema/vocabulary";

import { type LibraryFilters, readLibraryUrl } from "./prompt-library";

export type PromptLibrary = LibraryFilters & {
  taskType: WritingTaskType;
  /** Every visible prompt of the task, before the filters. Null when they couldn't be read. */
  prompts: WritingPromptSummary[] | null;
};

/** What a library page shows. Redirects first when the URL isn't the view's one address. */
export async function loadPromptLibrary(
  taskType: WritingTaskType,
  searchParams: Promise<SearchParams>,
): Promise<PromptLibrary> {
  const { essayType, topic, canonical, isCanonical } = readLibraryUrl(taskType, await searchParams);
  // Outside the guard below: redirect() works by throwing.
  if (!isCanonical) redirect(canonical);
  const prompts = await listWritingPrompts(taskType, { includeDrafts: showDrafts() }).catch(
    (error: unknown) => {
      console.error(
        "Writing prompts failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    },
  );
  return { taskType, essayType, topic, prompts };
}
