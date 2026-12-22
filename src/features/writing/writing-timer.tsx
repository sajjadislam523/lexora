"use client";

import { AlarmClock, Pause, Play, RotateCcw } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { TIMER_MINUTES_RANGE, formatRemaining, spokenRemaining } from "@/writing/timer";

import type { TimerKeeper, TimerSnapshot } from "./timer-keeper";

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
 * One row in every phase, so the field below never moves. Start, pause and resume are one button
 * whose label changes, so the keyboard focus stays on it. The editor opens the attempt's timer
 * (P9.8b), because it also keeps the writing time the saves will send.
 */
export function WritingTimer({
  keeper,
  suggestedMinutes,
}: {
  keeper: TimerKeeper;
  suggestedMinutes: number;
}) {
  const timer = useSyncExternalStore(keeper.subscribe, keeper.read, keeper.read);
  const toggle = useRef<HTMLButtonElement>(null);

  // Never on load, or on coming back to a timer that ran out elsewhere: only changes seen here.
  const [told, setTold] = useState({ phase: timer.phase, message: "" });
  if (told.phase !== timer.phase) {
    setTold({ phase: timer.phase, message: announcement(told.phase, timer) });
  }

  const action = {
    ready: { label: "Start", Icon: Play, run: keeper.start },
    running: { label: "Pause", Icon: Pause, run: keeper.pause },
    paused: { label: "Resume", Icon: Play, run: keeper.resume },
    expired: {
      label: "Start again",
      Icon: RotateCcw,
      run: () => {
        keeper.reset();
        keeper.start();
      },
    },
  }[timer.phase];

  return (
    <div role="group" aria-label="Writing timer">
      {/* As tall as the length list in every phase, and on one line from 320px. */}
      <div className="flex min-h-control-input flex-nowrap items-center gap-2">
        {timer.phase === "ready" ? (
          <>
            <label htmlFor="timer-length" className="type-label text-muted-foreground">
              Timer<span className="sr-only"> length</span>
            </label>
            <NativeSelect
              id="timer-length"
              value={timer.minutes}
              onChange={(event) => keeper.setMinutes(Number(event.target.value))}
            >
              {lengths(suggestedMinutes).map((minutes) => (
                <option key={minutes} value={minutes}>
                  {`${minutes} min`}
                </option>
              ))}
            </NativeSelect>
          </>
        ) : (
          <p
            className={`flex items-center gap-1.5 type-label tabular-nums ${
              timer.phase === "expired" ? "text-warning" : "text-foreground"
            }`}
          >
            {/* Time's up says 0:00 in words, and leaves room for its two buttons at 320px. */}
            {timer.phase === "expired" ? (
              <>
                <AlarmClock aria-hidden className="size-4 shrink-0" />
                <span className="whitespace-nowrap">Time’s up</span>
              </>
            ) : (
              <>
                <span aria-hidden className="type-subheading">
                  {formatRemaining(timer.remainingMs)}
                </span>
                <span className="sr-only">{`${spokenRemaining(timer.remainingMs)} left`}</span>
                {timer.phase === "paused" ? (
                  <span className="text-muted-foreground">Paused</span>
                ) : null}
              </>
            )}
          </p>
        )}
        <Button ref={toggle} type="button" variant="outline" size="sm" onClick={action.run}>
          <action.Icon data-icon="inline-start" aria-hidden />
          {action.label}
          {timer.phase === "ready" ? <span className="sr-only"> timer</span> : null}
        </Button>
        {timer.phase === "ready" ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              // This button goes in the ready phase; the start button stays. It takes the focus
              // once it says "Start", so a screen reader doesn't read its old name.
              flushSync(() => keeper.reset());
              toggle.current?.focus();
            }}
          >
            Reset
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {told.message}
      </p>
    </div>
  );
}
