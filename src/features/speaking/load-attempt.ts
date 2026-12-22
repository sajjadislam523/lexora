import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { getSpeakingAttemptWithQuestion } from "@/server/repositories/speaking-attempts";

/**
 * The attempt a page shows, with its question, or null when it couldn't be read. An unknown or
 * malformed ID and another learner's attempt are the same 404. Read once per request, for the page
 * and its title. The user ID always comes from the session.
 */
export const loadAttempt = cache(async (userId: string, attemptId: string) => {
  const read = await getSpeakingAttemptWithQuestion(userId, attemptId).then(
    (found) => ({ found }),
    (error: unknown) => {
      console.error(
        "Speaking attempt failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    },
  );
  if (!read) return null;
  // Outside the guard above: notFound() works by throwing.
  if (!read.found) notFound();
  return read.found;
});
