import { forgetDraft, type DraftKeeper, type SettledDraft } from "./draft-keeper";
import { forgetAttemptTimer } from "@/lib/timer-keeper";
import { MAX_ELAPSED_SECONDS } from "@/writing/timer";

export type CompleteFailure = { ok: false; error: string; signedOut?: boolean };
export type CompleteResult = { ok: true } | CompleteFailure;

/** How long to wait for the save, and then for the completion's answer, before saying it failed. */
const TIMEOUT_MS = 15_000;

const failed = (error: string): CompleteFailure => ({ ok: false, error });
const SIGNED_OUT: CompleteFailure = {
  ...failed("Your session ended. Sign in to continue."),
  signedOut: true,
};
const TOO_FAST = failed("You’re going a little fast. Try again in a moment.");
const NOT_FOUND = failed("This attempt may have been deleted. Reload the page to check.");
const NOT_FINISHED = failed("Couldn’t finish this attempt. Try again.");
const NOT_SAVED = failed(
  "Your latest changes aren’t saved, so the attempt isn’t finished. Your text is still here: try again.",
);

/** What to say when the text couldn't be saved first. */
const UNSAVED: Record<Exclude<SettledDraft, "saved">, CompleteFailure> = {
  timeout: NOT_SAVED,
  unavailable: NOT_SAVED,
  offline: failed(
    "You’re offline, so your latest changes aren’t saved and the attempt isn’t finished. Try again when you’re back online.",
  ),
  rate_limited: TOO_FAST,
  signed_out: SIGNED_OUT,
  not_found: NOT_FOUND,
  refused: failed(
    "Your latest changes can’t be saved right now, so the attempt isn’t finished. Copy your text to keep it, then reload the page.",
  ),
  conflict: failed(
    "This attempt was changed in another tab or on another device, so it isn’t finished. The note under your answer says how to keep your text.",
  ),
  finished: failed(
    "This attempt was already finished somewhere else, so your latest changes aren’t saved. Copy them if you want to keep them.",
  ),
};

/**
 * Finishes the learner's attempt (POST /api/writing/attempts/[id]/complete, P10.9b) and says what to
 * tell them. Never throws.
 *
 * The draft is saved first, and nothing is completed while any of it is unsaved, because a finished
 * attempt accepts no more text. The completion carries the timer's writing time, read when it goes.
 *
 * Only the server's own 200 forgets the draft and timer in this tab. After any other answer, or
 * none, both stay as they were. The completion may still have landed when its answer was lost;
 * finishing again then succeeds.
 */
export async function completeAttempt(
  id: string,
  draft: Pick<DraftKeeper, "whenSaved">,
  elapsedSeconds: () => number,
): Promise<CompleteResult> {
  const saved = await draft.whenSaved(TIMEOUT_MS);
  if (saved !== "saved") return UNSAVED[saved];

  let response: Response;
  try {
    response = await fetch(`/api/writing/attempts/${id}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // The server refuses a larger time, and has no other way to say so than a 400.
      body: JSON.stringify({ elapsedSeconds: Math.min(elapsedSeconds(), MAX_ELAPSED_SECONDS) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return NOT_FINISHED;
  }
  const body = (await response.json().catch(() => null)) as {
    status?: unknown;
    error?: unknown;
  } | null;
  // Without our field it isn't our answer: a Wi-Fi sign-in page, for example.
  if (response.status === 200 && body?.status === "completed") {
    forgetDraft(id);
    forgetAttemptTimer(id);
    return { ok: true };
  }
  if (response.status === 401) return SIGNED_OUT;
  if (response.status === 429) return TOO_FAST;
  if (response.status === 404 && body?.error === "not_found") return NOT_FOUND;
  if (response.status === 409 && body?.error === "attempt_finished") {
    return failed("This attempt is archived, so it can’t be finished.");
  }
  return NOT_FINISHED;
}
