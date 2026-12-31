import type { DeleteFailure, DeleteResult } from "@/components/lexora/deletable-attempts";
import type { StartFailure, StartResult } from "@/components/lexora/start-attempt-button";
import { type DraftKeeper, forgetDraft, openDraft, type SettledDraft } from "@/lib/draft-keeper";
import { patchDraft } from "@/lib/patch-draft";
import { forgetAttemptTimer } from "@/lib/timer-keeper";
import { unpackAnswers } from "@/reading/answers";
import type { ReadingAttemptSummary } from "@/server/repositories/reading-attempts";
import type { SaveOutcome, SaveRequest } from "@/writing/autosave";
import { MAX_ELAPSED_SECONDS } from "@/writing/timer";

import { attemptHref, sittingHref } from "./attempt-presentation";

const failed = (error: string): StartFailure => ({ ok: false, error });
const START_FAILED = failed("Couldn’t start your attempt. Try again.");

/** Starts an attempt on the passage and says where it opens, or what to tell the learner. */
export const startAttempt = (passageId: string) =>
  start("/api/reading/attempts", { passageId }, attemptHref);

/** Starts a full practice, or opens the learner's open sitting of it (P35.3). */
export const startSitting = (testId: string) =>
  start("/api/reading/sittings", { testId }, sittingHref);

async function start(
  url: string,
  input: object,
  hrefOf: (id: string) => string,
): Promise<StartResult> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return START_FAILED;
  }
  if (response.status === 401) {
    return { ...failed("Your session ended. Sign in to continue."), signedOut: true };
  }
  if (response.status === 429) return failed("You’re going a little fast. Try again in a moment.");
  if (response.status === 404) return failed("This isn’t available any more.");
  if (!response.ok) return START_FAILED;
  const body = (await response.json().catch(() => null)) as { id?: unknown } | null;
  return typeof body?.id === "string" ? { ok: true, href: hrefOf(body.id) } : START_FAILED;
}

/** The time a sitting has left, by the server's clock, or null when it can't be told now. */
export async function sittingRemainingMs(id: string): Promise<number | null> {
  try {
    const response = await fetch(`/api/reading/sittings/${id}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await response.json()) as { remainingMs?: unknown } | null;
    return response.ok && typeof body?.remainingMs === "number" ? body.remainingMs : null;
  } catch {
    return null;
  }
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
    const failure = await postCheck(`/api/reading/attempts/${id}/check`, () => ({
      revision: keeper.read().revision,
      ...timeOf(elapsedSeconds()),
    }));
    if (failure) return failure;
  }
  forgetDraft(id);
  forgetAttemptTimer(id);
  return { ok: true };
}

/**
 * Hands a full practice in (POST /api/reading/sittings/[id]/check, P35.3), as `checkAttempt` does one
 * attempt: each passage's answers are saved first, and the request names those saves.
 */
export async function handInSitting(
  id: string,
  parts: readonly { attemptId: string; keeper: Pick<DraftKeeper, "whenSaved" | "read"> }[],
): Promise<CheckResult> {
  const saved = await Promise.all(parts.map(({ keeper }) => keeper.whenSaved(TIMEOUT_MS)));
  for (const one of saved) if (one !== "saved" && one !== "finished") return UNSAVED[one];
  // "finished": handed in already in another tab. The page then shows that result.
  if (!saved.includes("finished")) {
    const failure = await postCheck(`/api/reading/sittings/${id}/check`, () => ({
      revisions: Object.fromEntries(
        parts.map(({ attemptId, keeper }) => [attemptId, keeper.read().revision]),
      ),
    }));
    if (failure) return failure;
  }
  for (const { attemptId } of parts) forgetDraft(attemptId);
  return { ok: true };
}

/** Sends a check. Null when the server says that it is done. */
async function postCheck(url: string, body: () => object): Promise<CheckFailure | null> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body()),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return NOT_CHECKED;
  }
  const answer = (await response.json().catch(() => null)) as {
    correctCount?: unknown;
    error?: unknown;
  } | null;
  if (response.status === 401) return SIGNED_OUT;
  if (response.status === 429) return TOO_FAST;
  if (response.status === 404 && answer?.error === "not_found") return NOT_FOUND;
  if (response.status === 409 && answer?.error === "stale_revision") return CHANGED;
  // Without our field it isn't our answer: a Wi-Fi sign-in page, for example.
  if (response.status !== 200 || typeof answer?.correctCount !== "number") return NOT_CHECKED;
  return null;
}
const NOT_DELETED: DeleteFailure = { ok: false, error: "Couldn’t delete this attempt. Try again." };

/**
 * Deletes the learner's attempt (DELETE /api/reading/attempts/[id], P31.5) and says what to tell
 * them. Never throws. As in Writing, only the server's own answer that the attempt is gone forgets
 * its answers and timer in this tab: 200, or the 404 that says it was gone already.
 */
export async function deleteAttempt({
  id,
  sitting,
  attemptIds,
}: Pick<ReadingAttemptSummary, "id" | "sitting" | "attemptIds">): Promise<DeleteResult> {
  let response: Response;
  try {
    response = await fetch(`/api/reading/${sitting ? "sittings" : "attempts"}/${id}`, {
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
    for (const attemptId of attemptIds) {
      forgetDraft(attemptId);
      forgetAttemptTimer(attemptId);
    }
    return { ok: true };
  }
  if (response.status === 401) return SIGNED_OUT;
  if (response.status === 429) return TOO_FAST;
  return NOT_DELETED;
}
