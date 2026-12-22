import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { addWritingAssessment } from "@/server/repositories/writing-attempts";
import { assessmentSchema } from "@/server/writing/attempt-requests";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";

/**
 * Room for the longest notes: one UTF-16 unit takes at most 6 bytes of JSON (`\u0001`), and the
 * ratings are far under 1 KB.
 */
const MAX_BODY_BYTES = 6 * WRITING_ATTEMPT_LIMITS.notesChars + 1024;

/**
 * POST /api/writing/attempts/[id]/assessments — add a self-assessment (P10.7a, .devloop/SPEC.md →
 * Writing API). Same origin, then the session, then the learner's limit for writing attempts (20 a
 * minute, shared with starting and deleting them), then the body.
 *
 * Each call adds an assessment; earlier ones stay. Draft and completed attempts can both be
 * assessed (owner, 2026-12-14). The learner comes from the session. Another learner's attempt, an
 * unknown ID and a malformed one get the same 404 as PATCH, and nothing is stored. The answer
 * never carries the user ID.
 */
export function POST(
  request: Request,
  { params }: RouteContext<"/api/writing/attempts/[id]/assessments">,
) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "writing_attempt_write");
    if (limited) return limited;

    const parsed = assessmentSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const assessment = await addWritingAssessment(session.user.id, (await params).id, parsed.data);
    if (!assessment) return json({ error: "not_found" }, 404);
    const { userId: _userId, ...shown } = assessment;
    return json(shown, 201);
  }, "Add Writing assessment");
}
