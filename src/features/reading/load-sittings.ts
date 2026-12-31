import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { showDrafts } from "@/server/content/draft-preview";
import {
  getOpenReadingSitting,
  getReadingSitting,
  getReadingTest,
  listReadingTests,
  type ReadingSitting,
  type ReadingTest,
} from "@/server/repositories/reading-sittings";

const logFailure = (what: string) => (error: unknown) => {
  console.error(`${what} failed to load`, error instanceof Error ? error.name : "error");
  return null;
};

/** The user ID always comes from the session, never from the request. */

/** The full practices a learner may see. None when they couldn't be read: the lab works without. */
export const loadTests = async (): Promise<ReadingTest[]> =>
  (await listReadingTests({ includeDrafts: showDrafts() }).catch(logFailure("Reading tests"))) ??
  [];

/** As `loadPassage`: null when it couldn't be read, and a 404 when the learner may not see it. */
export const loadTest = cache(async (id: string): Promise<ReadingTest | null> => {
  const read = await getReadingTest(id, { includeDrafts: showDrafts() }).then(
    (test) => ({ test }),
    logFailure("Reading test"),
  );
  if (!read) return null;
  if (!read.test) notFound();
  return read.test;
});

/** As `loadAttempt`: one of the learner's sittings, null when it couldn't be read, or a 404. */
export const loadSitting = cache(
  async (userId: string, sittingId: string): Promise<ReadingSitting | null> => {
    const read = await getReadingSitting(userId, sittingId).then(
      (sitting) => ({ sitting }),
      logFailure("Reading sitting"),
    );
    if (!read) return null;
    if (!read.sitting) notFound();
    return read.sitting;
  },
);

/** The sitting the learner can continue, null when there is none, or that it couldn't be checked. */
export type OpenSitting = { id: string } | null | "unavailable";

export const loadOpenSitting = (userId: string, testId: string): Promise<OpenSitting> =>
  getOpenReadingSitting(userId, testId).catch((error: unknown) => {
    logFailure("Open Reading sitting")(error);
    return "unavailable" as const;
  });
