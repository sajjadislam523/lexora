"use client";

import { AlarmClock, Pause, Play, RotateCcw, TimerReset } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import { formatRemaining, spokenRemaining } from "@/writing/timer";
import type { TimerControls, TimerSnapshot } from "@/writing/timer-store";

/**
 * A countdown's row: the time left and its buttons, shared by the Writing timer (P9.8a) and the
 * Speaking timers (P11.4). Running out only stops it and says so.
 *
 * One row in every phase, so what follows never moves. Start, pause and resume are one button whose
 * label changes, so the keyboard focus stays on it.
 */
export function Countdown({
  name,
  startNoun = name.toLowerCase(),
  controls,
  readyContent,
  announce,
  compact = false,
}: {
  /** The group's name: "Writing timer". */
  name: string;
  /** What the start button starts, for screen readers: "Start speaking timer". */
  startNoun?: string;
  controls: TimerControls;
  /** What stands in the time's place before it starts. */
  readyContent: React.ReactNode;
  /** What a screen reader hears when the timer changes, once. */
  announce: (from: TimerSnapshot["phase"], to: TimerSnapshot) => string;
  /** Below `sm`, the buttons are icons whose words only a screen reader hears. */
  compact?: boolean;
}) {
  const timer = useSyncExternalStore(controls.subscribe, controls.read, controls.read);
  const toggle = useRef<HTMLButtonElement>(null);

  // Never on load, or on coming back to a timer that ran out elsewhere: only changes seen here.
  const [told, setTold] = useState({ phase: timer.phase, message: "" });
  if (told.phase !== timer.phase) {
    setTold({ phase: timer.phase, message: announce(told.phase, timer) });
  }

  const action = {
    ready: { label: "Start", Icon: Play, run: controls.start },
    running: { label: "Pause", Icon: Pause, run: controls.pause },
    paused: { label: "Resume", Icon: Play, run: controls.resume },
    expired: {
      label: "Start again",
      Icon: RotateCcw,
      run: () => {
        controls.reset();
        controls.start();
      },
    },
  }[timer.phase];

  // Square, and as tall as a finger needs.
  const small = compact ? "max-sm:size-control-lg max-sm:p-0" : undefined;
  const words = compact ? "max-sm:sr-only" : undefined;

  return (
    <div role="group" aria-label={name}>
      {/* As tall as the length list in every phase, and on one line from 320px. */}
      <div
        className={`flex min-h-control-input flex-nowrap items-center gap-2 ${compact ? "max-sm:gap-1" : ""}`}
      >
        {timer.phase === "ready" ? (
          readyContent
        ) : (
          <p
            className={`flex items-center gap-1.5 type-label tabular-nums ${
              timer.phase === "expired" ? "text-warning" : "text-foreground"
            }`}
          >
            {/* Time's up says 0:00 in words, and leaves room for its two buttons at 320px. */}
            {timer.phase === "expired" ? (
              <>
                <AlarmClock
                  aria-hidden
                  className={`size-4 shrink-0 ${compact ? "max-sm:hidden" : ""}`}
                />
                <span className="whitespace-nowrap">Time’s up</span>
              </>
            ) : (
              <>
                <span aria-hidden className="type-subheading">
                  {formatRemaining(timer.remainingMs)}
                </span>
                <span className="sr-only">{`${spokenRemaining(timer.remainingMs)} left`}</span>
                {timer.phase === "paused" ? (
                  <span className={`text-muted-foreground ${words ?? ""}`}>Paused</span>
                ) : null}
              </>
            )}
          </p>
        )}
        <Button
          ref={toggle}
          type="button"
          variant="outline"
          size="sm"
          onClick={action.run}
          className={small}
        >
          <action.Icon data-icon={compact ? undefined : "inline-start"} aria-hidden />
          {compact ? <span className={words}>{action.label}</span> : action.label}
          {timer.phase === "ready" ? <span className="sr-only"> {startNoun}</span> : null}
        </Button>
        {timer.phase === "ready" ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={small}
            onClick={() => {
              // This button goes in the ready phase; the start button stays. It takes the focus
              // once it says "Start", so a screen reader doesn't read its old name.
              flushSync(() => controls.reset());
              toggle.current?.focus();
            }}
          >
            {compact ? (
              <>
                <TimerReset aria-hidden className="sm:hidden" />
                <span className={words}>Reset</span>
              </>
            ) : (
              "Reset"
            )}
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {told.message}
      </p>
    </div>
  );
}
