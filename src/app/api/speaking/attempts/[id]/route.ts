import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import {
  deleteSpeakingAttempt,
  updateSpeakingAttempt,
} from "@/server/repositories/speaking-attempts";
import { MAX_ATTEMPT_BODY_BYTES, updateAttemptSchema } from "@/server/speaking/attempt-requests";

/**
 * PATCH /api/speaking/attempts/[id] — change the transcript, self-assessment or notes (P11.7a,
 * .devloop/SPEC.md → Speaking API). Same origin, then the session, then the learner's limit (30 a
 * minute, shared with saving and deleting attempts), then the body.
 *
 * An omitted field keeps its value, null clears it, and the last save wins. The question, duration
 * and recording never change. The learner comes from the session. Another learner's attempt, an
 * unknown ID and a malformed one get the same 404.
 */
export function PATCH(request: Request, { params }: RouteContext<"/api/speaking/attempts/[id]">) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "speaking_attempt_write");
    if (limited) return limited;

    const parsed = updateAttemptSchema.safeParse(
      await readJsonBody(request, MAX_ATTEMPT_BODY_BYTES),
    );
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const attempt = await updateSpeakingAttempt(session.user.id, (await params).id, parsed.data);
    if (!attempt) return json({ error: "not_found" }, 404);
    const { userId: _userId, ...shown } = attempt;
    return json(shown, 200);
  }, "Update Speaking attempt");
}

/**
 * DELETE /api/speaking/attempts/[id] — delete the attempt for good. Same origin, then the session,
 * then the same limit; no body is read. The recording is out of the server's reach: the browser that
 * holds it removes it after a success or a 404 (P11.8).
 */
export function DELETE(request: Request, { params }: RouteContext<"/api/speaking/attempts/[id]">) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "speaking_attempt_write");
    if (limited) return limited;

    const deleted = await deleteSpeakingAttempt(session.user.id, (await params).id);
    return deleted ? json({ deleted: true }, 200) : json({ error: "not_found" }, 404);
  }, "Delete Speaking attempt");
}
