import { getRequestSession } from "@/server/auth/session";
import { showDrafts } from "@/server/content/draft-preview";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { startReadingAttemptSchema } from "@/server/reading/attempt-requests";
import { createReadingAttempt } from "@/server/repositories/reading-attempts";

/** One passage ID, with plenty to spare. */
const MAX_BODY_BYTES = 1024;

/**
 * POST /api/reading/attempts — start an attempt (P31.3). Same origin, then the session, then the
 * learner's limit for reading attempts (20 a minute), then the body. A passage the learner may not
 * see gets the same 404 as one that doesn't exist.
 */
export function POST(request: Request) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "reading_attempt_write");
    if (limited) return limited;

    const parsed = startReadingAttemptSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const attempt = await createReadingAttempt(session.user.id, parsed.data.passageId, {
      includeDrafts: showDrafts(),
    });
    return attempt ? json({ id: attempt.id }, 201) : json({ error: "not_found" }, 404);
  }, "Start Reading attempt");
}
