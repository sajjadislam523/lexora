import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";

import { KEY_PATTERN } from "@/language/schema/content";
import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import { writingModelAnswers } from "@/server/db/schema";
import type { WritingAnnotationFile } from "@/writing/schema/model-answers";

/**
 * Model answers as learners may read them (P10.8a). Like prompts, they are global content, so
 * nothing here takes a user ID, and every read filters by `visibleContentStatuses`: published
 * only, plus drafts when the caller passes `includeDrafts` (pages: `showDrafts()`). Retired answers
 * never show.
 */

/** A model answer as the attempt page shows it. The source, author and review stay in the database. */
export type WritingModelAnswer = {
  id: string;
  /** The paragraphs joined by blank lines. */
  content: string;
  intro: string | null;
  annotations: WritingAnnotationFile[];
  /** Lexora's estimate of the level shown, 6–9 in half steps; never an official score. */
  estimatedBand: number | null;
  status: "published" | "draft";
};

/** A prompt's visible model answers, in ID order. A malformed prompt ID has none. */
export async function listWritingModelAnswers(
  promptId: string,
  options: { includeDrafts: boolean },
): Promise<WritingModelAnswer[]> {
  // The ID comes from an attempt, but a NUL byte would make PostgreSQL fail the read.
  if (!KEY_PATTERN.test(promptId)) return [];
  const rows = await db
    .select({
      id: writingModelAnswers.id,
      content: writingModelAnswers.content,
      intro: writingModelAnswers.intro,
      annotations: writingModelAnswers.annotations,
      editorialBandLabel: writingModelAnswers.editorialBandLabel,
      status: writingModelAnswers.status,
    })
    .from(writingModelAnswers)
    .where(
      and(
        eq(writingModelAnswers.promptId, promptId),
        inArray(writingModelAnswers.status, [...visibleContentStatuses(options.includeDrafts)]),
      ),
    )
    .orderBy(asc(writingModelAnswers.id));
  return rows.map(({ editorialBandLabel, status, ...row }) => ({
    ...row,
    estimatedBand: editorialBandLabel === null ? null : Number(editorialBandLabel),
    // visibleContentStatuses never includes "retired".
    status: status as WritingModelAnswer["status"],
  }));
}
