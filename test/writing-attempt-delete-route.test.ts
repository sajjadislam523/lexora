import { beforeEach, describe, expect, it, vi } from "vitest";

import { DELETE } from "@/app/api/writing/attempts/[id]/route";
import { getRequestSession } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { isSameOrigin } from "@/server/http/same-origin";
import { deleteWritingAttempt } from "@/server/repositories/writing-attempts";

/**
 * DELETE /api/writing/attempts/[id] without a database (P9.9b): the order of the checks, whose
 * attempt is deleted, and what each outcome answers. The integration suite runs the same endpoint
 * against PostgreSQL.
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
const remove = (body?: string) =>
  DELETE(
    new Request(`http://localhost/api/writing/attempts/${ATTEMPT}`, { method: "DELETE", body }),
    { params: Promise.resolve({ id: ATTEMPT }) },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(isSameOrigin).mockReturnValue(true);
  vi.mocked(getRequestSession).mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(enforceRateLimit).mockResolvedValue(null);
  vi.mocked(deleteWritingAttempt).mockResolvedValue(true);
});

describe("the checks", () => {
  it("refuses another site before it reads the session", async () => {
    vi.mocked(isSameOrigin).mockReturnValue(false);
    const response = await remove();
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "forbidden" });
    expect(getRequestSession).not.toHaveBeenCalled();
  });

  it("refuses a visitor before counting the request", async () => {
    vi.mocked(getRequestSession).mockResolvedValue(null);
    const response = await remove();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthenticated" });
    expect(enforceRateLimit).not.toHaveBeenCalled();
  });

  it("counts against the learner's limit for writing attempts, shared with starting them", async () => {
    vi.mocked(enforceRateLimit).mockResolvedValue(new Response(null, { status: 429 }));
    expect((await remove()).status).toBe(429);
    expect(enforceRateLimit).toHaveBeenCalledExactlyOnceWith("learner", "writing_attempt_write");
  });

  it("deletes nothing when it refuses", async () => {
    vi.mocked(isSameOrigin).mockReturnValueOnce(false);
    await remove();
    vi.mocked(getRequestSession).mockResolvedValueOnce(null);
    await remove();
    vi.mocked(enforceRateLimit).mockResolvedValueOnce(new Response(null, { status: 429 }));
    await remove();
    expect(deleteWritingAttempt).not.toHaveBeenCalled();
  });
});

describe("deleting", () => {
  it("deletes the session's learner's attempt once", async () => {
    await remove();
    expect(deleteWritingAttempt).toHaveBeenCalledExactlyOnceWith("learner", ATTEMPT);
  });

  it("reads no body, so one naming another learner changes nothing", async () => {
    await remove(JSON.stringify({ userId: "someone-else" }));
    expect(deleteWritingAttempt).toHaveBeenCalledExactlyOnceWith("learner", ATTEMPT);
  });

  it.each([
    [true, 200, { deleted: true }],
    // Another learner's attempt, an unknown ID and a malformed one: the same answer as PATCH.
    [false, 404, { error: "not_found" }],
  ] as const)("answers a delete that returned %j", async (deleted, status, body) => {
    vi.mocked(deleteWritingAttempt).mockResolvedValue(deleted);
    const response = await remove();
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(body);
  });

  it("answers an outage with a plain 503, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(deleteWritingAttempt).mockRejectedValue(new TypeError("My answer"));
    const response = await remove();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
    expect(log.mock.calls).toEqual([["Delete Writing attempt failed", "TypeError"]]);
  });
});
