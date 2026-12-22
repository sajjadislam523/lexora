import { attemptHref } from "./attempt-presentation";

export type StartFailure = { ok: false; error: string; signedOut?: boolean };
export type StartResult = { ok: true; href: string } | StartFailure;

const FAILED: StartFailure = { ok: false, error: "Couldn’t start your attempt. Try again." };

/** Starts an attempt on the prompt and says where it opens, or what to tell the learner. */
export async function startAttempt(promptId: string): Promise<StartResult> {
  let response: Response;
  try {
    response = await fetch("/api/writing/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ promptId }),
    });
  } catch {
    return FAILED;
  }
  if (response.status === 401) {
    return { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." };
  }
  if (response.status === 429) {
    return { ok: false, error: "You’re going a little fast. Try again in a moment." };
  }
  if (response.status === 404) {
    return { ok: false, error: "This prompt isn’t available any more." };
  }
  if (!response.ok) return FAILED;
  const body = (await response.json().catch(() => null)) as { id?: unknown } | null;
  return typeof body?.id === "string" ? { ok: true, href: attemptHref(body.id) } : FAILED;
}
