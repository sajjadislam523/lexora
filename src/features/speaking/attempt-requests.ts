import type { SpeakingRatings } from "@/speaking/self-assessment";

import { storeAudio, type StoreResult } from "./audio-store";
import type { RecordedAudio } from "./recorder";

/** What the learner can write about an answer, when saving it and later. */
export type AttemptFields = { ratings: SpeakingRatings | null; notes: string };

export type RequestFailure = { ok: false; error: string; signedOut?: boolean };
export type SaveFailure =
  | (RequestFailure & { storage?: undefined })
  /** The recording couldn't be kept in this browser, so nothing was saved. */
  | { ok: false; storage: Exclude<StoreResult, "stored"> };

/** How long to wait for an answer before saying it failed. */
const TIMEOUT_MS = 15_000;

/** Sends a request to our own API. Null when no answer came. Never throws. */
async function send(path: string, method: "POST" | "PATCH", body: object) {
  try {
    const response = await fetch(`/api/speaking/attempts${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = (await response.json().catch(() => null)) as {
      id?: unknown;
      error?: unknown;
    } | null;
    return { status: response.status, answer };
  } catch {
    return null;
  }
}

/** What to tell the learner, when the answer isn't the one hoped for. */
function failure(sent: Awaited<ReturnType<typeof send>>, notFound: string): RequestFailure {
  if (sent?.status === 401) {
    return { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." };
  }
  if (sent?.status === 429) {
    return { ok: false, error: "You’re going a little fast. Try again in a moment." };
  }
  if (sent?.status === 404 && sent.answer?.error === "not_found") {
    return { ok: false, error: notFound };
  }
  return { ok: false, error: "Nothing you entered is lost. Check your connection and try again." };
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
