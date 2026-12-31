import { SUGGESTED_MINUTES_RANGE } from "./schema/vocabulary";

/**
 * A countdown worked out from timestamps, never from counted ticks (P9.8a). A browser slows or
 * stops a hidden tab's timers, and a computer can sleep: the time left is always the duration less
 * the time counted, read from the clock. Nothing here reads a clock or sets a timer; every time
 * arrives in milliseconds as `at`. It knows nothing about drafts: the Speaking Lab uses it too.
 *
 * It also adds up how long it has run (P9.8b): every run's counted time, kept through resets, so
 * starting again never takes time off. That total is what the attempt saves as its writing time;
 * the countdown shown is separate and goes back to the full length on a reset.
 */

/** The lengths a learner can choose, the same as a prompt's suggested time. */
export const TIMER_MINUTES_RANGE = SUGGESTED_MINUTES_RANGE;

/**
 * The longest time the server stores: PostgreSQL's largest integer less one, as in the schemas of
 * `src/server/writing/` and `src/server/reading/attempt-requests.ts`, which are server-only.
 */
export const MAX_ELAPSED_SECONDS = 2_147_483_646;

export type TimerStatus = "ready" | "running" | "paused";

export type Timer = {
  /** The length. Whole minutes in Writing; the Speaking timers can be a part of one (P11.4). */
  readonly minutes: number;
  readonly status: TimerStatus;
  /** Time counted before the current run. */
  readonly countedMs: number;
  /** When the current run began, while running. */
  readonly since: number | null;
  /** Time counted by earlier runs, kept through resets. */
  readonly ranMs: number;
};

export type TimerEvent =
  | { type: "start"; at: number }
  | { type: "pause"; at: number }
  | { type: "resume"; at: number }
  | { type: "reset"; at: number }
  | { type: "set_minutes"; minutes: number };

/** "expired" isn't stored: it is a running timer whose time has run out. */
export type TimerPhase = TimerStatus | "expired";

export type TimerView = { phase: TimerPhase; remainingMs: number };

const MINUTE_MS = 60_000;

export function isTimerMinutes(minutes: number) {
  const [min, max] = TIMER_MINUTES_RANGE;
  return Number.isInteger(minutes) && minutes >= min && minutes <= max;
}

/** A timer at the given length, not yet started. A length out of range is brought into it. */
export function openTimer(minutes: number): Timer {
  const [min, max] = TIMER_MINUTES_RANGE;
  const whole = Number.isFinite(minutes) ? Math.round(minutes) : min;
  return ready(Math.min(max, Math.max(min, whole)));
}

/** A timer of a fixed number of seconds, not yet started: the Speaking timers (P11.4). */
export const openSecondsTimer = (seconds: number): Timer => ready(Math.max(1, seconds) / 60);

const ready = (minutes: number): Timer => ({
  minutes,
  status: "ready",
  countedMs: 0,
  since: null,
  ranMs: 0,
});

/** The timer after an event. An event that changes nothing returns the same object. */
export function stepTimer(timer: Timer, event: TimerEvent): Timer {
  switch (event.type) {
    case "start":
      if (timer.status !== "ready") return timer;
      return { ...timer, status: "running", countedMs: 0, since: event.at };
    case "pause": {
      if (timer.status !== "running") return timer;
      const countedMs = counted(timer, event.at);
      // Once the time is up, there is nothing left to pause.
      if (countedMs >= durationMs(timer)) return timer;
      return { ...timer, status: "paused", countedMs, since: null };
    }
    case "resume":
      if (timer.status !== "paused") return timer;
      return { ...timer, status: "running", since: event.at };
    case "reset":
      if (timer.status === "ready") return timer;
      // The run ends, and the time it counted is kept.
      return { ...ready(timer.minutes), ranMs: timer.ranMs + counted(timer, event.at) };
    case "set_minutes":
      if (timer.status !== "ready" || !isTimerMinutes(event.minutes)) return timer;
      if (event.minutes === timer.minutes) return timer;
      return { ...timer, minutes: event.minutes };
  }
}

/** Where the timer stands at `at`. */
export function timerView(timer: Timer, at: number): TimerView {
  const remainingMs = durationMs(timer) - counted(timer, at);
  if (timer.status === "ready") return { phase: "ready", remainingMs };
  return { phase: remainingMs === 0 ? "expired" : timer.status, remainingMs };
}

/**
 * How long the timer has run by `at`: every run's counted time, added up. It never goes down while
 * `at` doesn't, a reset included. A run that ran out counts its length, not the time since, and a
 * timer that is ready or paused counts nothing more.
 */
export function timeRunMs(timer: Timer, at: number) {
  return timer.ranMs + counted(timer, at);
}

/** "20:00", "0:01", "0:00". A part of a second counts as a whole one, so 0:00 means the end. */
export function formatRemaining(ms: number) {
  const seconds = wholeSeconds(ms);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** "12 minutes 30 seconds", "1 minute", "45 seconds": the time left, for screen readers. */
export function spokenRemaining(ms: number) {
  const seconds = wholeSeconds(ms);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts = [];
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  if (rest > 0 || minutes === 0) parts.push(`${rest} ${rest === 1 ? "second" : "seconds"}`);
  return parts.join(" ");
}

const unit = (n: number, one: string) =>
  `${n.toLocaleString("en-GB")} ${n === 1 ? one : `${one}s`}`;

/**
 * How long the timer ran on the attempt (P9.8b): "Not timed", "Timed for less than a minute",
 * "Timed for 38 minutes", "Timed for 1 hour 5 minutes". Whole minutes, rounded down, so it never
 * claims time that didn't run.
 */
export function timedText(seconds: number) {
  if (!(seconds > 0)) return "Not timed";
  const minutes = Math.floor(seconds / 60);
  if (minutes === 0) return "Timed for less than a minute";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `Timed for ${unit(minutes, "minute")}`;
  return `Timed for ${unit(hours, "hour")}${rest === 0 ? "" : ` ${unit(rest, "minute")}`}`;
}

const durationMs = (timer: Timer) => Math.round(timer.minutes * MINUTE_MS);
const wholeSeconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000));

/** Time counted by `at`, never more than the duration. A clock set back adds nothing. */
function counted(timer: Timer, at: number) {
  const run = timer.since === null ? 0 : Math.max(0, at - timer.since);
  return Math.min(durationMs(timer), timer.countedMs + run);
}
