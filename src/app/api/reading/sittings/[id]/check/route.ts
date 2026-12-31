import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { handInSittingSchema } from "@/server/reading/attempt-requests";
import { handInReadingSitting } from "@/server/repositories/reading-sittings";

/** Three attempt IDs with their revisions, with plenty to spare. */
const MAX_BODY_BYTES = 1024;

/**
 * POST /api/reading/sittings/[id]/check — hand the three passages in and mark them together
 * (P35.2). As for one attempt: same origin, the session, the limit, the body, and the answers must
 * be saved first (409 `stale_revision`). Handing in again answers 200 with the first result.
 */
export function POST(
  request: Request,
  { params }: RouteContext<"/api/reading/sittings/[id]/check">,
) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "reading_attempt_write");
    if (limited) return limited;

    const parsed = handInSittingSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);

    const { id } = await params;
    const result = await handInReadingSitting(session.user.id, id, parsed.data.revisions);
    switch (result.status) {
      case "checked":
        return json(
          { correctCount: result.correctCount, questionCount: result.questionCount },
          200,
        );
      case "stale":
        return json({ error: "stale_revision" }, 409);
      case "not_found":
        return json({ error: "not_found" }, 404);
    }
  }, "Hand in Reading sitting");
}
