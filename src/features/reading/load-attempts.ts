import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import {
  getOpenReadingAttempt,
  getReadingAttemptWithPassage,
  listReadingAttempts,
  type OpenReadingAttempt,
  type ReadingAttemptSummary,
  type ReadingAttemptWithPassage,
} from "@/server/repositories/reading-attempts";

const logFailure = (what: string) => (error: unknown) => {
  console.error(`${what} failed to load`, error instanceof Error ? error.name : "error");
  return null;
};

/** The user ID always comes from the session, never from the request. */

/**
 * The attempt a page shows, with its passage, or null when it couldn't be read. An unknown or
 * malformed ID and another learner's attempt are the same 404. Read once per request, for the page
 * and its title.
 */
export const loadAttempt = cache(
  async (userId: string, attemptId: string): Promise<ReadingAttemptWithPassage | null> => {
    const read = await getReadingAttemptWithPassage(userId, attemptId).then(
      (found) => ({ found }),
      logFailure("Reading attempt"),
    );
    if (!read) return null;
    // Outside the guard above: notFound() works by throwing.
    if (!read.found) notFound();
    return read.found;
  },
);

/** The attempt the learner can continue, null when there is none, or that it couldn't be checked. */
export type OpenAttempt = OpenReadingAttempt | null | "unavailable";

/** A failed read doesn't fail the passage's page. */
export const loadOpenAttempt = (userId: string, passageId: string): Promise<OpenAttempt> =>
  getOpenReadingAttempt(userId, passageId).catch((error: unknown) => {
    logFailure("Open Reading attempt")(error);
    return "unavailable" as const;
  });

const RECENT_ATTEMPTS = 5;

export const loadRecentAttempts = (userId: string): Promise<ReadingAttemptSummary[] | null> =>
  listReadingAttempts(userId, { limit: RECENT_ATTEMPTS }).catch(logFailure("Reading attempts"));
