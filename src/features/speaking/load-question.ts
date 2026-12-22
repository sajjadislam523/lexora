import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { languageContent } from "@/language";
import { showDrafts } from "@/server/content/draft-preview";
import {
  getSpeakingQuestion,
  type SpeakingQuestion,
} from "@/server/repositories/speaking-questions";
import { usefulExpressions, type UsefulExpressions } from "@/server/speaking/useful-expressions";

const logFailure = (what: string) => (error: unknown) => {
  console.error(`${what} failed to load`, error instanceof Error ? error.name : "error");
  return null;
};

/**
 * The question a page shows, or null when it couldn't be read. A question the learner may not see,
 * or one that doesn't exist, is a 404. Read once per request, for the page and its title.
 */
export const loadQuestion = cache(async (id: string): Promise<SpeakingQuestion | null> => {
  const read = await getSpeakingQuestion(id, { includeDrafts: showDrafts() }).then(
    (question) => ({ question }),
    logFailure("Speaking question"),
  );
  if (!read) return null;
  // Outside the guard above: notFound() works by throwing.
  if (!read.question) notFound();
  return read.question;
});

/** The question's useful expressions. A failed read doesn't fail the page: null says so. */
export const loadExpressions = (
  question: Pick<SpeakingQuestion, "part" | "topic">,
): Promise<UsefulExpressions | null> =>
  usefulExpressions(question, languageContent).catch(logFailure("Useful expressions"));
