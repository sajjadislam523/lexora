import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";

import { KEY_PATTERN } from "@/language/schema/content";
import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import { speakingModelAnswers } from "@/server/db/schema";
import type { WritingAnnotationFile } from "@/writing/schema/model-answers";

/**
 * Speaking model answers as learners may read them (Phase 28): global content, like Writing's, so
 * nothing here takes a user ID. Published only, plus drafts when the caller passes `includeDrafts`
 * (pages: `showDrafts()`). Retired answers never show.
 */

/** A model answer as the attempt page shows it. The source, author and review stay in the database. */
export type SpeakingModelAnswer = {
  id: string;
  /** The paragraphs joined by blank lines. */
  content: string;
  intro: string | null;
  annotations: WritingAnnotationFile[];
  status: "published" | "draft";
};

/** A question's visible model answers, in ID order. A malformed question ID has none. */
export async function listSpeakingModelAnswers(
  questionId: string,
  options: { includeDrafts: boolean },
): Promise<SpeakingModelAnswer[]> {
  // The ID comes from an attempt, but a NUL byte would make PostgreSQL fail the read.
  if (!KEY_PATTERN.test(questionId)) return [];
  const rows = await db
    .select({
      id: speakingModelAnswers.id,
      content: speakingModelAnswers.content,
      intro: speakingModelAnswers.intro,
      annotations: speakingModelAnswers.annotations,
      status: speakingModelAnswers.status,
    })
    .from(speakingModelAnswers)
    .where(
      and(
        eq(speakingModelAnswers.questionId, questionId),
        inArray(speakingModelAnswers.status, [...visibleContentStatuses(options.includeDrafts)]),
      ),
    )
    .orderBy(asc(speakingModelAnswers.id));
  // visibleContentStatuses never includes "retired".
  return rows.map((row) => ({ ...row, status: row.status as SpeakingModelAnswer["status"] }));
}
