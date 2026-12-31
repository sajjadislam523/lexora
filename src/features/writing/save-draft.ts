import { patchDraft } from "@/lib/patch-draft";
import type { SaveOutcome, SaveRequest } from "@/writing/autosave";
import { MAX_ELAPSED_SECONDS } from "@/writing/timer";

/**
 * Sends one save (PATCH /api/writing/attempts/[id]): the text, its revision and the attempt's
 * writing time. Says what came of it. Never throws.
 */
export async function saveDraft(
  id: string,
  { draft, revision, elapsedSeconds }: SaveRequest,
): Promise<SaveOutcome> {
  // A time the server would refuse is left out, which keeps the stored one: a 400 would stop all
  // saving over a timer number (DECISIONS #182).
  const timeFits =
    Number.isInteger(elapsedSeconds) &&
    elapsedSeconds >= 0 &&
    elapsedSeconds <= MAX_ELAPSED_SECONDS;
  return patchDraft(
    `/api/writing/attempts/${id}`,
    timeFits ? { draft, revision, elapsedSeconds } : { draft, revision },
  );
}
