import "server-only";

import { and, asc, eq, inArray, not, sql } from "drizzle-orm";

import { KEY_PATTERN } from "@/language/schema/content";
import {
  countQuestions,
  isOpinionPiece,
  type OpenQuestionGroup,
  withoutAnswers,
} from "@/reading/questions";
import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import { readingPassages, readingTests } from "@/server/db/schema";

/**
 * Reading passages as learners may read them (docs/specs/phase-31-reading-lab.md). Passages are
 * global content, so nothing here takes a user id. Every read filters by `visibleContentStatuses`:
 * published only, plus drafts when the caller passes `includeDrafts` (pages: `showDrafts()`).
 *
 * The stored questions carry their answers, reasons and evidence. Nothing here returns them: only
 * a checked attempt shows them (reading-attempts.ts).
 */

type PassageRow = typeof readingPassages.$inferSelect;

/** What a list says about a passage: never its text or its questions. */
export type ReadingPassageSummary = Pick<
  PassageRow,
  "id" | "title" | "summary" | "topic" | "difficulty" | "suggestedMinutes" | "status"
> & {
  questionCount: number;
  /** It argues its writer's view (Phase 34), which its pages say. */
  opinion: boolean;
};

/** A passage with its text and its questions, without the answers. */
export type ReadingPassage = ReadingPassageSummary &
  Pick<PassageRow, "paragraphs"> & { groups: OpenQuestionGroup[] };

const summaryColumns = {
  id: readingPassages.id,
  title: readingPassages.title,
  summary: readingPassages.summary,
  topic: readingPassages.topic,
  difficulty: readingPassages.difficulty,
  suggestedMinutes: readingPassages.suggestedMinutes,
  status: readingPassages.status,
};

/**
 * A passage of a full practice is read only in a sitting: shown by itself, it would spoil the test
 * (Phase 35). Once the test is retired, its passages can be practised like any other.
 */
const isInTest = sql`exists (select 1 from ${readingTests} where ${readingTests.status} <> 'retired' and ${readingPassages.id} = any(${readingTests.passageIds}))`;

/** What a learner may open by itself. */
export const isVisiblePassage = (includeDrafts: boolean) =>
  and(inArray(readingPassages.status, [...visibleContentStatuses(includeDrafts)]), not(isInTest));

/** Every visible passage, easiest first, then by title. */
export async function listReadingPassages(options: {
  includeDrafts: boolean;
}): Promise<ReadingPassageSummary[]> {
  const rows = await db
    .select({ ...summaryColumns, questionGroups: readingPassages.questionGroups })
    .from(readingPassages)
    .where(isVisiblePassage(options.includeDrafts))
    .orderBy(asc(readingPassages.difficulty), asc(readingPassages.title), asc(readingPassages.id));
  return rows.map(({ questionGroups, ...passage }) => ({
    ...passage,
    questionCount: countQuestions(questionGroups),
    opinion: isOpinionPiece(questionGroups),
  }));
}

/** One passage, or null when it doesn't exist or the learner may not see it. */
export async function getReadingPassage(
  id: string,
  options: { includeDrafts: boolean },
): Promise<ReadingPassage | null> {
  // The id comes from a URL. PostgreSQL rejects a NUL byte, which would look like an outage.
  if (!KEY_PATTERN.test(id)) return null;
  const [row] = await db
    .select({
      ...summaryColumns,
      paragraphs: readingPassages.paragraphs,
      questionGroups: readingPassages.questionGroups,
    })
    .from(readingPassages)
    .where(and(eq(readingPassages.id, id), isVisiblePassage(options.includeDrafts)));
  if (!row) return null;
  const { questionGroups, ...passage } = row;
  return {
    ...passage,
    questionCount: countQuestions(questionGroups),
    opinion: isOpinionPiece(questionGroups),
    groups: withoutAnswers(questionGroups),
  };
}
