import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { KEY_PATTERN } from "@/language/schema/content";
import { visibleContentStatuses } from "@/server/content/draft-preview";
import { db } from "@/server/db/client";
import { speakingQuestions } from "@/server/db/schema";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";

/**
 * Speaking questions as learners may read them (.devloop/SPEC.md → Speaking Lab). Questions are
 * global content, so nothing here takes a user id. Every read filters by `visibleContentStatuses`:
 * published only, plus drafts when the caller passes `includeDrafts` (pages: `showDrafts()`). The
 * same filter applies to the card a Part 3 question follows, so a published question never shows
 * the words of an unpublished card.
 */

type QuestionRow = typeof speakingQuestions.$inferSelect;

/** A question as learners see it. The source, author and review stay in the database. */
export type SpeakingQuestion = Pick<
  QuestionRow,
  | "id"
  | "part"
  | "topic"
  | "difficulty"
  | "question"
  | "cueCardPoints"
  | "followUpQuestions"
  | "preparationSeconds"
  | "speakingSeconds"
  | "status"
> & {
  /** The Part 2 card a Part 3 question follows. Null in Parts 1 and 2, or when it isn't visible. */
  relatedCard: { id: string; question: string } | null;
};

const cards = alias(speakingQuestions, "cards");

const columns = {
  id: speakingQuestions.id,
  part: speakingQuestions.part,
  topic: speakingQuestions.topic,
  difficulty: speakingQuestions.difficulty,
  question: speakingQuestions.question,
  cueCardPoints: speakingQuestions.cueCardPoints,
  followUpQuestions: speakingQuestions.followUpQuestions,
  preparationSeconds: speakingQuestions.preparationSeconds,
  speakingSeconds: speakingQuestions.speakingSeconds,
  status: speakingQuestions.status,
  relatedCard: { id: cards.id, question: cards.question },
};

function selectVisible(includeDrafts: boolean) {
  const statuses = [...visibleContentStatuses(includeDrafts)];
  return {
    visible: inArray(speakingQuestions.status, statuses),
    query: db
      .select(columns)
      .from(speakingQuestions)
      .leftJoin(
        cards,
        and(eq(cards.id, speakingQuestions.relatedQuestionId), inArray(cards.status, statuses)),
      )
      .$dynamic(),
  };
}

/**
 * Every visible question of a part, easiest first, then by its words. The whole part in one
 * statement: the lists are short, and the topic counts and the filtered rows then always agree.
 */
export function listSpeakingQuestions(
  part: SpeakingPart,
  options: { includeDrafts: boolean },
): Promise<SpeakingQuestion[]> {
  const { query, visible } = selectVisible(options.includeDrafts);
  return query
    .where(and(eq(speakingQuestions.part, part), visible))
    .orderBy(
      asc(speakingQuestions.difficulty),
      asc(speakingQuestions.question),
      asc(speakingQuestions.id),
    );
}

/** One question, or null when it doesn't exist or the learner may not see it. */
export async function getSpeakingQuestion(
  id: string,
  options: { includeDrafts: boolean },
): Promise<SpeakingQuestion | null> {
  // The id comes from a URL. PostgreSQL rejects a NUL byte, which would look like an outage.
  if (!KEY_PATTERN.test(id)) return null;
  const { query, visible } = selectVisible(options.includeDrafts);
  const [question] = await query.where(and(eq(speakingQuestions.id, id), visible));
  return question ?? null;
}
