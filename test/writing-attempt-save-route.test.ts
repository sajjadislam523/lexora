import { beforeEach, describe, expect, it, vi } from "vitest";

import { PATCH } from "@/app/api/writing/attempts/[id]/route";
import { getRequestSession } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { isSameOrigin } from "@/server/http/same-origin";
import { saveWritingDraft } from "@/server/repositories/writing-attempts";
import { saveDraftSchema } from "@/server/writing/attempt-requests";

/**
 * PATCH /api/writing/attempts/[id] without a database: what a body may hold, the order of the
 * checks, and what each outcome answers. The integration suite runs the same endpoint against
 * PostgreSQL.
 */
vi.mock("@/server/auth/session", () => ({ getRequestSession: vi.fn() }));
vi.mock("@/server/db/client", () => ({ db: { execute: vi.fn() } }));
vi.mock("@/server/http/rate-limit", () => ({ enforceRateLimit: vi.fn() }));
vi.mock("@/server/http/same-origin", () => ({ isSameOrigin: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({
  saveWritingDraft: vi.fn(),
  deleteWritingAttempt: vi.fn(),
}));

const ATTEMPT = "0b7e5f0e-6c1b-4a53-9a35-0d8f8f6a3f11";
const BODY = { draft: "My answer", revision: 3 };
const updatedAt = new Date("2026-12-17T09:30:00.000Z");
const patch = (body: string = JSON.stringify(BODY)) =>
  PATCH(
    new Request(`http://localhost/api/writing/attempts/${ATTEMPT}`, { method: "PATCH", body }),
    { params: Promise.resolve({ id: ATTEMPT }) },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(isSameOrigin).mockReturnValue(true);
  vi.mocked(getRequestSession).mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(enforceRateLimit).mockResolvedValue(null);
  vi.mocked(saveWritingDraft).mockResolvedValue({ status: "saved", revision: 4, updatedAt });
});

describe("the body", () => {
  const draftOf = (draft: string) => saveDraftSchema.parse({ ...BODY, draft }).draft;

  it("is the text, the revision it is based on and optionally the time spent", () => {
    expect(saveDraftSchema.parse(BODY)).toEqual(BODY);
    expect(saveDraftSchema.parse({ ...BODY, elapsedSeconds: 90 })).toEqual({
      ...BODY,
      elapsedSeconds: 90,
    });
  });

  it("keeps the text as written, and may be empty", () => {
    expect(draftOf("")).toBe("");
    expect(draftOf("  Text \n\n")).toBe("  Text \n\n");
    expect(draftOf("\u{1F600}".repeat(20_000))).toBe("\u{1F600}".repeat(20_000));
  });

  it("repairs what PostgreSQL can't store", () => {
    expect(draftOf("a\0b\0")).toBe("ab");
    expect(draftOf("half \uD83D emoji")).toBe("half \uFFFD emoji");
  });

  it.each([
    ["no draft", { revision: 3 }],
    ["no revision", { draft: "My answer" }],
    ["a draft that isn't text", { ...BODY, draft: null }],
    ["a draft over 20,000 letters", { ...BODY, draft: "a".repeat(20_001) }],
    ["a draft over 20,000 emoji", { ...BODY, draft: "\u{1F600}".repeat(20_001) }],
    ["a revision below zero", { ...BODY, revision: -1 }],
    ["part of a revision", { ...BODY, revision: 1.5 }],
    ["a revision as text", { ...BODY, revision: "3" }],
    ["a revision the next one can't follow", { ...BODY, revision: 2_147_483_647 }],
    ["time below zero", { ...BODY, elapsedSeconds: -1 }],
    ["part of a second", { ...BODY, elapsedSeconds: 1.5 }],
    ["no time at all, spelled out", { ...BODY, elapsedSeconds: null }],
    ["a word count", { ...BODY, wordCount: 2 }],
    ["a user ID", { ...BODY, userId: "someone-else" }],
    ["a status", { ...BODY, status: "completed" }],
    ["a title", { ...BODY, title: "My essay" }],
  ])("refuses %s", (_, body) => {
    expect(saveDraftSchema.safeParse(body).success).toBe(false);
  });
});

describe("the checks", () => {
  it("refuses another site before it reads the session", async () => {
    vi.mocked(isSameOrigin).mockReturnValue(false);
    expect((await patch()).status).toBe(403);
    expect(getRequestSession).not.toHaveBeenCalled();
  });

  it("refuses a visitor before counting the request", async () => {
    vi.mocked(getRequestSession).mockResolvedValue(null);
    expect((await patch()).status).toBe(401);
    expect(enforceRateLimit).not.toHaveBeenCalled();
  });

  it("applies the learner's own limit for saves before reading the body", async () => {
    vi.mocked(enforceRateLimit).mockResolvedValue(new Response(null, { status: 429 }));
    expect((await patch("not json")).status).toBe(429);
    expect(enforceRateLimit).toHaveBeenCalledWith("learner", "writing_draft_save");
  });

  it.each([
    ["text that isn't JSON", "not json"],
    ["nothing", ""],
    ["a body the schema refuses", JSON.stringify({ ...BODY, wordCount: 2 })],
    // Valid apart from its size, so only the size check can refuse it.
    ["more than any draft needs", JSON.stringify(BODY) + " ".repeat(121_024)],
  ])("refuses %s", async (_, body) => {
    const response = await patch(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request" });
  });

  it("has room for the longest text the editor allows", async () => {
    // Six bytes of JSON for each character: no text needs more.
    const draft = "\u0001".repeat(20_000);
    expect((await patch(JSON.stringify({ ...BODY, draft }))).status).toBe(200);
    expect(vi.mocked(saveWritingDraft).mock.calls[0]?.[2].draft).toBe(draft);
  });

  it("saves nothing when it refuses", async () => {
    vi.mocked(isSameOrigin).mockReturnValueOnce(false);
    await patch();
    vi.mocked(getRequestSession).mockResolvedValueOnce(null);
    await patch();
    vi.mocked(enforceRateLimit).mockResolvedValueOnce(new Response(null, { status: 429 }));
    await patch();
    await patch("{}");
    expect(saveWritingDraft).not.toHaveBeenCalled();
  });
});

describe("saving", () => {
  it("saves the session's learner's attempt, on the revision the text is based on", async () => {
    await patch(JSON.stringify({ ...BODY, elapsedSeconds: 90 }));
    expect(saveWritingDraft).toHaveBeenCalledExactlyOnceWith("learner", ATTEMPT, {
      draft: "My answer",
      expectedRevision: 3,
      elapsedSeconds: 90,
    });
  });

  it.each([
    [
      { status: "saved", revision: 4, updatedAt },
      200,
      { revision: 4, updatedAt: "2026-12-17T09:30:00.000Z" },
    ],
    [{ status: "stale", revision: 7 }, 409, { error: "stale_revision", revision: 7 }],
    [{ status: "finished" }, 409, { error: "attempt_finished" }],
    [{ status: "not_found" }, 404, { error: "not_found" }],
  ] as const)("answers %j", async (result, status, body) => {
    vi.mocked(saveWritingDraft).mockResolvedValue(result);
    const response = await patch();
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(body);
  });

  it("answers an outage with a plain 503, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(saveWritingDraft).mockRejectedValue(new TypeError("My answer"));
    const response = await patch();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
    expect(log.mock.calls).toEqual([["Save Writing draft failed", "TypeError"]]);
  });
});
