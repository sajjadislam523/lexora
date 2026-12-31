import { showDrafts } from "@/server/content/draft-preview";
import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { startSittingSchema } from "@/server/reading/attempt-requests";
import { startReadingSitting } from "@/server/repositories/reading-sittings";

/** One test ID, with plenty to spare. */
const MAX_BODY_BYTES = 1024;

/**
 * POST /api/reading/sittings — start a full practice, and its clock (P35.2). Same origin, then the
 * session, then the learner's limit for reading attempts (20 a minute), then the body. With an open
 * sitting of the test, it answers with that one. A test the learner may not see gets the same 404 as
 * one that doesn't exist.
 */
export function POST(request: Request) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "reading_attempt_write");
    if (limited) return limited;

    const parsed = startSittingSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const sitting = await startReadingSitting(session.user.id, parsed.data.testId, {
      includeDrafts: showDrafts(),
    });
    return sitting ? json({ id: sitting.id }, 201) : json({ error: "not_found" }, 404);
  }, "Start Reading sitting");
}
