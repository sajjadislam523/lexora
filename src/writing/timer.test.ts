import { describe, expect, it } from "vitest";

import {
  formatRemaining,
  openTimer,
  spokenRemaining,
  stepTimer,
  timeRunMs,
  timerView,
  type Timer,
  type TimerEvent,
} from "./timer";

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

/** Runs events through the timer. The caller sets the time. */
function open(minutes = 20) {
  let timer = openTimer(minutes);
  const feed = (event: TimerEvent) => (timer = stepTimer(timer, event));
  return {
    read: () => timer,
    view: (at: number) => timerView(timer, at),
    shows: (at: number) => formatRemaining(timerView(timer, at).remainingMs),
    ran: (at: number) => timeRunMs(timer, at),
    start: (at: number) => feed({ type: "start", at }),
    pause: (at: number) => feed({ type: "pause", at }),
    resume: (at: number) => feed({ type: "resume", at }),
    reset: (at: number) => feed({ type: "reset", at }),
    setMinutes: (minutes: number) => feed({ type: "set_minutes", minutes }),
  };
}

describe("a timer", () => {
  it("opens ready, at the length it was given", () => {
    const timer = open(40);
    expect(timer.view(0)).toEqual({ phase: "ready", remainingMs: 40 * MINUTE });
    expect(timer.shows(5 * MINUTE)).toBe("40:00");
  });

  it("brings a length outside 5 to 90 minutes into range", () => {
    expect(openTimer(2).minutes).toBe(5);
    expect(openTimer(120).minutes).toBe(90);
    expect(openTimer(20.4).minutes).toBe(20);
    expect(openTimer(Number.NaN).minutes).toBe(5);
  });

  it("counts down from the moment it starts", () => {
    const timer = open(20);
    timer.start(1_000);
    expect(timer.view(1_000)).toEqual({ phase: "running", remainingMs: 20 * MINUTE });
    expect(timer.shows(1_000 + 61 * SECOND)).toBe("18:59");
    expect(timer.view(1_000 + 61 * SECOND).remainingMs).toBe(20 * MINUTE - 61 * SECOND);
  });

  it("shows the right time after a long gap with no ticks, as in a hidden tab", () => {
    const timer = open(20);
    timer.start(0);
    expect(timer.shows(15 * MINUTE)).toBe("5:00");
  });

  it("counts nothing while paused", () => {
    const timer = open(20);
    timer.start(0);
    timer.pause(2 * MINUTE);
    expect(timer.view(2 * MINUTE)).toEqual({ phase: "paused", remainingMs: 18 * MINUTE });
    expect(timer.view(50 * MINUTE)).toEqual({ phase: "paused", remainingMs: 18 * MINUTE });
  });

  it("adds up every run exactly, however often it is paused", () => {
    const timer = open(20);
    timer.start(0);
    let at = 0;
    for (let run = 0; run < 7; run++) {
      timer.pause((at += 1_234));
      timer.resume((at += 5 * MINUTE));
    }
    expect(timer.view(at).remainingMs).toBe(20 * MINUTE - 7 * 1_234);
    expect(timer.view(at + 766).remainingMs).toBe(20 * MINUTE - 7 * 1_234 - 766);
  });

  it("runs out at zero, never below, and pausing or resuming then does nothing", () => {
    const timer = open(5);
    timer.start(0);
    expect(timer.shows(5 * MINUTE - 1)).toBe("0:01");
    expect(timer.view(5 * MINUTE)).toEqual({ phase: "expired", remainingMs: 0 });
    expect(timer.view(70 * MINUTE)).toEqual({ phase: "expired", remainingMs: 0 });
    expect(timer.shows(70 * MINUTE)).toBe("0:00");
    const expired = timer.read();
    timer.pause(6 * MINUTE);
    timer.resume(7 * MINUTE);
    expect(timer.read()).toBe(expired);
  });

  it("runs out after paused runs that add up to the length", () => {
    const timer = open(5);
    timer.start(0);
    timer.pause(3 * MINUTE);
    timer.resume(10 * MINUTE);
    expect(timer.view(12 * MINUTE - 1).phase).toBe("running");
    expect(timer.view(12 * MINUTE)).toEqual({ phase: "expired", remainingMs: 0 });
  });

  it("goes back to ready at its length from every phase, keeping the time it ran", () => {
    for (const [reach, ranMs] of [
      [(t: ReturnType<typeof open>) => t.start(0), 0],
      [(t: ReturnType<typeof open>) => (t.start(0), t.pause(MINUTE)), MINUTE],
      [(t: ReturnType<typeof open>) => t.start(-30 * MINUTE), 30 * MINUTE],
    ] as const) {
      const timer = open(30);
      reach(timer);
      timer.reset(0);
      expect(timer.read()).toEqual({ ...openTimer(30), ranMs });
      expect(timer.view(0)).toEqual({ phase: "ready", remainingMs: 30 * MINUTE });
    }
  });

  it("changes its length only before it starts, and only to whole minutes from 5 to 90", () => {
    const timer = open(40);
    timer.setMinutes(25);
    expect(timer.view(0).remainingMs).toBe(25 * MINUTE);
    for (const minutes of [4, 91, 12.5, Number.NaN]) {
      timer.setMinutes(minutes);
      expect(timer.read().minutes).toBe(25);
    }
    timer.start(0);
    timer.setMinutes(10);
    expect(timer.read().minutes).toBe(25);
    timer.reset(0);
    timer.setMinutes(90);
    expect(timer.shows(0)).toBe("90:00");
  });

  it("returns the same object for an event that changes nothing", () => {
    const ready = openTimer(20);
    const same: [Timer, TimerEvent][] = [
      [ready, { type: "pause", at: 1 }],
      [ready, { type: "resume", at: 1 }],
      [ready, { type: "reset", at: 1 }],
      [ready, { type: "set_minutes", minutes: 20 }],
      [ready, { type: "set_minutes", minutes: 3 }],
    ];
    const running = stepTimer(ready, { type: "start", at: 0 });
    same.push(
      [running, { type: "start", at: 5 }],
      [running, { type: "resume", at: 5 }],
      [running, { type: "set_minutes", minutes: 30 }],
      [running, { type: "pause", at: 20 * MINUTE }],
    );
    const paused = stepTimer(running, { type: "pause", at: MINUTE });
    same.push([paused, { type: "start", at: 5 }], [paused, { type: "pause", at: 5 }]);
    for (const [timer, event] of same) expect(stepTimer(timer, event), event.type).toBe(timer);
  });

  it("never gains time when the computer's clock is set back", () => {
    const timer = open(20);
    timer.start(10 * MINUTE);
    expect(timer.view(9 * MINUTE).remainingMs).toBe(20 * MINUTE);
    timer.pause(5 * MINUTE);
    expect(timer.view(5 * MINUTE)).toEqual({ phase: "paused", remainingMs: 20 * MINUTE });
    timer.resume(12 * MINUTE);
    timer.pause(11 * MINUTE);
    expect(timer.view(11 * MINUTE).remainingMs).toBe(20 * MINUTE);
  });
});

describe("the time a timer has run", () => {
  it("adds up every run through pauses, resets, a new length and starting again, never going down", () => {
    const timer = open(20);
    // [when, what happens then]: the total is read before and after each step.
    const steps: [number, () => unknown][] = [
      [0, () => timer.start(0)],
      [2 * MINUTE, () => timer.pause(2 * MINUTE)],
      [50 * MINUTE, () => timer.resume(50 * MINUTE)],
      [50 * MINUTE + 30 * SECOND, () => timer.reset(50 * MINUTE + 30 * SECOND)],
      [60 * MINUTE, () => timer.setMinutes(5)],
      [61 * MINUTE, () => timer.start(61 * MINUTE)],
      [62 * MINUTE, () => timer.pause(62 * MINUTE)],
      [63 * MINUTE, () => timer.resume(63 * MINUTE)],
      [80 * MINUTE, () => timer.reset(80 * MINUTE)],
      [81 * MINUTE, () => timer.start(81 * MINUTE)],
    ];
    let last = 0;
    for (const [at, step] of steps) {
      for (const read of [timer.ran(at), (step(), timer.ran(at))]) {
        expect(read, `at ${at}`).toBeGreaterThanOrEqual(last);
        last = read;
      }
    }
    // 2 min, then 30 s, then a 5-minute timer that ran out (1 min, then 4 more), then 1 min 15 s.
    const total = 2 * MINUTE + 30 * SECOND + 5 * MINUTE + MINUTE + 15 * SECOND;
    expect(timer.ran(82 * MINUTE + 15 * SECOND)).toBe(total);
    expect(timer.view(82 * MINUTE + 15 * SECOND).remainingMs).toBe(5 * MINUTE - 75 * SECOND);
  });

  it("counts a run that ran out as its length, not the time since", () => {
    const timer = open(5);
    timer.start(0);
    expect(timer.ran(70 * MINUTE)).toBe(5 * MINUTE);
    timer.reset(70 * MINUTE);
    expect(timer.ran(70 * MINUTE)).toBe(5 * MINUTE);
    timer.start(70 * MINUTE);
    expect(timer.ran(71 * MINUTE)).toBe(6 * MINUTE);
  });

  it("is nothing for a timer never started, at any time", () => {
    const timer = open(20);
    for (const at of [0, MINUTE, 10_000 * MINUTE, -MINUTE]) expect(timer.ran(at)).toBe(0);
    timer.setMinutes(45);
    expect(timer.ran(90 * MINUTE)).toBe(0);
  });

  it("gains nothing, and loses nothing it has kept, when the clock is set back during a run", () => {
    const timer = open(20);
    timer.start(0);
    timer.reset(2 * MINUTE);
    timer.start(10 * MINUTE);
    expect(timer.ran(9 * MINUTE)).toBe(2 * MINUTE);
    timer.pause(5 * MINUTE);
    expect(timer.ran(5 * MINUTE)).toBe(2 * MINUTE);
    timer.resume(12 * MINUTE);
    expect(timer.ran(13 * MINUTE)).toBe(3 * MINUTE);
  });
});

describe("the time left in words", () => {
  it("is m:ss, with part of a second counted as a whole one", () => {
    expect(formatRemaining(20 * MINUTE)).toBe("20:00");
    expect(formatRemaining(90 * MINUTE)).toBe("90:00");
    expect(formatRemaining(9 * MINUTE + 5 * SECOND)).toBe("9:05");
    expect(formatRemaining(59_001)).toBe("1:00");
    expect(formatRemaining(1)).toBe("0:01");
    expect(formatRemaining(0)).toBe("0:00");
    expect(formatRemaining(-5)).toBe("0:00");
    expect(formatRemaining(-61_500)).toBe("0:00");
  });

  it("is spelled out for screen readers", () => {
    expect(spokenRemaining(12 * MINUTE + 30 * SECOND)).toBe("12 minutes 30 seconds");
    expect(spokenRemaining(MINUTE)).toBe("1 minute");
    expect(spokenRemaining(MINUTE + SECOND)).toBe("1 minute 1 second");
    expect(spokenRemaining(45 * SECOND)).toBe("45 seconds");
    expect(spokenRemaining(400)).toBe("1 second");
    expect(spokenRemaining(0)).toBe("0 seconds");
    expect(spokenRemaining(-61_500)).toBe("0 seconds");
  });
});
