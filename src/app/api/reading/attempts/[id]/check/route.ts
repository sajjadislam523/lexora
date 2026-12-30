import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { checkAttemptSchema } from "@/server/reading/attempt-requests";
import { checkReadingAttempt } from "@/server/repositories/reading-attempts";

/** `{ "revision": 12 }`, with plenty to spare. */
const MAX_BODY_BYTES = 1024;

/**
 * POST /api/reading/attempts/[id]/check — mark the saved answers (P31.4). Same origin, then the
 * session, then the learner's limit for reading attempts (20 a minute, shared with starting them),
 * then the body.
 *
 * The answers must be saved first: `revision` names the save the learner is looking at, so answers
 * from another tab are never checked unseen (409 `stale_revision`). Checking again answers 200 with
 * the first result. Another learner's attempt, an unknown ID and a malformed one get the same 404.
 * The answer holds the score only; the attempt's page shows the reasons.
 */
export function POST(
  request: Request,
  { params }: RouteContext<"/api/reading/attempts/[id]/check">,
) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "reading_attempt_write");
    if (limited) return limited;

    const parsed = checkAttemptSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const result = await checkReadingAttempt(
      session.user.id,
      (await params).id,
      parsed.data.revision,
    );
    switch (result.status) {
      case "checked":
        return json(
          { correctCount: result.correctCount, questionCount: result.questionCount },
          200,
        );
      case "stale":
        return json({ error: "stale_revision", revision: result.revision }, 409);
      case "not_found":
        return json({ error: "not_found" }, 404);
    }
  }, "Check Reading attempt");
}
