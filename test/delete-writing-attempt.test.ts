import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Deleting an attempt from the browser (P9.9b): one request, and the tab forgets the attempt's
 * draft and timer only when the server says it is gone. A tab is a fresh copy of the modules with
 * its own `window`.
 */
const A = "0f8fad5b-d9cb-469f-a165-70867728950e";
const B = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

let drafts: typeof import("@/features/writing/draft-keeper");
let timers: typeof import("@/features/writing/timer-keeper");
let helper: typeof import("@/features/writing/delete-attempt");
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
/** What the server answers the DELETE. Saves fail, so a typed draft stays unsaved. */
let deleteAnswer: () => Promise<Response>;

const html = (code: number) =>
  new Response("<html>Sign in to the Wi-Fi</html>", {
    status: code,
    headers: { "content-type": "text/html" },
  });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const patches = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH").length;
const deletes = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE");

function asksBeforeClosing() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

beforeEach(async () => {
  vi.useFakeTimers();
  deleteAnswer = async () => Response.json({ deleted: true });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("navigator", { onLine: true });
  fetchMock = vi.fn<typeof fetch>(async (_, init) =>
    init?.method === "DELETE" ? deleteAnswer() : Response.json({}, { status: 503 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.resetModules();
  drafts = await import("@/features/writing/draft-keeper");
  timers = await import("@/features/writing/timer-keeper");
  helper = await import("@/features/writing/delete-attempt");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A's text is unsaved after a failed save, and its timer and B's are running. */
async function arrange() {
  const timer = timers.openAttemptTimer(A, 40, 0);
  timer.start();
  const other = timers.openAttemptTimer(B, 40, 0);
  other.start();
  drafts.openDraft(A, { draft: "", revision: 0 }, timer.elapsedSeconds).type("Unsaved text");
  await wait(2_000);
  expect(patches()).toBe(1);
  expect(asksBeforeClosing()).toBe(true);
  return { timer, other };
}

describe("the request", () => {
  it("is one DELETE of the attempt, with no body, given up after 15 seconds", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    await helper.deleteAttempt(A);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`/api/writing/attempts/${A}`);
    expect(init).toEqual({ method: "DELETE", signal: expect.any(AbortSignal) });
    expect(init?.body).toBeUndefined();
    expect(timeout).toHaveBeenCalledExactlyOnceWith(15_000);
  });
});

describe("when the server says the attempt is gone", () => {
  it.each([
    ["deleted it", () => Response.json({ deleted: true })],
    ["had no such attempt", () => Response.json({ error: "not_found" }, { status: 404 })],
  ])("forgets its draft and timer: the server %s", async (_, answer) => {
    const { timer, other } = await arrange();
    deleteAnswer = async () => answer();
    expect(await helper.deleteAttempt(A)).toEqual({ ok: true });
    expect(deletes()).toHaveLength(1);
    expect(asksBeforeClosing()).toBe(false);
    const sent = patches();
    await wait(60_000);
    expect(patches()).toBe(sent);
    expect(drafts.openDraft(A, { draft: "From the page", revision: 2 }, () => 0).read().text).toBe(
      "From the page",
    );
    expect(timers.openAttemptTimer(A, 40, 0)).not.toBe(timer);
    expect(timers.openAttemptTimer(B, 40, 0)).toBe(other);
    expect(other.read().phase).toBe("running");
  });
});

describe("when it isn't known to be gone", () => {
  const FAILED = { ok: false, error: "Couldn’t delete this attempt. Try again." };

  it.each([
    [
      "the session ended",
      async () => Response.json({ error: "unauthenticated" }, { status: 401 }),
      { ok: false, signedOut: true, error: "Your session ended. Sign in to continue." },
    ],
    [
      "too many requests",
      async () => Response.json({ error: "rate_limited" }, { status: 429 }),
      { ok: false, error: "You’re going a little fast. Try again in a moment." },
    ],
    ["another site", async () => Response.json({ error: "forbidden" }, { status: 403 }), FAILED],
    ["a bad request", async () => Response.json({}, { status: 400 }), FAILED],
    ["a server error", async () => Response.json({}, { status: 500 }), FAILED],
    ["an outage", async () => Response.json({ error: "unavailable" }, { status: 503 }), FAILED],
    ["a page that isn't ours", async () => html(200), FAILED],
    ["a 200 without our field", async () => Response.json({}), FAILED],
    ["a 404 that isn't ours", async () => html(404), FAILED],
    [
      "no answer",
      async () => {
        throw new TypeError("Failed to fetch");
      },
      FAILED,
    ],
    [
      "no answer in time",
      async () => {
        throw new DOMException("The operation timed out.", "TimeoutError");
      },
      FAILED,
    ],
  ])("forgets nothing: %s", async (_, answer, result) => {
    const { timer } = await arrange();
    deleteAnswer = answer;
    expect(await helper.deleteAttempt(A)).toEqual(result);
    expect(asksBeforeClosing()).toBe(true);
    expect(timers.openAttemptTimer(A, 40, 0)).toBe(timer);
    // Its text is still being saved.
    const sent = patches();
    await wait(60_000);
    expect(patches()).toBeGreaterThan(sent);
  });

  it("forgets nothing before the answer comes", async () => {
    const { timer } = await arrange();
    let answer = () => {};
    deleteAnswer = () =>
      new Promise((resolve) => (answer = () => resolve(Response.json({ deleted: true }))));
    const deleting = helper.deleteAttempt(A);
    await wait(0);
    expect(asksBeforeClosing()).toBe(true);
    expect(timers.openAttemptTimer(A, 40, 0)).toBe(timer);
    answer();
    expect(await deleting).toEqual({ ok: true });
    expect(asksBeforeClosing()).toBe(false);
  });
});
