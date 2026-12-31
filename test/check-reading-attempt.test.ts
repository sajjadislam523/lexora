import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkAttempt, deleteAttempt, saveAnswers } from "@/features/reading/attempt-requests";
import type { SettledDraft } from "@/lib/draft-keeper";

/** What the learner is told when checking the answers works, or doesn't (P31.4). */
const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const keeper = (settled: SettledDraft = "saved") => ({
  whenSaved: vi.fn().mockResolvedValue(settled),
  read: () => ({ revision: 4 }) as never,
});
const untimed = () => 0;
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
    expect(await checkAttempt(ID, draft, untimed)).toEqual({ ok: true });
    expect(draft.whenSaved).toHaveBeenCalledOnce();
    const [url, init] = vi.mocked(fetch).mock.calls[0]!;
    expect([url, init!.method, init!.body]).toEqual([
      `/api/reading/attempts/${ID}/check`,
      "POST",
      '{"revision":4}',
    ]);
  });

  it("carries the timer's final time, once it ran", async () => {
    answer(200, { correctCount: 9, questionCount: 13 });
    await checkAttempt(ID, keeper(), () => 1234);
    expect(vi.mocked(fetch).mock.calls[0]![1]!.body).toBe('{"revision":4,"elapsedSeconds":1234}');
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
    const result = await checkAttempt(ID, keeper(settled), untimed);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining(words) });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("goes to the result when another tab checked it already", async () => {
    expect(await checkAttempt(ID, keeper("finished"), untimed)).toEqual({ ok: true });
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
    expect(await checkAttempt(ID, keeper(), untimed)).toMatchObject({
      ok: false,
      error: expect.stringContaining(words),
    });
  });

  it("says so when no answer comes", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("offline"));
    expect(await checkAttempt(ID, keeper(), untimed)).toMatchObject({ ok: false });
  });
});

describe("saving the answers", () => {
  const saved = async (elapsedSeconds: number) => {
    answer(200, { revision: 5 });
    expect(await saveAnswers(ID, { draft: '{"one":"true"}', revision: 4, elapsedSeconds })).toEqual(
      { kind: "saved", revision: 5 },
    );
    return vi.mocked(fetch).mock.calls[0]![1]!.body;
  };

  it("sends every answer, not the packed text, and the timer's time", async () => {
    expect(await saved(90)).toBe('{"answers":{"one":"true"},"revision":4,"elapsedSeconds":90}');
  });

  // The server would refuse some of these, and a refusal stops all saving.
  it.each([0, -1, 1.5, Number.NaN, 2_147_483_647])("leaves out a time of %d", async (seconds) => {
    expect(await saved(seconds)).toBe('{"answers":{"one":"true"},"revision":4}');
  });
});

describe("deleting an attempt", () => {
  it.each([
    [200, { deleted: true }],
    [404, { error: "not_found" }],
  ])("is done when the server says it is gone: %i", async (status, body) => {
    answer(status, body);
    expect(await deleteAttempt({ id: ID, sitting: false, attemptIds: [ID] })).toEqual({ ok: true });
    expect(vi.mocked(fetch).mock.calls[0]![1]!.method).toBe("DELETE");
  });

  it("deletes a full practice as a whole", async () => {
    answer(200, { deleted: true });
    expect(await deleteAttempt({ id: "s", sitting: true, attemptIds: [ID] })).toEqual({ ok: true });
    expect(vi.mocked(fetch).mock.calls[0]![0]).toBe("/api/reading/sittings/s");
  });

  it.each([
    [200, {}, "Couldn’t delete"],
    [404, {}, "Couldn’t delete"],
    [401, {}, "Your session ended"],
    [429, {}, "a little fast"],
    [503, {}, "Couldn’t delete"],
  ])("says what went wrong otherwise: %i %j", async (status, body, words) => {
    answer(status, body);
    expect(await deleteAttempt({ id: ID, sitting: false, attemptIds: [ID] })).toMatchObject({
      ok: false,
      error: expect.stringContaining(words),
    });
  });
});
