import type { SaveOutcome } from "@/writing/autosave";

/** How long to wait for an answer before trying again. */
const TIMEOUT_MS = 15_000;
/** Browsers refuse a `keepalive` request with more than 64 KB, counted over all in progress. */
const KEEPALIVE_MAX_BYTES = 64_000;
const LONGEST_WAIT_S = 60;

/**
 * Sends one save (PATCH /api/writing/attempts/[id]) and says what came of it. Never throws.
 *
 * `keepalive` lets a save that is already under way finish when the tab closes. Nearly every draft
 * fits; a longer one is sent without it.
 */
export async function saveDraft(id: string, draft: string, revision: number): Promise<SaveOutcome> {
  const body = JSON.stringify({ draft, revision });
  try {
    const response = await fetch(`/api/writing/attempts/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body,
      keepalive: new TextEncoder().encode(body).length <= KEEPALIVE_MAX_BYTES,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return await outcomeOf(response);
  } catch {
    return { kind: navigator.onLine === false ? "offline" : "unavailable" };
  }
}

async function outcomeOf(response: Response): Promise<SaveOutcome> {
  const { status } = response;
  if (status === 200) {
    const revision = await field(response, "revision");
    // Without a revision it isn't our answer: a Wi-Fi sign-in page, for example.
    return Number.isInteger(revision)
      ? { kind: "saved", revision: revision as number }
      : { kind: "unavailable" };
  }
  if (status === 429) return { kind: "rate_limited", retryAfterMs: retryAfterMs(response) };
  if (status === 401) return { kind: "signed_out" };
  if (status === 404) return { kind: "not_found" };
  if (status === 409) {
    const isFinished = (await field(response, "error")) === "attempt_finished";
    return { kind: isFinished ? "finished" : "conflict" };
  }
  if (status >= 400 && status < 500 && status !== 408) return { kind: "refused" };
  return { kind: "unavailable" };
}

async function field(response: Response, name: string) {
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  return body?.[name];
}

/** The server's wait in whole seconds, from 1 to 60. A whole minute when it doesn't say. */
function retryAfterMs(response: Response) {
  const seconds = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
  if (Number.isNaN(seconds)) return LONGEST_WAIT_S * 1000;
  return Math.min(Math.max(seconds, 1), LONGEST_WAIT_S) * 1000;
}
