import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { deleteWritingAttempt, saveWritingDraft } from "@/server/repositories/writing-attempts";
import { saveDraftSchema } from "@/server/writing/attempt-requests";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";

/**
 * Room for any text the editor allows. One UTF-16 unit, which is what the editor's limit counts,
 * takes at most 6 bytes of JSON (`\u0001`); the rest of the body is far under 1 KB.
 */
const MAX_BODY_BYTES = 6 * WRITING_ATTEMPT_LIMITS.draftChars + 1024;

/**
 * PATCH /api/writing/attempts/[id] — save the draft (.devloop/SPEC.md → Writing API). Same origin,
 * then the session, then the learner's limit (60 a minute, apart from starting attempts), then the
 * body.
 *
 * The learner comes from the session. Another learner's attempt, an unknown ID and a malformed one
 * get the same 404. Two refusals are a 409, and neither changes anything: `stale_revision` (the
 * text is based on an older save) and `attempt_finished`. Sending the last save again, because its
 * answer was lost, succeeds.
 */
export function PATCH(request: Request, { params }: RouteContext<"/api/writing/attempts/[id]">) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "writing_draft_save");
    if (limited) return limited;

    const parsed = saveDraftSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const { draft, revision, elapsedSeconds } = parsed.data;
    const result = await saveWritingDraft(session.user.id, (await params).id, {
      draft,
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
  }, "Save Writing draft");
}

/**
 * DELETE /api/writing/attempts/[id] — delete the attempt (.devloop/SPEC.md → Writing API, P9.9b).
 * Same origin, then the session, then the learner's limit for writing attempts (20 a minute,
 * shared with starting them), then the delete.
 *
 * Any status can be deleted, and its self-assessments go with it. The learner comes from the
 * session and no body is read. Another learner's attempt, an unknown ID and a malformed one get
 * the same 404 as PATCH, and nothing is deleted.
 */
export function DELETE(request: Request, { params }: RouteContext<"/api/writing/attempts/[id]">) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "writing_attempt_write");
    if (limited) return limited;

    const deleted = await deleteWritingAttempt(session.user.id, (await params).id);
    return deleted ? json({ deleted: true }, 200) : json({ error: "not_found" }, 404);
  }, "Delete Writing attempt");
}
