"use client";

import { useSyncExternalStore } from "react";

import { Countdown } from "@/components/lexora/countdown";
import { NativeSelect } from "@/components/ui/native-select";
import type { TimerKeeper } from "@/lib/timer-keeper";
import { TIMER_MINUTES_RANGE, spokenRemaining } from "@/writing/timer";
import type { TimerSnapshot } from "@/writing/timer-store";

const [MIN, MAX] = TIMER_MINUTES_RANGE;
const STEP = 5;

/** 5 to 90 minutes in steps of 5, and the suggested length if it falls between them. */
function lengths(suggested: number) {
  const steps = Array.from({ length: (MAX - MIN) / STEP + 1 }, (_, i) => MIN + i * STEP);
  return steps.includes(suggested) ? steps : [...steps, suggested].sort((a, b) => a - b);
}

/** What a screen reader hears when the timer changes, once. */
function announcement(from: TimerSnapshot["phase"], to: TimerSnapshot, timeUp: string) {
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
      return timeUp;
  }
}

/**
 * An attempt's countdown (P9.8a), above a Writing answer or a Reading passage (P33.4), at the
 * suggested time unless the learner picks another length. Running out stops it and says so: the
 * work stays and goes on saving.
 *
 * The lab opens the attempt's timer (P9.8b), because it also keeps the time the saves will send.
 */
export function AttemptTimer({
  name,
  keeper,
  suggestedMinutes,
  timeUp,
  compact = false,
}: {
  /** The group's name: "Writing timer". */
  name: string;
  keeper: TimerKeeper;
  suggestedMinutes: number;
  /** What a screen reader hears when the time runs out. */
  timeUp: string;
  /** On a phone, icons without their words, to stand beside something else. */
  compact?: boolean;
}) {
  return (
    <Countdown
      name={name}
      startNoun="timer"
      controls={keeper}
      announce={(from, to) => announcement(from, to, timeUp)}
      readyContent={
        <ReadyLength keeper={keeper} suggestedMinutes={suggestedMinutes} compact={compact} />
      }
      compact={compact}
    />
  );
}

/** The length, which can be chosen only before the timer starts. */
function ReadyLength({
  keeper,
  suggestedMinutes,
  compact,
}: {
  keeper: TimerKeeper;
  suggestedMinutes: number;
  compact: boolean;
}) {
  const { minutes: length } = useSyncExternalStore(keeper.subscribe, keeper.read, keeper.read);
  return (
    <>
      <label
        htmlFor="timer-length"
        className={`type-label text-muted-foreground ${compact ? "max-sm:sr-only" : ""}`}
      >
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
