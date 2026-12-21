import { forgetDraft } from "./draft-keeper";
import { forgetAttemptTimer } from "./timer-keeper";

export type DeleteFailure = { ok: false; error: string; signedOut?: boolean };
export type DeleteResult = { ok: true } | DeleteFailure;

/** How long to wait for an answer before saying it failed. */
const TIMEOUT_MS = 15_000;

const FAILED: DeleteFailure = { ok: false, error: "Couldn’t delete this attempt. Try again." };

/**
 * Deletes the learner's attempt (DELETE /api/writing/attempts/[id], P9.9b) and says what to tell
 * them. Never throws.
 *
 * Only the server's own answer that the attempt is gone forgets its draft and timer in this tab:
 * `200 { deleted: true }`, or `404 { error: "not_found" }`, which means it was gone already (deleted
 * in another tab, or the first answer was lost). Any other answer, or none, forgets nothing, so text
 * not yet saved is never dropped for an attempt that still exists.
 */
export async function deleteAttempt(id: string): Promise<DeleteResult> {
  let response: Response;
  try {
    // No body: the server reads none. Browsers send `Origin` with a DELETE.
    response = await fetch(`/api/writing/attempts/${id}`, {
      method: "DELETE",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return FAILED;
  }
  const body = (await response.json().catch(() => null)) as {
    deleted?: unknown;
    error?: unknown;
  } | null;
  // Without our field it isn't our answer: a Wi-Fi sign-in page, for example.
  const gone =
    (response.status === 200 && body?.deleted === true) ||
    (response.status === 404 && body?.error === "not_found");
  if (gone) {
    forgetDraft(id);
    forgetAttemptTimer(id);
    return { ok: true };
  }
  if (response.status === 401) {
    return { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." };
  }
  if (response.status === 429) {
    return { ok: false, error: "You’re going a little fast. Try again in a moment." };
  }
  return FAILED;
}
