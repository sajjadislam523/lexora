import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveStatus } from "@/writing/autosave";

/**
 * The writing timers kept in one tab: one per attempt, counted from the clock, and never touching
 * the draft. Each also keeps its attempt's writing time (P9.8b), which the draft's saves carry
 * (P9.8c). A tab is a fresh copy of the modules with its own `window`. Fake timers fake the clock too.
 */
const A = "0f8fad5b-d9cb-469f-a165-70867728950e";
const B = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const MINUTE = 60_000;

let timers: typeof import("@/features/writing/timer-keeper");
let drafts: typeof import("@/features/writing/draft-keeper");
let page: EventTarget & { visibilityState: string };
let saves: { draft: string; revision: number; elapsedSeconds?: number }[];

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
      const save = JSON.parse(init!.body as string) as (typeof saves)[number];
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
    const timer = timers.openAttemptTimer(A, 40, 0);
    expect(timer.read()).toEqual({ phase: "ready", remainingMs: 40 * MINUTE, minutes: 40 });
    timer.setMinutes(25);
    expect(timers.openAttemptTimer(A, 40, 0)).toBe(timer);
    expect(timers.openAttemptTimer(A, 40, 0).read().minutes).toBe(25);
    expect(timers.openAttemptTimer(B, 20, 0)).not.toBe(timer);
    expect(timers.openAttemptTimer(B, 20, 0).read().minutes).toBe(20);
  });

  it("is never kept on the server, which learners share", () => {
    vi.stubGlobal("window", undefined);
    const timer = timers.openAttemptTimer(A, 20, 0);
    timer.start();
    expect(timers.openAttemptTimer(A, 20, 0)).not.toBe(timer);
  });

  it("goes on counting while nobody watches, and shows the right time on coming back", async () => {
    timers.openAttemptTimer(A, 20, 0).start();
    await wait(7 * MINUTE + 500);
    expect(vi.getTimerCount()).toBe(0);
    expect(show(timers.openAttemptTimer(A, 20, 0))).toBe("running 780");
  });

  it("tells its listeners each second and when time runs out, and nothing in between", async () => {
    const timer = timers.openAttemptTimer(A, 5, 0);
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
    const timer = timers.openAttemptTimer(A, 20, 0);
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
    const timer = timers.openAttemptTimer(A, 20, 0);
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

  it("never gains time when the computer's clock is set back, nor adds it to the writing time", async () => {
    const timer = timers.openAttemptTimer(A, 20, 0);
    const stop = timer.subscribe(() => {});
    timer.start();
    await wait(2 * MINUTE);
    expect(timer.elapsedSeconds()).toBe(120);
    vi.setSystemTime(Date.now() - 30 * MINUTE);
    expect(timer.elapsedSeconds()).toBe(120);
    await wait(1_000);
    expect(show(timer)).toBe("running 1079");
    expect(timer.elapsedSeconds()).toBe(121);
    vi.setSystemTime(Date.now() + 30 * MINUTE + 5_000);
    await wait(1_000);
    // Put right again, with 5 seconds to spare: only those count.
    expect(show(timer)).toBe("running 1073");
    expect(timer.elapsedSeconds()).toBe(127);
    vi.setSystemTime(Date.now() + 3 * MINUTE);
    await wait(1_000);
    // Put forward with nothing owed, it counts: a timer may end sooner, never later.
    expect(show(timer)).toBe("running 892");
    expect(timer.elapsedSeconds()).toBe(308);
    stop();
  });
});

describe("the writing time", () => {
  it("adds up every run, and a reset never lowers it", async () => {
    const timer = timers.openAttemptTimer(A, 20, 0);
    expect(timer.elapsedSeconds()).toBe(0);
    timer.start();
    await wait(2 * MINUTE);
    expect(timer.elapsedSeconds()).toBe(120);
    timer.pause();
    await wait(10 * MINUTE);
    expect(timer.elapsedSeconds()).toBe(120);
    timer.resume();
    await wait(30_000);
    expect(timer.elapsedSeconds()).toBe(150);
    timer.reset();
    expect(timer.elapsedSeconds()).toBe(150);
    await wait(MINUTE);
    expect(timer.elapsedSeconds()).toBe(150);
    timer.start();
    await wait(1_999);
    // Rounded down: a part of a second is never claimed.
    expect(timer.elapsedSeconds()).toBe(151);
  });

  it("counts a run that ran out as its length, not the time since", async () => {
    const timer = timers.openAttemptTimer(A, 5, 0);
    timer.start();
    await wait(7 * MINUTE);
    // Opened again, as the page does, it catches up.
    expect(timers.openAttemptTimer(A, 5, 0).read().phase).toBe("expired");
    expect(timer.elapsedSeconds()).toBe(300);
    // "Start again"
    timer.reset();
    timer.start();
    await wait(MINUTE);
    expect(timer.elapsedSeconds()).toBe(360);
  });

  it("starts at the larger of the page's time and the tab's, and never counts a run twice", async () => {
    const timer = timers.openAttemptTimer(A, 20, 100);
    expect(timer.elapsedSeconds()).toBe(100);
    timer.start();
    await wait(MINUTE);
    expect(timer.elapsedSeconds()).toBe(160);
    // Back: the page as it was first read, with the older time.
    expect(timers.openAttemptTimer(A, 20, 100).elapsedSeconds()).toBe(160);
    // A fresh read after a save, which already holds this tab's minute.
    expect(timers.openAttemptTimer(A, 20, 160).elapsedSeconds()).toBe(160);
    // Another device saved more.
    expect(timers.openAttemptTimer(A, 20, 500).elapsedSeconds()).toBe(500);
    await wait(30_000);
    expect(timer.elapsedSeconds()).toBe(530);
    expect(timers.openAttemptTimer(A, 20, 0).elapsedSeconds()).toBe(530);
  });

  it("is the stored time while the timer is never used: writing untimed adds nothing", async () => {
    const timed = timers.openAttemptTimer(B, 20, 300);
    await wait(10 * MINUTE);
    expect(timed.elapsedSeconds()).toBe(300);
    const untimed = timers.openAttemptTimer(A, 20, 0);
    await wait(10 * MINUTE);
    expect(untimed.elapsedSeconds()).toBe(0);
  });

  it("is the stored time on the server, where nothing is kept", async () => {
    vi.stubGlobal("window", undefined);
    const timer = timers.openAttemptTimer(A, 20, 754);
    expect(timer.elapsedSeconds()).toBe(754);
    timer.start();
    await wait(MINUTE);
    expect(timer.elapsedSeconds()).toBe(814);
    expect(timers.openAttemptTimer(A, 20, 754).elapsedSeconds()).toBe(754);
  });

  it("changes nothing shown when it is read, and tells no listener", () => {
    const timer = timers.openAttemptTimer(A, 20, 0);
    let told = 0;
    const stop = timer.subscribe(() => told++);
    timer.start();
    const shownNow = timer.read();
    const toldNow = told;
    // The clock moves on with no wait run, so only a read of the clock would see it.
    vi.setSystemTime(Date.now() + 5_000);
    expect(timer.elapsedSeconds()).toBe(5);
    expect(timer.elapsedSeconds()).toBe(5);
    expect(timer.read()).toBe(shownNow);
    expect(told).toBe(toldNow);
    stop();
  });
});

describe("running out of time", () => {
  it("neither sends, submits nor clears the draft, and saving goes on with the time run", async () => {
    // Opened as the editor opens them: the timer first, and the draft reads the time from it.
    const timer = timers.openAttemptTimer(A, 5, 0);
    const draft = drafts.openDraft(A, { draft: "Stored", revision: 1 }, timer.elapsedSeconds);
    const stopDraft = draft.subscribe(() => {});
    const leave = draft.visit(() => {});
    draft.type("Stored. More");
    await wait(2_000);
    expect(saves).toEqual([{ draft: "Stored. More", revision: 1, elapsedSeconds: 0 }]);
    expect(saveStatus(draft.read())).toBe("saved");

    const stopTimer = timer.subscribe(() => {});
    timer.start();
    await wait(5 * MINUTE + 1_000);
    expect(timer.read().phase).toBe("expired");
    // The time has moved on, but no text has: leaving the tab sends nothing.
    window.dispatchEvent(new Event("pagehide"));
    for (const visibility of ["hidden", "visible"]) {
      page.visibilityState = visibility;
      page.dispatchEvent(new Event("visibilitychange"));
    }
    expect(saves).toHaveLength(1);
    expect(draft.read().text).toBe("Stored. More");
    expect(saveStatus(draft.read())).toBe("saved");
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(false);

    // The time run since the last save goes with the next one.
    draft.type("Stored. More, after the time.");
    await wait(2_000);
    expect(saves.at(-1)).toEqual({
      draft: "Stored. More, after the time.",
      revision: 2,
      elapsedSeconds: 300,
    });
    leave();
    stopTimer();
    stopDraft();
  });
});

describe("forgetting a deleted attempt (P9.9b)", () => {
  it("leaves no wait, tells nobody, and opens again from the page's time", async () => {
    const timer = timers.openAttemptTimer(A, 20, 0);
    const listener = vi.fn();
    timer.subscribe(listener);
    timer.start();
    const other = timers.openAttemptTimer(B, 20, 0);
    other.start();
    await wait(65_000);
    expect(vi.getTimerCount()).toBe(1);
    timers.forgetAttemptTimer(A);
    expect(vi.getTimerCount()).toBe(0);
    const told = listener.mock.calls.length;
    const last = timer.read();
    await wait(5 * MINUTE);
    // Coming back to the tab reads nothing for it, and the old object tells nobody.
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(timer.read()).toBe(last);
    timer.pause();
    expect(listener).toHaveBeenCalledTimes(told);
    expect(vi.getTimerCount()).toBe(0);

    // A new timer, with the stored time: a kept one would say 65 seconds.
    const reopened = timers.openAttemptTimer(A, 20, 30);
    expect(reopened).not.toBe(timer);
    expect(reopened.read()).toEqual({ phase: "ready", remainingMs: 20 * MINUTE, minutes: 20 });
    expect(reopened.elapsedSeconds()).toBe(30);
    expect(timers.openAttemptTimer(B, 20, 0)).toBe(other);
    expect(other.read().phase).toBe("running");
  });

  it("does nothing for an attempt this tab doesn't keep", () => {
    const timer = timers.openAttemptTimer(A, 20, 0);
    timers.forgetAttemptTimer(B);
    expect(timers.openAttemptTimer(A, 20, 0)).toBe(timer);
  });
});
