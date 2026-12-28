import "server-only";

import {
  modelAnswerViews,
  type ModelAnswerView,
  type StoredModelAnswer,
} from "@/writing/model-answer-views";
import { languageContent } from "@/language";

/**
 * A prompt's or question's model answers as its attempt's page shows them, with links to the senses
 * that are published, or null when they couldn't be read, so the attempt still opens without them.
 */
export async function readModelAnswerViews(
  read: () => Promise<StoredModelAnswer[]>,
): Promise<ModelAnswerView[] | null> {
  try {
    const answers = await read();
    const senseIds = [
      ...new Set(answers.flatMap((answer) => answer.annotations.flatMap((a) => a.sense ?? []))),
    ];
    const summaries = senseIds.length > 0 ? await languageContent.getSenseSummaries(senseIds) : [];
    return modelAnswerViews(answers, new Map(summaries.map((s) => [s.senseId, s])));
  } catch (error) {
    console.error("Model answers failed to load", error instanceof Error ? error.name : "error");
    return null;
  }
}
