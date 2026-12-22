import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { completeWritingAttempt } from "@/server/repositories/writing-attempts";
import { completeAttemptSchema } from "@/server/writing/attempt-requests";

/** `{ "elapsedSeconds": 1234 }`, with plenty to spare. */
const MAX_BODY_BYTES = 1024;

/**
 * POST /api/writing/attempts/[id]/complete — finish an attempt (P10.9a, .devloop/SPEC.md → Writing
 * API). Same origin, then the session, then the learner's limit for writing attempts (20 a minute,
 * shared with starting, deleting and assessing them), then the body.
 *
 * The draft must be saved first (P10.9b); this changes only the status, the completion time and
 * the writing time, which never goes down. Completing again answers 200 with the first completion
 * time. An archived attempt gets PATCH's 409 `attempt_finished`. Another learner's attempt, an
 * unknown ID and a malformed one get the same 404 as PATCH. The answer carries neither the text nor
 * the user ID.
 */
export function POST(
  request: Request,
  { params }: RouteContext<"/api/writing/attempts/[id]/complete">,
) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "writing_attempt_write");
    if (limited) return limited;

    const parsed = completeAttemptSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const result = await completeWritingAttempt(session.user.id, (await params).id, parsed.data);
    switch (result.status) {
      case "completed":
        return json(result.attempt, 200);
      case "finished":
        return json({ error: "attempt_finished" }, 409);
      case "not_found":
        return json({ error: "not_found" }, 404);
    }
  }, "Complete Writing attempt");
}
