import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { MAX_ANSWERS_BODY_BYTES, saveAnswersSchema } from "@/server/reading/attempt-requests";
import { deleteReadingAttempt, saveReadingAnswers } from "@/server/repositories/reading-attempts";

/**
 * PATCH /api/reading/attempts/[id] — save the answers (P31.3). Same origin, then the session, then
 * the learner's limit for saves (60 a minute, apart from starting attempts), then the body.
 *
 * Answers as a Writing draft's save does: another learner's attempt, an unknown ID and a malformed
 * one get the same 404; `stale_revision` and `attempt_finished` (it was checked) are a 409 and
 * change nothing; sending the last save again succeeds. It never says whether an answer is right.
 */
export function PATCH(request: Request, { params }: RouteContext<"/api/reading/attempts/[id]">) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "reading_answer_save");
    if (limited) return limited;

    const body = await readJsonBody(request, MAX_ANSWERS_BODY_BYTES);
    const parsed = saveAnswersSchema.safeParse(body);
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const { answers, revision, elapsedSeconds } = parsed.data;
    const result = await saveReadingAnswers(session.user.id, (await params).id, {
      answers,
      expectedRevision: revision,
      elapsedSeconds,
    });
    switch (result.status) {
      case "saved":
        return json({ revision: result.revision, updatedAt: result.updatedAt }, 200);
      case "stale":
        return json({ error: "stale_revision", revision: result.revision }, 409);
      case "finished":
        return json({ error: "attempt_finished" }, 409);
      case "not_found":
        return json({ error: "not_found" }, 404);
    }
  }, "Save Reading answers");
}

/**
 * DELETE /api/reading/attempts/[id] — delete the attempt, checked or not (P31.5). Same origin, then
 * the session, then the learner's limit for reading attempts (20 a minute, shared with starting and
 * checking them), then the delete. No body is read. Another learner's attempt, an unknown ID and a
 * malformed one get the same 404 as PATCH.
 */
export function DELETE(request: Request, { params }: RouteContext<"/api/reading/attempts/[id]">) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "reading_attempt_write");
    if (limited) return limited;

    const deleted = await deleteReadingAttempt(session.user.id, (await params).id);
    return deleted ? json({ deleted: true }, 200) : json({ error: "not_found" }, 404);
  }, "Delete Reading attempt");
}
