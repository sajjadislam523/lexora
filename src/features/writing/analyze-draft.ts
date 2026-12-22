import { readAnalysis, type WritingAnalysis } from "@/writing/analysis/results";

export type AnalyzeFailure = { ok: false; error: string; signedOut?: boolean };
export type AnalyzeResult = { ok: true; analysis: WritingAnalysis } | AnalyzeFailure;

/** How long to wait for an answer before saying it failed. */
const TIMEOUT_MS = 15_000;

const FAILED: AnalyzeFailure = {
  ok: false,
  error: "Couldn’t check your writing. Your answer isn’t affected: try again.",
};

/**
 * Checks the learner's text (POST /api/writing/analyze, P10.4b) and says what to tell them. Never
 * throws. The text is sent as given, so the offsets in the answer fit it.
 */
export async function analyzeDraft(text: string): Promise<AnalyzeResult> {
  let response: Response;
  let answer: unknown;
  try {
    response = await fetch("/api/writing/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    answer = await response.json().catch(() => null);
  } catch {
    return FAILED;
  }
  if (response.status === 200) {
    const analysis = readAnalysis(answer);
    return analysis ? { ok: true, analysis } : FAILED;
  }
  if (response.status === 401) {
    return { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." };
  }
  if (response.status === 429) {
    return {
      ok: false,
      error: "You’ve checked your writing many times in the last minute. Try again in a moment.",
    };
  }
  return FAILED;
}
