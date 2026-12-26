import { readAnalysis, type WritingAnalysis } from "@/writing/analysis/results";

export type AnalyzeFailure = { ok: false; error: string; signedOut?: boolean };
export type AnalyzeResult = { ok: true; analysis: WritingAnalysis } | AnalyzeFailure;

/** How long to wait for an answer before saying it failed. */
const TIMEOUT_MS = 15_000;

/** What is being checked, as the messages name it. */
export type CheckedText = "writing" | "transcript";

/**
 * Checks the learner's text (POST /api/writing/analyze, P10.4b), a draft or a Speaking transcript
 * (Phase 22), and says what to tell them. Never
 * throws. The text is sent as given, so the offsets in the answer fit it.
 */
export async function analyzeText(text: string, what: CheckedText): Promise<AnalyzeResult> {
  const failed: AnalyzeFailure = {
    ok: false,
    error: `Couldn’t check your ${what}. Your answer isn’t affected: try again.`,
  };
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
    return failed;
  }
  if (response.status === 200) {
    const analysis = readAnalysis(answer);
    return analysis ? { ok: true, analysis } : failed;
  }
  if (response.status === 401) {
    return { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." };
  }
  if (response.status === 429) {
    return {
      ok: false,
      error: "You’ve checked your answers many times in the last minute. Try again in a moment.",
    };
  }
  return failed;
}
