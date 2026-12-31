import type { DeleteFailure, DeleteResult } from "@/components/lexora/deletable-attempts";
import type { StartFailure, StartResult } from "@/components/lexora/start-attempt-button";
import { type DraftKeeper, forgetDraft, openDraft, type SettledDraft } from "@/lib/draft-keeper";
import { patchDraft } from "@/lib/patch-draft";
import { forgetAttemptTimer } from "@/lib/timer-keeper";
import { unpackAnswers } from "@/reading/answers";
import type { SaveOutcome, SaveRequest } from "@/writing/autosave";
import { MAX_ELAPSED_SECONDS } from "@/writing/timer";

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

/**
 * The time a request carries (P33.4): only when the timer ran, and only one the server accepts, so
 * a number from a timer can never stop the answers being saved. Without it the stored time stays.
 */
const timeOf = (seconds: number) =>
  Number.isInteger(seconds) && seconds > 0 && seconds <= MAX_ELAPSED_SECONDS
    ? { elapsedSeconds: seconds }
    : {};

/** Sends one save (PATCH /api/reading/attempts/[id]): every answer, their revision and the time. */
export const saveAnswers = (
  id: string,
  { draft, revision, elapsedSeconds }: SaveRequest,
): Promise<SaveOutcome> =>
  patchDraft(`/api/reading/attempts/${id}`, {
    answers: unpackAnswers(draft),
    revision,
    ...timeOf(elapsedSeconds),
  });

/** The answers this tab keeps for an attempt, packed as one text. Each save reads the timer. */
export const openAnswers = (
  id: string,
  stored: { draft: string; revision: number },
  elapsedSeconds: () => number,
): DraftKeeper => openDraft(id, stored, saveAnswers, elapsedSeconds);

export type CheckFailure = { ok: false; error: string; signedOut?: boolean };
export type CheckResult = { ok: true } | CheckFailure;

/** How long to wait for the save, and then for the check's answer, before saying it failed. */
const TIMEOUT_MS = 15_000;

const SIGNED_OUT: CheckFailure = {
  ...failed("Your session ended. Sign in to continue."),
  signedOut: true,
};
const TOO_FAST = failed("You’re going a little fast. Try again in a moment.");
const NOT_FOUND = failed("This attempt may have been deleted. Reload the page to see.");
const NOT_CHECKED = failed("Couldn’t check your answers. Try again.");
const NOT_SAVED = failed(
  "Your latest answers aren’t saved yet, so nothing was checked. They’re still here: try again.",
);
const CHANGED = failed(
  "This attempt was changed in another tab or on another device, so nothing was checked. Reload the page to see the saved answers.",
);

/** What to say when the answers couldn't be saved first. */
const UNSAVED: Record<Exclude<SettledDraft, "saved" | "finished">, CheckFailure> = {
  timeout: NOT_SAVED,
  unavailable: NOT_SAVED,
  offline: failed(
    "You’re offline, so your latest answers aren’t saved and nothing was checked. Try again when you’re back online.",
  ),
  rate_limited: TOO_FAST,
  signed_out: SIGNED_OUT,
  not_found: NOT_FOUND,
  refused: failed(
    "Your latest answers can’t be saved right now, so nothing was checked. Note them, then reload the page.",
  ),
  conflict: CHANGED,
};

/**
 * Checks the attempt (POST /api/reading/attempts/[id]/check) and says what to tell the learner.
 * Never throws.
 *
 * The answers are saved first, and the request names that save, so what is marked is what the
 * learner sees. It carries the timer's final time (P33.4). An attempt already checked in another tab counts as checked: the page then shows
 * that result. Only the server's own answer forgets the answers kept in this tab.
 */
export async function checkAttempt(
  id: string,
  keeper: Pick<DraftKeeper, "whenSaved" | "read">,
  elapsedSeconds: () => number,
): Promise<CheckResult> {
  const saved = await keeper.whenSaved(TIMEOUT_MS);
  if (saved !== "saved" && saved !== "finished") return UNSAVED[saved];
  if (saved === "saved") {
    let response: Response;
    try {
      response = await fetch(`/api/reading/attempts/${id}/check`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          revision: keeper.read().revision,
          ...timeOf(elapsedSeconds()),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return NOT_CHECKED;
    }
    const body = (await response.json().catch(() => null)) as {
      correctCount?: unknown;
      error?: unknown;
    } | null;
    if (response.status === 401) return SIGNED_OUT;
    if (response.status === 429) return TOO_FAST;
    if (response.status === 404 && body?.error === "not_found") return NOT_FOUND;
    if (response.status === 409 && body?.error === "stale_revision") return CHANGED;
    // Without our field it isn't our answer: a Wi-Fi sign-in page, for example.
    if (response.status !== 200 || typeof body?.correctCount !== "number") return NOT_CHECKED;
  }
  forgetDraft(id);
  forgetAttemptTimer(id);
  return { ok: true };
}

const NOT_DELETED: DeleteFailure = { ok: false, error: "Couldn’t delete this attempt. Try again." };

/**
 * Deletes the learner's attempt (DELETE /api/reading/attempts/[id], P31.5) and says what to tell
 * them. Never throws. As in Writing, only the server's own answer that the attempt is gone forgets
 * its answers and timer in this tab: 200, or the 404 that says it was gone already.
 */
export async function deleteAttempt(id: string): Promise<DeleteResult> {
  let response: Response;
  try {
    response = await fetch(`/api/reading/attempts/${id}`, {
      method: "DELETE",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return NOT_DELETED;
  }
  const body = (await response.json().catch(() => null)) as {
    deleted?: unknown;
    error?: unknown;
  } | null;
  if (
    (response.status === 200 && body?.deleted === true) ||
    (response.status === 404 && body?.error === "not_found")
  ) {
    forgetDraft(id);
    forgetAttemptTimer(id);
    return { ok: true };
  }
  if (response.status === 401) return SIGNED_OUT;
  if (response.status === 429) return TOO_FAST;
  return NOT_DELETED;
}
