import { openTimer } from "@/writing/timer";
import { createTimerStore, type TimerControls } from "@/writing/timer-store";

/**
 * Keeps each attempt's timer in this tab (P9.8a), in Writing and Reading (P33.4), as drafts are kept (P9.6b): it goes on
 * while the learner is on another page, and a reload or signing out ends it. It never touches the
 * draft, so a timer that runs out saves, submits and clears nothing.
 *
 * It also keeps the attempt's time (P9.8b): the time stored when the attempt was opened,
 * plus every run of the timer since. A reset ends a run without taking its time off.
 *
 * A deleted attempt's timer is forgotten (P9.9b).
 */
export type TimerKeeper = TimerControls & {
  /**
   * The attempt's writing time in whole seconds, rounded down: what each save sends as
   * `elapsedSeconds`. It never goes down, and writing without the timer adds nothing to it. Reading it
   * changes nothing shown and tells no listener.
   */
  elapsedSeconds: () => number;
};

const timers = new Map<
  string,
  { keeper: TimerKeeper; refresh(): void; adopt(storedSeconds: number): void; forget(): void }
>();

/**
 * The attempt's timer: the one kept in this tab, or a new one at the prompt's suggested time.
 * `storedSeconds` is the writing time the page read. The time kept starts at the larger of that and
 * the tab's own, never their sum: Back shows an older page, a fresh read already holds this tab's
 * saved time, and React may open it twice. So opening the attempt again never counts a run twice.
 */
export function openAttemptTimer(
  id: string,
  suggestedMinutes: number,
  storedSeconds: number,
): TimerKeeper {
  // The server's modules are shared between learners, so nothing is kept there.
  if (typeof window === "undefined") return createKeeper(suggestedMinutes, storedSeconds).keeper;
  const kept = timers.get(id);
  if (kept) {
    // Nobody has watched it while the learner was away: catch up before it is shown.
    kept.refresh();
    kept.adopt(storedSeconds);
    return kept.keeper;
  }
  const created = createKeeper(suggestedMinutes, storedSeconds);
  timers.set(id, created);
  return created.keeper;
}

/**
 * Forgets the timer of an attempt that was deleted (P9.9b) or finished (P10.9b): no wait is left and nobody is told
 * anything more. Opening the attempt again starts a new timer from the page's stored time. Does
 * nothing when this tab keeps no timer for it.
 */
export function forgetAttemptTimer(id: string) {
  timers.get(id)?.forget();
  timers.delete(id);
}

function createKeeper(minutes: number, storedSeconds: number) {
  const { elapsedMs, refresh, forget, ...store } = createTimerStore(openTimer(minutes));
  /** The writing time before this tab's runs: at least the time stored. */
  let baseMs = storedSeconds * 1000;
  const keeper: TimerKeeper = {
    ...store,
    elapsedSeconds: () => Math.floor((baseMs + elapsedMs()) / 1000),
  };

  /** A stored time larger than the tab's becomes the tab's; this tab's later runs add on top. */
  function adopt(storedSeconds: number) {
    baseMs = Math.max(baseMs, storedSeconds * 1000 - elapsedMs());
  }

  return { keeper, refresh, adopt, forget };
}
