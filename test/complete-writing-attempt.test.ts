import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SettledDraft } from "@/features/writing/draft-keeper";

/**
 * Finishing an attempt from its page (P10.9b): the save comes first, nothing unsaved is ever
 * completed, and only the server's 200 forgets the draft and the timer.
 */
const forgetDraft = vi.hoisted(() => vi.fn());
const forgetAttemptTimer = vi.hoisted(() => vi.fn());
vi.mock("@/features/writing/draft-keeper", () => ({ forgetDraft }));
vi.mock("@/features/writing/timer-keeper", () => ({ forgetAttemptTimer }));

const { completeAttempt } = await import("@/features/writing/complete-attempt");

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
let respond: () => Response | Promise<Response>;
const completed = () => Response.json({ id: ID, status: "completed" });
const draftThatIs = (result: SettledDraft) => ({ whenSaved: vi.fn(async () => result) });

beforeEach(() => {
  respond = completed;
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => respond()),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function expectNothingForgotten() {
  expect(forgetDraft).not.toHaveBeenCalled();
  expect(forgetAttemptTimer).not.toHaveBeenCalled();
}

describe("finishing an attempt", () => {
  it("waits for the save, then sends the timer's time as it is by then", async () => {
    let seconds = 100;
    let release = (_: SettledDraft) => {};
    const draft = {
      whenSaved: vi.fn(() => new Promise<SettledDraft>((resolve) => (release = resolve))),
    };
    const result = completeAttempt(ID, draft, () => seconds);
    await Promise.resolve();
    expect(draft.whenSaved).toHaveBeenCalledWith(15_000);
    expect(fetch).not.toHaveBeenCalled();
    seconds = 104;
    release("saved");
    expect(await result).toEqual({ ok: true });
    const [url, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(url).toBe(`/api/writing/attempts/${ID}/complete`);
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(init?.body as string)).toEqual({ elapsedSeconds: 104 });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("forgets the draft and the timer after the server's 200", async () => {
    await completeAttempt(ID, draftThatIs("saved"), () => 60);
    expect(forgetDraft).toHaveBeenCalledExactlyOnceWith(ID);
    expect(forgetAttemptTimer).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it("never sends a time the server would refuse", async () => {
    await completeAttempt(ID, draftThatIs("saved"), () => 3_000_000_000);
    const body = vi.mocked(fetch).mock.calls[0]![1]?.body as string;
    expect(JSON.parse(body)).toEqual({ elapsedSeconds: 2_147_483_646 });
  });

  it.each<[Exclude<SettledDraft, "saved">, RegExp]>([
    ["timeout", /aren’t saved/],
    ["unavailable", /aren’t saved/],
    ["offline", /offline/],
    ["rate_limited", /a little fast/],
    ["signed_out", /session ended/],
    ["not_found", /deleted/],
    ["refused", /can’t be saved/],
    ["conflict", /another tab/],
    ["finished", /already finished/],
  ])("sends nothing when the save ends as %s", async (problem, message) => {
    const result = await completeAttempt(ID, draftThatIs(problem), () => 60);
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(message) });
    expect(fetch).not.toHaveBeenCalled();
    expectNothingForgotten();
  });

  it.each<[string, () => Response | Promise<Response>, RegExp]>([
    ["a server error", () => Response.json({ error: "unavailable" }, { status: 503 }), /Couldn’t/],
    ["no answer", () => Promise.reject(new TypeError("Failed to fetch")), /Couldn’t/],
    ["another page's 200", () => new Response("<html>Wi-Fi</html>"), /Couldn’t/],
    ["a 404 that isn't ours", () => new Response("", { status: 404 }), /Couldn’t/],
    ["a missing attempt", () => Response.json({ error: "not_found" }, { status: 404 }), /deleted/],
    [
      "an archived attempt",
      () => Response.json({ error: "attempt_finished" }, { status: 409 }),
      /archived/,
    ],
    ["too many requests", () => Response.json({}, { status: 429 }), /a little fast/],
  ])("keeps the draft and the timer after %s", async (_, answer, message) => {
    respond = answer;
    const result = await completeAttempt(ID, draftThatIs("saved"), () => 60);
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(message) });
    expectNothingForgotten();
  });

  it("offers signing in when the session has ended", async () => {
    respond = () => Response.json({ error: "unauthenticated" }, { status: 401 });
    expect(await completeAttempt(ID, draftThatIs("saved"), () => 60)).toMatchObject({
      ok: false,
      signedOut: true,
    });
    expectNothingForgotten();
  });
});
