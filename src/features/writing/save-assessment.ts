import { readSavedAssessment, type Ratings, type SavedAssessment } from "@/writing/self-assessment";

export type SaveAssessmentFailure = { ok: false; error: string; signedOut?: boolean };
export type SaveAssessmentResult =
  { ok: true; assessment: SavedAssessment } | SaveAssessmentFailure;

/** How long to wait for an answer before saying it failed. */
const TIMEOUT_MS = 15_000;

const FAILED: SaveAssessmentFailure = {
  ok: false,
  error: "Couldn’t save your assessment. Your choices are still here: try again.",
};

/**
 * Saves the learner's self-assessment of their attempt (POST /api/writing/attempts/[id]/assessments,
 * P10.7a) and says what to tell them. Never throws. Only the server's own 201 with the assessment
 * counts as saved; any other answer, or none, keeps the form as it is.
 */
export async function saveAssessment(
  attemptId: string,
  body: Ratings & { notes: string },
): Promise<SaveAssessmentResult> {
  let response: Response;
  try {
    response = await fetch(`/api/writing/attempts/${attemptId}/assessments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return FAILED;
  }
  const answer: unknown = await response.json().catch(() => null);
  if (response.status === 201) {
    const assessment = readSavedAssessment(answer);
    return assessment ? { ok: true, assessment } : FAILED;
  }
  if (response.status === 401) {
    return { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." };
  }
  if (response.status === 429) {
    return { ok: false, error: "You’re going a little fast. Try again in a moment." };
  }
  if (response.status === 404 && (answer as { error?: unknown } | null)?.error === "not_found") {
    return { ok: false, error: "This attempt may have been deleted. Reload the page to check." };
  }
  return FAILED;
}
