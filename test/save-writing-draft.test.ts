import { afterEach, describe, expect, it, vi } from "vitest";

import { saveDraft } from "@/features/writing/save-draft";
import { saveDraftSchema } from "@/server/writing/attempt-requests";

/** One save: what it sends, and what each answer means for the editor. */
const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const REQUEST = { draft: "Text", revision: 3, elapsedSeconds: 0 };
const answer = (status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
  vi.fn<typeof fetch>(async () => Response.json(body, { status, headers }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("saving a draft", () => {
  it("sends the text, its revision and the writing time, and gives up after 15 seconds", async () => {
    const fetch = answer(200, { revision: 4, updatedAt: "2026-12-17T09:30:00.000Z" });
    const timeout = vi.spyOn(AbortSignal, "timeout");
    vi.stubGlobal("fetch", fetch);
    expect(await saveDraft(ID, { draft: "My answer", revision: 3, elapsedSeconds: 754 })).toEqual({
      kind: "saved",
      revision: 4,
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(`/api/writing/attempts/${ID}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ draft: "My answer", revision: 3, elapsedSeconds: 754 }),
      keepalive: true,
      signal: timeout.mock.results[0]!.value,
    });
    expect(timeout).toHaveBeenCalledExactlyOnceWith(15_000);
  });

  it("outlives the page when the browser allows it, up to 64,000 bytes", async () => {
    const fetch = answer(200, { revision: 1 });
    vi.stubGlobal("fetch", fetch);
    // Three bytes a letter, so counting characters would be wrong.
    const around = JSON.stringify({ draft: "", revision: 0, elapsedSeconds: 2_400 }).length;
    const letters = Math.floor((64_000 - around) / 3);
    const rest = "a".repeat((64_000 - around) % 3);
    const draft = "ক".repeat(letters) + rest;
    await saveDraft(ID, { draft, revision: 0, elapsedSeconds: 2_400 });
    await saveDraft(ID, { draft: draft + "a", revision: 0, elapsedSeconds: 2_400 });
    expect(fetch.mock.calls.map(([, init]) => init?.keepalive)).toEqual([true, false]);
  });

  it.each([
    [0, true],
    [2_147_483_646, true],
    [2_147_483_647, false],
    [-1, false],
    [1.5, false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
  ])("sends a writing time of %d only if the server accepts it: %s", async (seconds, sent) => {
    const fetch = answer(200, { revision: 4 });
    vi.stubGlobal("fetch", fetch);
    await saveDraft(ID, { ...REQUEST, elapsedSeconds: seconds });
    const body = JSON.parse(fetch.mock.calls[0]![1]!.body as string) as Record<string, unknown>;
    expect("elapsedSeconds" in body).toBe(sent);
    // Left out, the stored time stays; a time the server refused would stop all saving.
    expect(saveDraftSchema.safeParse(body).success).toBe(true);
  });

  it("leaves out exactly what the server refuses", () => {
    const largest = { ...REQUEST, elapsedSeconds: 2_147_483_646 };
    expect(saveDraftSchema.safeParse(largest).success).toBe(true);
    expect(saveDraftSchema.safeParse({ ...largest, elapsedSeconds: 2_147_483_647 }).success).toBe(
      false,
    );
  });

  it.each([
    [400, { error: "invalid_request" }, "refused"],
    [401, { error: "unauthenticated" }, "signed_out"],
    [403, { error: "forbidden" }, "refused"],
    [404, { error: "not_found" }, "not_found"],
    [408, {}, "unavailable"],
    [409, { error: "stale_revision", revision: 7 }, "conflict"],
    [409, { error: "attempt_finished" }, "finished"],
    [413, {}, "refused"],
    [500, {}, "unavailable"],
    [503, { error: "unavailable" }, "unavailable"],
    // Not our answer, though it looks like a success.
    [200, {}, "unavailable"],
    [200, { revision: "4" }, "unavailable"],
    [200, null, "unavailable"],
  ])("reads %i %j as %s", async (status, body, kind) => {
    vi.stubGlobal("fetch", answer(status, body));
    expect(await saveDraft(ID, REQUEST)).toEqual({ kind });
  });

  it.each([
    [200, "unavailable"],
    [409, "conflict"],
    [502, "unavailable"],
  ])("reads a %i that isn't JSON as %s", async (status, kind) => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response("<html>", { status })),
    );
    expect(await saveDraft(ID, REQUEST)).toEqual({ kind });
  });

  it.each([
    ["42", 42_000],
    ["0", 1_000],
    ["3600", 60_000],
    ["soon", 60_000],
    [null, 60_000],
  ])("waits %s seconds after too many saves", async (header, retryAfterMs) => {
    vi.stubGlobal("fetch", answer(429, {}, header === null ? {} : { "retry-after": header }));
    expect(await saveDraft(ID, REQUEST)).toEqual({ kind: "rate_limited", retryAfterMs });
  });

  it.each([
    ["the server can't be reached", new TypeError("Failed to fetch"), true, "unavailable"],
    ["the answer takes too long", new DOMException("", "TimeoutError"), true, "unavailable"],
    ["the browser is offline", new TypeError("Failed to fetch"), false, "offline"],
  ])("never throws when %s", async (_, error, onLine, kind) => {
    vi.stubGlobal("navigator", { onLine });
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(error));
    expect(await saveDraft(ID, REQUEST)).toEqual({ kind });
  });
});
