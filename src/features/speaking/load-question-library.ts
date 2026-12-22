import "server-only";

import { redirect } from "next/navigation";

import type { Topic } from "@/language/schema/vocabulary";
import type { SearchParams } from "@/language/topic-library";
import { showDrafts } from "@/server/content/draft-preview";
import {
  listSpeakingQuestions,
  type SpeakingQuestion,
} from "@/server/repositories/speaking-questions";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";

import { readLibraryUrl } from "./question-library";

export type QuestionLibrary = {
  part: SpeakingPart;
  topic: Topic | null;
  /** Every visible question of the part, before the topic filter. Null when they couldn't be read. */
  questions: SpeakingQuestion[] | null;
};

/** What a library page shows. Redirects first when the URL isn't the view's one address. */
export async function loadQuestionLibrary(
  part: SpeakingPart,
  searchParams: Promise<SearchParams>,
): Promise<QuestionLibrary> {
  const { topic, canonical, isCanonical } = readLibraryUrl(part, await searchParams);
  // Outside the guard below: redirect() works by throwing.
  if (!isCanonical) redirect(canonical);
  const questions = await listSpeakingQuestions(part, { includeDrafts: showDrafts() }).catch(
    (error: unknown) => {
      console.error(
        "Speaking questions failed to load",
        error instanceof Error ? error.name : "error",
      );
      return null;
    },
  );
  return { part, topic, questions };
}
