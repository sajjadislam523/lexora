import "server-only";

import { showDrafts } from "@/server/content/draft-preview";
import { readModelAnswerViews } from "@/server/content/model-answer-views";
import { listSpeakingModelAnswers } from "@/server/repositories/speaking-model-answers";

/** A question's model answers for its attempt's page. Drafts only in local draft preview. */
export function loadModelAnswers(questionId: string) {
  return readModelAnswerViews(() =>
    listSpeakingModelAnswers(questionId, { includeDrafts: showDrafts() }),
  );
}
