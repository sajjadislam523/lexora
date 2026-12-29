import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { showDrafts } from "@/server/content/draft-preview";
import {
  getReadingPassage,
  listReadingPassages,
  type ReadingPassage,
  type ReadingPassageSummary,
} from "@/server/repositories/reading-passages";

const logFailure = (what: string) => (error: unknown) => {
  console.error(`${what} failed to load`, error instanceof Error ? error.name : "error");
  return null;
};

/** The passages a learner may see, or null when they couldn't be read. */
export const loadPassages = (): Promise<ReadingPassageSummary[] | null> =>
  listReadingPassages({ includeDrafts: showDrafts() }).catch(logFailure("Reading passages"));

/**
 * The passage a page shows, or null when it couldn't be read. A passage the learner may not see, or
 * one that doesn't exist, is a 404. Read once per request, for the page and its title.
 */
export const loadPassage = cache(async (id: string): Promise<ReadingPassage | null> => {
  const read = await getReadingPassage(id, { includeDrafts: showDrafts() }).then(
    (passage) => ({ passage }),
    logFailure("Reading passage"),
  );
  if (!read) return null;
  // Outside the guard above: notFound() works by throwing.
  if (!read.passage) notFound();
  return read.passage;
});
