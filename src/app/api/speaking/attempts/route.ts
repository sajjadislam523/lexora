import { getRequestSession } from "@/server/auth/session";
import { showDrafts } from "@/server/content/draft-preview";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { createSpeakingAttempt } from "@/server/repositories/speaking-attempts";
import { createAttemptSchema, MAX_ATTEMPT_BODY_BYTES } from "@/server/speaking/attempt-requests";

/**
 * POST /api/speaking/attempts — save an answer (P11.7a, .devloop/SPEC.md → Speaking API). Same
 * origin, then the session, then the learner's limit (30 a minute, shared with changing and
 * deleting attempts), then the body.
 *
 * No audio comes here: at most the key of a recording in the learner's own browser. The learner
 * comes from the session. An unknown question, a retired one and a draft outside local draft
 * preview get the same 404. The answer never carries the user ID.
 */
export function POST(request: Request) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "speaking_attempt_write");
    if (limited) return limited;

    const parsed = createAttemptSchema.safeParse(
      await readJsonBody(request, MAX_ATTEMPT_BODY_BYTES),
    );
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const attempt = await createSpeakingAttempt(session.user.id, parsed.data, {
      includeDrafts: showDrafts(),
    });
    if (!attempt) return json({ error: "not_found" }, 404);
    const { userId: _userId, ...shown } = attempt;
    return json(shown, 201);
  }, "Save Speaking attempt");
}
