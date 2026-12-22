import { getRequestSession } from "@/server/auth/session";
import { showDrafts } from "@/server/content/draft-preview";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { createWritingAttempt } from "@/server/repositories/writing-attempts";
import { startAttemptSchema } from "@/server/writing/attempt-requests";

/** A prompt's ID and a short title; anything larger isn't this request. */
const MAX_BODY_BYTES = 2048;

/**
 * POST /api/writing/attempts — start an attempt on a Writing prompt (.devloop/SPEC.md → Writing
 * API). Same origin, then the session, then the learner's limit (20 a minute), then the body.
 *
 * The learner comes from the session. An unknown prompt, a retired one and a draft outside local
 * draft preview get the same 404, so the answer says nothing about unpublished content. Each
 * request starts its own attempt: a learner may answer a prompt more than once.
 */
export function POST(request: Request) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "writing_attempt_write");
    if (limited) return limited;

    const parsed = startAttemptSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const attempt = await createWritingAttempt(session.user.id, parsed.data, {
      includeDrafts: showDrafts(),
    });
    if (!attempt) return json({ error: "not_found" }, 404);
    const { id, promptId, title, status, revision, startedAt } = attempt;
    return json({ id, promptId, title, status, revision, startedAt }, 201);
  }, "Start writing attempt");
}
