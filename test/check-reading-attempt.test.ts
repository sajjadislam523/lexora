import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkAttempt, deleteAttempt, saveAnswers } from "@/features/reading/attempt-requests";
import type { SettledDraft } from "@/lib/draft-keeper";

/** What the learner is told when checking the answers works, or doesn't (P31.4). */
const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const keeper = (settled: SettledDraft = "saved") => ({
  whenSaved: vi.fn().mockResolvedValue(settled),
  read: () => ({ revision: 4 }) as never,
});
const answer = (status: number, body: unknown = {}) =>
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(body, { status }));

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("checking an attempt", () => {
  it("saves first, then names the save it checks", async () => {
    answer(200, { correctCount: 9, questionCount: 13 });
    const draft = keeper();
    expect(await checkAttempt(ID, draft)).toEqual({ ok: true });
    expect(draft.whenSaved).toHaveBeenCalledOnce();
    const [url, init] = vi.mocked(fetch).mock.calls[0]!;
    expect([url, init!.method, init!.body]).toEqual([
      `/api/reading/attempts/${ID}/check`,
      "POST",
      '{"revision":4}',
    ]);
  });

  it.each([
    ["timeout", "aren’t saved yet"],
    ["unavailable", "aren’t saved yet"],
    ["offline", "You’re offline"],
    ["rate_limited", "a little fast"],
    ["signed_out", "Your session ended"],
    ["not_found", "may have been deleted"],
    ["refused", "can’t be saved right now"],
    ["conflict", "in another tab"],
  ] as const)("checks nothing while the answers are unsaved: %s", async (settled, words) => {
    const result = await checkAttempt(ID, keeper(settled));
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining(words) });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("goes to the result when another tab checked it already", async () => {
    expect(await checkAttempt(ID, keeper("finished"))).toEqual({ ok: true });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [401, {}, "Your session ended"],
    [429, {}, "a little fast"],
    [404, { error: "not_found" }, "may have been deleted"],
    [409, { error: "stale_revision" }, "in another tab"],
    [503, { error: "unavailable" }, "Couldn’t check your answers"],
    [200, { page: "Wi-Fi sign-in" }, "Couldn’t check your answers"],
  ])("says what went wrong: %i", async (status, body, words) => {
    answer(status, body);
    expect(await checkAttempt(ID, keeper())).toMatchObject({
      ok: false,
      error: expect.stringContaining(words),
    });
  });

  it("says so when no answer comes", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("offline"));
    expect(await checkAttempt(ID, keeper())).toMatchObject({ ok: false });
  });
});

it("sends every answer with a save, not the packed text", async () => {
  answer(200, { revision: 5 });
  expect(await saveAnswers(ID, { draft: '{"one":"true"}', revision: 4 })).toEqual({
    kind: "saved",
    revision: 5,
  });
  expect(vi.mocked(fetch).mock.calls[0]![1]!.body).toBe('{"answers":{"one":"true"},"revision":4}');
});

describe("deleting an attempt", () => {
  it.each([
    [200, { deleted: true }],
    [404, { error: "not_found" }],
  ])("is done when the server says it is gone: %i", async (status, body) => {
    answer(status, body);
    expect(await deleteAttempt(ID)).toEqual({ ok: true });
    expect(vi.mocked(fetch).mock.calls[0]![1]!.method).toBe("DELETE");
  });

  it.each([
    [200, {}, "Couldn’t delete"],
    [404, {}, "Couldn’t delete"],
    [401, {}, "Your session ended"],
    [429, {}, "a little fast"],
    [503, {}, "Couldn’t delete"],
  ])("says what went wrong otherwise: %i %j", async (status, body, words) => {
    answer(status, body);
    expect(await deleteAttempt(ID)).toMatchObject({
      ok: false,
      error: expect.stringContaining(words),
    });
  });
});
