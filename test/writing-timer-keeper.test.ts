import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveStatus } from "@/writing/autosave";

/**
 * The writing timers kept in one tab: one per attempt, counted from the clock, and never touching
 * the draft. A tab is a fresh copy of the modules with its own `window`. Fake timers fake the clock
 * too.
 */
const A = "0f8fad5b-d9cb-469f-a165-70867728950e";
const B = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const MINUTE = 60_000;

let timers: typeof import("@/features/writing/timer-keeper");
let drafts: typeof import("@/features/writing/draft-keeper");
let page: EventTarget & { visibilityState: string };
let saves: { draft: string; revision: number }[];

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const shown = () => (timer: { read(): { phase: string; remainingMs: number } }) =>
  `${timer.read().phase} ${timer.read().remainingMs / 1000}`;
const show = shown();

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
  saves = [];
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", page);
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (_, init) => {
      const save = JSON.parse(init!.body as string) as { draft: string; revision: number };
      saves.push(save);
      return Response.json({ revision: save.revision + 1 });
    }),
  );
  vi.resetModules();
  timers = await import("@/features/writing/timer-keeper");
  drafts = await import("@/features/writing/draft-keeper");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a writing timer in this tab", () => {
  it("opens at the prompt's suggested time, one per attempt, the same one each time", () => {
    const timer = timers.openAttemptTimer(A, 40);
    expect(timer.read()).toEqual({ phase: "ready", remainingMs: 40 * MINUTE, minutes: 40 });
    timer.setMinutes(25);
    expect(timers.openAttemptTimer(A, 40)).toBe(timer);
    expect(timers.openAttemptTimer(A, 40).read().minutes).toBe(25);
    expect(timers.openAttemptTimer(B, 20)).not.toBe(timer);
    expect(timers.openAttemptTimer(B, 20).read().minutes).toBe(20);
  });

  it("is never kept on the server, which learners share", () => {
    vi.stubGlobal("window", undefined);
    const timer = timers.openAttemptTimer(A, 20);
    timer.start();
    expect(timers.openAttemptTimer(A, 20)).not.toBe(timer);
  });

  it("goes on counting while nobody watches, and shows the right time on coming back", async () => {
    timers.openAttemptTimer(A, 20).start();
    await wait(7 * MINUTE + 500);
    expect(vi.getTimerCount()).toBe(0);
    expect(show(timers.openAttemptTimer(A, 20))).toBe("running 780");
  });

  it("tells its listeners each second and when time runs out, and nothing in between", async () => {
    const timer = timers.openAttemptTimer(A, 5);
    const seen: string[] = [];
    const stop = timer.subscribe(() => seen.push(show(timer)));
    timer.start();
    const first = timer.read();
    await wait(999);
    expect(timer.read()).toBe(first);
    await wait(1);
    expect(seen).toEqual(["running 300", "running 299"]);
    await wait(2_500);
    expect(seen.slice(2)).toEqual(["running 298", "running 297"]);
    await wait(5 * MINUTE);
    expect(seen.at(-2)).toBe("running 1");
    expect(seen.at(-1)).toBe("expired 0");
    expect(seen).toHaveLength(301);
    expect(vi.getTimerCount()).toBe(0);
    stop();
  });

  it("waits for nothing while paused, ready or unwatched", async () => {
    const timer = timers.openAttemptTimer(A, 20);
    const stop = timer.subscribe(() => {});
    expect(vi.getTimerCount()).toBe(0);
    timer.start();
    expect(vi.getTimerCount()).toBe(1);
    await wait(90_000);
    timer.pause();
    expect(vi.getTimerCount()).toBe(0);
    await wait(10 * MINUTE);
    expect(show(timer)).toBe("paused 1110");
    timer.resume();
    expect(vi.getTimerCount()).toBe(1);
    stop();
    expect(vi.getTimerCount()).toBe(0);
    timer.reset();
    expect(show(timer)).toBe("ready 1200");
  });

  it("shows the right time at once when a hidden tab is shown again", async () => {
    const timer = timers.openAttemptTimer(A, 20);
    const stop = timer.subscribe(() => {});
    timer.start();
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    // A hidden tab's waits may not run at all; the clock goes on.
    vi.setSystemTime(Date.now() + 12 * MINUTE);
    expect(show(timer)).toBe("running 1200");
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(show(timer)).toBe("running 480");
    stop();
  });

  it("never gains time when the computer's clock is set back", async () => {
    const timer = timers.openAttemptTimer(A, 20);
    const stop = timer.subscribe(() => {});
    timer.start();
    await wait(2 * MINUTE);
    vi.setSystemTime(Date.now() - 30 * MINUTE);
    await wait(1_000);
    expect(show(timer)).toBe("running 1079");
    vi.setSystemTime(Date.now() + 30 * MINUTE + 5_000);
    await wait(1_000);
    // Put right again, with 5 seconds to spare: only those count.
    expect(show(timer)).toBe("running 1073");
    vi.setSystemTime(Date.now() + 3 * MINUTE);
    await wait(1_000);
    // Put forward with nothing owed, it counts: a timer may end sooner, never later.
    expect(show(timer)).toBe("running 892");
    stop();
  });
});

describe("running out of time", () => {
  it("neither sends, submits nor clears the draft, and saving goes on", async () => {
    const draft = drafts.openDraft(A, { draft: "Stored", revision: 1 });
    const stopDraft = draft.subscribe(() => {});
    draft.type("Stored. More");
    await wait(2_000);
    expect(saves).toEqual([{ draft: "Stored. More", revision: 1 }]);
    expect(saveStatus(draft.read())).toBe("saved");

    const timer = timers.openAttemptTimer(A, 5);
    const stopTimer = timer.subscribe(() => {});
    timer.start();
    await wait(5 * MINUTE + 1_000);
    expect(timer.read().phase).toBe("expired");
    expect(saves).toHaveLength(1);
    expect(draft.read().text).toBe("Stored. More");
    expect(saveStatus(draft.read())).toBe("saved");
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(false);

    draft.type("Stored. More, after the time.");
    await wait(2_000);
    expect(saves.at(-1)).toEqual({ draft: "Stored. More, after the time.", revision: 2 });
    stopTimer();
    stopDraft();
  });
});
