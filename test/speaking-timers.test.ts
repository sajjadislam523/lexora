import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pausing, SpeakingTimers } from "@/features/speaking/speaking-timers";
import { openSecondsTimer } from "@/writing/timer";
import { createTimerStore, type TimerControls } from "@/writing/timer-store";

/**
 * The Speaking timers (P11.4): the Writing timer's clock at lengths in seconds. Fake timers fake the
 * clock too, so a hidden tab is a jump of the clock with no waits run.
 */
let page: EventTarget & { visibilityState: string };
const show = (timer: TimerControls) => `${timer.read().phase} ${timer.read().remainingMs / 1000}`;
const open = (seconds: number) => {
  const timer = createTimerStore(openSecondsTimer(seconds));
  timer.subscribe(() => {});
  return timer;
};

// Each test starts a day later: the store's clock is shared, and never goes back.
let today = Date.parse("2030-01-01T10:00:00Z");
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime((today += 24 * 60 * 60 * 1000));
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("document", page);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a Speaking timer", () => {
  it("counts down from its own length, and says when it runs out", () => {
    const timer = open(30);
    expect(show(timer)).toBe("ready 30");
    timer.start();
    vi.advanceTimersByTime(12_000);
    expect(show(timer)).toBe("running 18");
    vi.advanceTimersByTime(18_000);
    expect(show(timer)).toBe("expired 0");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("never says a second too many, at any length", () => {
    for (let seconds = 10; seconds <= 180; seconds++) {
      const timer = open(seconds);
      timer.start();
      expect(show(timer)).toBe(`running ${seconds}`);
      timer.pause();
    }
  });

  it("counts nothing while paused, and goes back to its own length on a reset", () => {
    const timer = open(60);
    timer.start();
    vi.advanceTimersByTime(20_000);
    timer.pause();
    vi.advanceTimersByTime(40_000);
    expect(show(timer)).toBe("paused 40");
    timer.resume();
    vi.advanceTimersByTime(10_000);
    expect(show(timer)).toBe("running 30");
    timer.reset();
    expect(show(timer)).toBe("ready 60");
  });

  it("is right after a hidden tab whose waits didn't run", () => {
    const timer = open(120);
    timer.start();
    page.visibilityState = "hidden";
    // The clocks move on; no wait has run.
    vi.setSystemTime(Date.now() + 75_000);
    expect(show(timer)).toBe("running 120");
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(show(timer)).toBe("running 45");
  });

  it("pauses the other timer when it starts or goes on", () => {
    const first = open(60);
    const second = open(120);
    const preparation = pausing(first, second);
    const speaking = pausing(second, first);
    preparation.start();
    vi.advanceTimersByTime(20_000);
    speaking.start();
    expect([show(first), show(second)]).toEqual(["paused 40", "running 120"]);
    vi.advanceTimersByTime(5_000);
    preparation.resume();
    expect([show(first), show(second)]).toEqual(["running 40", "paused 115"]);
  });
});

describe("the timers on a question's page", () => {
  const render = (preparationSeconds: number, speakingSeconds: number) =>
    renderToStaticMarkup(createElement(SpeakingTimers, { preparationSeconds, speakingSeconds }));

  it("are preparing and speaking for a cue card, both optional", () => {
    const html = render(60, 120);
    expect(html).toContain("Optional: you can practise without them.");
    expect(html).toMatch(/aria-label="Preparation timer"[\s\S]*1 minute</);
    expect(html).toMatch(/aria-label="Speaking timer"[\s\S]*2 minutes</);
    expect(html).toContain('Start<span class="sr-only"> preparation timer</span>');
  });

  it("are speaking alone without preparation", () => {
    const html = render(0, 30);
    expect(html).not.toContain("Preparation timer");
    expect(html).toContain("30 seconds");
  });
});
