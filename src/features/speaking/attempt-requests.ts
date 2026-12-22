import type { DeleteResult } from "@/components/lexora/deletable-attempts";
import type { SpeakingRatings } from "@/speaking/self-assessment";

import { removeAudio, storeAudio, type StoreResult } from "./audio-store";
import type { RecordedAudio } from "./recorder";

/** What the learner can write about an answer, when saving it and later. */
export type AttemptFields = { ratings: SpeakingRatings | null; notes: string; transcript: string };

export type RequestFailure = { ok: false; error: string; signedOut?: boolean };
export type SaveFailure =
  | (RequestFailure & { storage?: undefined })
  /** The recording couldn't be kept in this browser, so nothing was saved. */
  | { ok: false; storage: Exclude<StoreResult, "stored"> };

/** How long to wait for an answer before saying it failed. */
const TIMEOUT_MS = 15_000;

/** Sends a request to our own API. Null when no answer came. Never throws. */
async function send(path: string, method: "POST" | "PATCH" | "DELETE", body?: object) {
  try {
    const response = await fetch(`/api/speaking/attempts${path}`, {
      method,
      ...(body && {
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = (await response.json().catch(() => null)) as {
      id?: unknown;
      deleted?: unknown;
      error?: unknown;
    } | null;
    return { status: response.status, answer };
  } catch {
    return null;
  }
}

const KEPT = "Nothing you entered is lost. Check your connection and try again.";

/** What to tell the learner, when the answer isn't the one hoped for. */
function failure(
  sent: Awaited<ReturnType<typeof send>>,
  notFound: string,
  otherwise = KEPT,
): RequestFailure {
  if (sent?.status === 401) {
    return { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." };
  }
  if (sent?.status === 429) {
    return { ok: false, error: "You’re going a little fast. Try again in a moment." };
  }
  if (sent?.status === 404 && sent.answer?.error === "not_found") {
    return { ok: false, error: notFound };
  }
  return { ok: false, error: otherwise };
}

/**
 * Saves an answer (P11.6a, P11.7b): the recording in this browser first, under its key, then the
 * attempt that names it, because the reference can't be added later. Only the server's own 201 counts
 * as saved. Trying again is safe: the recording keeps its key, and the server knows by it that the
 * attempt is the same one.
 */
export async function saveAttempt(
  questionId: string,
  recording: Pick<RecordedAudio, "key" | "blob" | "seconds"> | null,
  fields: AttemptFields,
): Promise<{ ok: true; id: string } | SaveFailure> {
  if (recording) {
    const stored = await storeAudio(recording.key, recording.blob);
    if (stored !== "stored") return { ok: false, storage: stored };
  }
  const sent = await send("", "POST", {
    questionId,
    durationSeconds: recording?.seconds ?? 0,
    audio: recording && { audioStorageType: "indexeddb", audioStorageKey: recording.key },
    ...fields,
  });
  const id = sent?.answer?.id;
  if (sent?.status === 201 && typeof id === "string") return { ok: true, id };
  return failure(sent, "This question is no longer available, so the attempt can’t be saved.");
}

/** Changes an attempt's ratings and notes (P11.8). The last save wins. */
export async function updateAttempt(
  id: string,
  fields: AttemptFields,
): Promise<{ ok: true } | RequestFailure> {
  const sent = await send(`/${id}`, "PATCH", fields);
  if (sent?.status === 200 && sent.answer?.id === id) return { ok: true };
  return failure(sent, "This attempt may have been deleted. Reload the page to check.");
}

/**
 * Deletes an attempt, then its recording in this browser (P11.8). Only the server's own answer that
 * the attempt is gone removes the recording: deleted now, or not found because it was gone already.
 */
export async function deleteAttempt(attempt: {
  id: string;
  audioStorageKey: string | null;
}): Promise<DeleteResult> {
  const sent = await send(`/${attempt.id}`, "DELETE");
  const gone =
    (sent?.status === 200 && sent.answer?.deleted === true) ||
    (sent?.status === 404 && sent.answer?.error === "not_found");
  if (!gone) return failure(sent, "", "Couldn’t delete this attempt. Try again.");
  if (attempt.audioStorageKey) await removeAudio(attempt.audioStorageKey);
  return { ok: true };
}
