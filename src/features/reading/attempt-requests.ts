import type { StartFailure, StartResult } from "@/components/lexora/start-attempt-button";
import { type DraftKeeper, openDraft } from "@/lib/draft-keeper";
import { patchDraft } from "@/lib/patch-draft";
import { unpackAnswers } from "@/reading/answers";
import type { SaveOutcome, SaveRequest } from "@/writing/autosave";

import { attemptHref } from "./attempt-presentation";

const failed = (error: string): StartFailure => ({ ok: false, error });
const START_FAILED = failed("Couldn’t start your attempt. Try again.");

/** Starts an attempt on the passage and says where it opens, or what to tell the learner. */
export async function startAttempt(passageId: string): Promise<StartResult> {
  let response: Response;
  try {
    response = await fetch("/api/reading/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passageId }),
    });
  } catch {
    return START_FAILED;
  }
  if (response.status === 401) {
    return { ...failed("Your session ended. Sign in to continue."), signedOut: true };
  }
  if (response.status === 429) return failed("You’re going a little fast. Try again in a moment.");
  if (response.status === 404) return failed("This passage isn’t available any more.");
  if (!response.ok) return START_FAILED;
  const body = (await response.json().catch(() => null)) as { id?: unknown } | null;
  return typeof body?.id === "string" ? { ok: true, href: attemptHref(body.id) } : START_FAILED;
}

/** Sends one save (PATCH /api/reading/attempts/[id]): every answer, and their revision. */
export const saveAnswers = (
  id: string,
  { draft, revision }: Pick<SaveRequest, "draft" | "revision">,
): Promise<SaveOutcome> =>
  patchDraft(`/api/reading/attempts/${id}`, { answers: unpackAnswers(draft), revision });

/** The answers this tab keeps for an attempt, packed as one text. Reading attempts aren't timed. */
export const openAnswers = (id: string, stored: { draft: string; revision: number }): DraftKeeper =>
  openDraft(id, stored, saveAnswers, () => 0);
