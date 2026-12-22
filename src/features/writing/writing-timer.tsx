"use client";

import { useSyncExternalStore } from "react";

import { Countdown } from "@/components/lexora/countdown";
import { NativeSelect } from "@/components/ui/native-select";
import { TIMER_MINUTES_RANGE, spokenRemaining } from "@/writing/timer";
import type { TimerSnapshot } from "@/writing/timer-store";

import type { TimerKeeper } from "./timer-keeper";

const [MIN, MAX] = TIMER_MINUTES_RANGE;
const STEP = 5;

/** 5 to 90 minutes in steps of 5, and the prompt's own length if it falls between them. */
function lengths(suggested: number) {
  const steps = Array.from({ length: (MAX - MIN) / STEP + 1 }, (_, i) => MIN + i * STEP);
  return steps.includes(suggested) ? steps : [...steps, suggested].sort((a, b) => a - b);
}

/** What a screen reader hears when the timer changes, once. */
function announcement(from: TimerSnapshot["phase"], to: TimerSnapshot) {
  switch (to.phase) {
    case "running":
      return from === "paused"
        ? `Timer resumed: ${spokenRemaining(to.remainingMs)} left`
        : `Timer started: ${to.minutes} minutes`;
    case "paused":
      return `Timer paused: ${spokenRemaining(to.remainingMs)} left`;
    case "ready":
      return `Timer reset to ${to.minutes} minutes`;
    case "expired":
      return "Time’s up. Your answer stays here and keeps saving.";
  }
}

/**
 * A countdown above the learner's answer (P9.8a), at the prompt's suggested time unless the learner
 * picks another length. Running out stops it and says so: the answer stays and goes on saving.
 *
 * The editor opens the attempt's timer (P9.8b), because it also keeps the writing time the saves
 * will send.
 */
export function WritingTimer({
  keeper,
  suggestedMinutes,
}: {
  keeper: TimerKeeper;
  suggestedMinutes: number;
}) {
  return (
    <Countdown
      name="Writing timer"
      startNoun="timer"
      controls={keeper}
      announce={announcement}
      readyContent={<ReadyLength keeper={keeper} suggestedMinutes={suggestedMinutes} />}
    />
  );
}

/** The length, which can be chosen only before the timer starts. */
function ReadyLength({
  keeper,
  suggestedMinutes,
}: {
  keeper: TimerKeeper;
  suggestedMinutes: number;
}) {
  const { minutes: length } = useSyncExternalStore(keeper.subscribe, keeper.read, keeper.read);
  return (
    <>
      <label htmlFor="timer-length" className="type-label text-muted-foreground">
        Timer<span className="sr-only"> length</span>
      </label>
      <NativeSelect
        id="timer-length"
        value={length}
        onChange={(event) => keeper.setMinutes(Number(event.target.value))}
      >
        {lengths(suggestedMinutes).map((minutes) => (
          <option key={minutes} value={minutes}>
            {`${minutes} min`}
          </option>
        ))}
      </NativeSelect>
    </>
  );
}
