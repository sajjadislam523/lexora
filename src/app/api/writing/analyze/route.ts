import { languageContent } from "@/language";
import { getRequestSession } from "@/server/auth/session";
import { readJsonBody } from "@/server/http/json-body";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { guarded, json, unauthenticated } from "@/server/http/responses";
import { isSameOrigin } from "@/server/http/same-origin";
import { analyzeWriting } from "@/server/writing/analyze";
import { analyzeSchema, MAX_DRAFT_BODY_BYTES } from "@/server/writing/attempt-requests";

/**
 * POST /api/writing/analyze — check a draft, or a Speaking transcript (Phase 22), for common
 * mistakes, linking words and repeated vocabulary (P10.4b, .devloop/SPEC.md → Writing API). Same origin, then the session, then the learner's limit (20 a
 * minute), then the body.
 *
 * The text comes from the page, so it can be checked before it is saved. Nothing is stored, no
 * attempt is read, and the text is never logged. The offsets in the answer fit the text as sent.
 */
export function POST(request: Request) {
  return guarded(async () => {
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    const session = await getRequestSession(request);
    if (!session) return unauthenticated();
    const limited = await enforceRateLimit(session.user.id, "writing_analyze");
    if (limited) return limited;

    const parsed = analyzeSchema.safeParse(await readJsonBody(request, MAX_DRAFT_BODY_BYTES));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);
    return json(await analyzeWriting(parsed.data.text, languageContent), 200);
  }, "Analyse Writing draft");
}
