import {
  openTimer,
  stepTimer,
  timerView,
  type Timer,
  type TimerEvent,
  type TimerPhase,
} from "@/writing/timer";

/**
 * Keeps each attempt's writing timer in this tab (P9.8a), as drafts are kept (P9.6b): it goes on
 * while the learner is on another page, and a reload or signing out ends it. It never touches the
 * draft, so a timer that runs out saves, submits and clears nothing.
 */
export type TimerKeeper = {
  subscribe(listener: () => void): () => void;
  /** The same object until the timer or the second shown changes. */
  read(): TimerSnapshot;
  start(): void;
  pause(): void;
  resume(): void;
  /** Back to ready, at the same length. */
  reset(): void;
  setMinutes(minutes: number): void;
};

export type TimerSnapshot = {
  readonly phase: TimerPhase;
  /** Rounded up to the second shown. */
  readonly remainingMs: number;
  readonly minutes: number;
};

/**
 * The time for timers, from two clocks. The page's own is never set back, but may stop while the
 * computer sleeps; the computer's goes on during sleep, but can be set back. A timer moves on with
 * the page's clock, plus any time the computer's clock gained over it: sleep, or a clock put forward,
 * which ends a timer sooner. Time it was set back is owed first, so putting it right adds nothing.
 */
let reading = { at: 0, wall: Date.now(), page: performance.now(), owed: 0 };
function now() {
  const wall = Date.now();
  const page = performance.now();
  const ran = Math.max(0, page - reading.page);
  const gained = wall - reading.wall - ran;
  const repaid = Math.min(reading.owed, Math.max(0, gained));
  const at = reading.at + ran + Math.max(0, gained) - repaid;
  reading = { at, wall, page, owed: reading.owed - repaid + Math.max(0, -gained) };
  return at;
}

const timers = new Map<string, { keeper: TimerKeeper; refresh(): void }>();

/** The attempt's timer: the one kept in this tab, or a new one at the prompt's suggested time. */
export function openAttemptTimer(id: string, suggestedMinutes: number): TimerKeeper {
  // The server's modules are shared between learners, so nothing is kept there.
  if (typeof window === "undefined") return createKeeper(suggestedMinutes).keeper;
  const kept = timers.get(id);
  if (kept) {
    // Nobody has watched it while the learner was away: catch up before it is shown.
    kept.refresh();
    return kept.keeper;
  }
  const created = createKeeper(suggestedMinutes);
  timers.set(id, created);
  return created.keeper;
}

function createKeeper(minutes: number) {
  let timer: Timer = openTimer(minutes);
  let snapshot = view();
  let wake: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  function view(): TimerSnapshot {
    const { phase, remainingMs } = timerView(timer, now());
    return { phase, remainingMs: Math.ceil(remainingMs / 1000) * 1000, minutes: timer.minutes };
  }

  /** Reads the clock, tells the listeners if what they show has changed, and waits again. */
  function refresh() {
    const next = view();
    if (
      next.phase !== snapshot.phase ||
      next.remainingMs !== snapshot.remainingMs ||
      next.minutes !== snapshot.minutes
    ) {
      snapshot = next;
      for (const listener of listeners) listener();
    }
    schedule();
  }

  /** One wait, until the second shown changes: the time comes from the clock, never from ticks. */
  function schedule() {
    clearTimeout(wake);
    wake = undefined;
    if (listeners.size === 0) return;
    const { phase, remainingMs } = timerView(timer, now());
    if (phase !== "running") return;
    // Rounded up: a wait cut short would only find the same second.
    wake = setTimeout(refresh, Math.ceil(remainingMs - (Math.ceil(remainingMs / 1000) - 1) * 1000));
  }

  function dispatch(event: TimerEvent) {
    const next = stepTimer(timer, event);
    if (next === timer) return;
    timer = next;
    refresh();
  }

  // A hidden tab's waits are slowed down; coming back shows the right time at once.
  const onVisibility = () => {
    if (document.visibilityState === "visible") refresh();
  };

  const keeper: TimerKeeper = {
    subscribe(listener) {
      if (listeners.size === 0) document.addEventListener("visibilitychange", onVisibility);
      listeners.add(listener);
      refresh();
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        clearTimeout(wake);
        wake = undefined;
        document.removeEventListener("visibilitychange", onVisibility);
      };
    },
    read: () => snapshot,
    start: () => dispatch({ type: "start", at: now() }),
    pause: () => dispatch({ type: "pause", at: now() }),
    resume: () => dispatch({ type: "resume", at: now() }),
    reset: () => dispatch({ type: "reset" }),
    setMinutes: (minutes) => dispatch({ type: "set_minutes", minutes }),
  };
  return { keeper, refresh };
}
