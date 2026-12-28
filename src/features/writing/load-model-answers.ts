import "server-only";

import { showDrafts } from "@/server/content/draft-preview";
import { readModelAnswerViews } from "@/server/content/model-answer-views";
import { listWritingModelAnswers } from "@/server/repositories/writing-model-answers";

/** A prompt's model answers for its attempt's page. Drafts only in local draft preview. */
export function loadModelAnswers(promptId: string) {
  return readModelAnswerViews(() =>
    listWritingModelAnswers(promptId, { includeDrafts: showDrafts() }),
  );
}
