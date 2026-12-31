import { getRequestSession } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import {
  deleteReadingSitting,
  readingSittingRemainingMs,
} from "@/server/repositories/reading-sittings";

/**
 * GET /api/reading/sittings/[id] — how long the clock still has (P35.2), in milliseconds, by the
 * server's time: the learner's device can be wrong, or asleep. Nothing else is said, and nothing changes.
 * Another learner's sitting, an unknown ID and a malformed one get the same 404.
 */
export function GET(request: Request, { params }: RouteContext<"/api/reading/sittings/[id]">) {
  return guarded(async () => {
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const remainingMs = await readingSittingRemainingMs(session.user.id, (await params).id);
    return remainingMs === null ? json({ error: "not_found" }, 404) : json({ remainingMs }, 200);
  }, "Read Reading sitting's time");
}

/**
 * DELETE /api/reading/sittings/[id] — delete the sitting with its three attempts, handed in or not
 * (P35.2). As for an attempt: same origin, the session, the limit, and one 404 for all it can't find.
 */
export function DELETE(request: Request, { params }: RouteContext<"/api/reading/sittings/[id]">) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "reading_attempt_write");
    if (limited) return limited;

    const deleted = await deleteReadingSitting(session.user.id, (await params).id);
    return deleted ? json({ deleted: true }, 200) : json({ error: "not_found" }, 404);
  }, "Delete Reading sitting");
}
