import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { showDrafts } from "@/server/content/draft-preview";
import {
  getUnfinishedWritingAttempt,
  type UnfinishedWritingAttempt,
} from "@/server/repositories/writing-attempts";
import { getWritingPrompt, type WritingPrompt } from "@/server/repositories/writing-prompts";

/**
 * The prompt a page shows, or null when it couldn't be read. A prompt the learner may not see, or
 * one that doesn't exist, is a 404. Read once per request, for the page and its title.
 */
export const loadPromptDetail = cache(async (id: string): Promise<WritingPrompt | null> => {
  const read = await getWritingPrompt(id, { includeDrafts: showDrafts() }).then(
    (prompt) => ({ prompt }),
    (error: unknown) => {
      console.error("Writing prompt failed to load", error instanceof Error ? error.name : "error");
      return null;
    },
  );
  if (!read) return null;
  // Outside the guard above: notFound() works by throwing.
  if (!read.prompt) notFound();
  return read.prompt;
});

/** The attempt the learner can continue, null when there is none, or that it couldn't be checked. */
export type UnfinishedAttempt = UnfinishedWritingAttempt | null | "unavailable";

/**
 * The learner's unfinished attempt on a prompt they can see. The user ID always comes from the
 * session. A failed read doesn't fail the page: the prompt is still useful without it.
 */
export function loadUnfinishedAttempt(
  userId: string,
  promptId: string,
): Promise<UnfinishedAttempt> {
  return getUnfinishedWritingAttempt(userId, promptId).catch((error: unknown) => {
    console.error(
      "Unfinished writing attempt failed to load",
      error instanceof Error ? error.name : "error",
    );
    return "unavailable" as const;
  });
}
