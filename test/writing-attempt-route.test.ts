import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/writing/attempts/route";
import { getRequestSession } from "@/server/auth/session";
import { showDrafts } from "@/server/content/draft-preview";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { isSameOrigin } from "@/server/http/same-origin";
import { createWritingAttempt } from "@/server/repositories/writing-attempts";
import { startAttemptSchema } from "@/server/writing/attempt-requests";

/**
 * POST /api/writing/attempts without a database: what a body may hold, the order of the checks, and
 * that a failure says nothing. The integration suite runs the same endpoint against PostgreSQL.
 */
vi.mock("@/server/auth/session", () => ({ getRequestSession: vi.fn() }));
vi.mock("@/server/content/draft-preview", () => ({ showDrafts: vi.fn() }));
vi.mock("@/server/db/client", () => ({ db: { execute: vi.fn() } }));
vi.mock("@/server/http/rate-limit", () => ({ enforceRateLimit: vi.fn() }));
vi.mock("@/server/http/same-origin", () => ({ isSameOrigin: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({ createWritingAttempt: vi.fn() }));

const PROMPT = "task-2-remote-work";
const post = (body: string = JSON.stringify({ promptId: PROMPT })) =>
  POST(new Request("http://localhost/api/writing/attempts", { method: "POST", body }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(isSameOrigin).mockReturnValue(true);
  vi.mocked(getRequestSession).mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(enforceRateLimit).mockResolvedValue(null);
  vi.mocked(showDrafts).mockReturnValue(false);
  vi.mocked(createWritingAttempt).mockResolvedValue(null);
});

describe("the body", () => {
  it("is a prompt ID and an optional title, trimmed", () => {
    expect(startAttemptSchema.parse({ promptId: PROMPT })).toEqual({ promptId: PROMPT });
    expect(startAttemptSchema.parse({ promptId: PROMPT, title: "  My essay " })).toEqual({
      promptId: PROMPT,
      title: "My essay",
    });
    expect(startAttemptSchema.safeParse({ promptId: PROMPT, title: "é".repeat(100) }).success).toBe(
      true,
    );
  });

  it.each([
    ["no prompt", {}],
    ["a malformed prompt ID", { promptId: "Task 2" }],
    ["a NUL byte in the ID", { promptId: "task-2\0" }],
    ["an ID that is too long", { promptId: "a".repeat(161) }],
    ["an empty title", { promptId: PROMPT, title: "   " }],
    ["a title that is too long", { promptId: PROMPT, title: "a".repeat(101) }],
    ["a NUL byte in the title", { promptId: PROMPT, title: "My\0essay" }],
    ["a line break in the title", { promptId: PROMPT, title: "My\nessay" }],
    ["a user ID", { promptId: PROMPT, userId: "someone-else" }],
    ["a status", { promptId: PROMPT, status: "completed" }],
    ["a list", [PROMPT]],
  ])("refuses %s", (_, body) => {
    expect(startAttemptSchema.safeParse(body).success).toBe(false);
  });
});

describe("the checks", () => {
  it("refuses another site before it reads the session", async () => {
    vi.mocked(isSameOrigin).mockReturnValue(false);
    expect((await post()).status).toBe(403);
    expect(getRequestSession).not.toHaveBeenCalled();
  });

  it("refuses a visitor before counting the request", async () => {
    vi.mocked(getRequestSession).mockResolvedValue(null);
    expect((await post()).status).toBe(401);
    expect(enforceRateLimit).not.toHaveBeenCalled();
  });

  it("applies the learner's limit before reading the body", async () => {
    vi.mocked(enforceRateLimit).mockResolvedValue(new Response(null, { status: 429 }));
    expect((await post("not json")).status).toBe(429);
    expect(enforceRateLimit).toHaveBeenCalledWith("learner", "writing_attempt_write");
  });

  it.each([
    ["text that isn't JSON", "not json"],
    ["nothing", ""],
    // Valid apart from its size, so only the size check can refuse it.
    ["more than 2 KB", JSON.stringify({ promptId: PROMPT }) + " ".repeat(2048)],
  ])("refuses %s", async (_, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request" });
  });

  it("starts nothing when it refuses", async () => {
    vi.mocked(isSameOrigin).mockReturnValueOnce(false);
    await post();
    vi.mocked(getRequestSession).mockResolvedValueOnce(null);
    await post();
    vi.mocked(enforceRateLimit).mockResolvedValueOnce(new Response(null, { status: 429 }));
    await post();
    await post("{}");
    expect(createWritingAttempt).not.toHaveBeenCalled();
  });
});

describe("starting", () => {
  it.each([false, true])("takes drafts only from draft preview (%s)", async (includeDrafts) => {
    vi.mocked(showDrafts).mockReturnValue(includeDrafts);
    await post();
    expect(createWritingAttempt).toHaveBeenCalledExactlyOnceWith(
      "learner",
      { promptId: PROMPT },
      { includeDrafts },
    );
  });

  it("answers an outage with a plain 503, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createWritingAttempt).mockRejectedValue(new TypeError("secret detail"));
    const response = await post();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
    expect(log.mock.calls).toEqual([["Start writing attempt failed", "TypeError"]]);
  });
});
