"use client";

import { AlarmClock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { formatRemaining, spokenRemaining } from "@/writing/timer";

import { sittingRemainingMs } from "./attempt-requests";

/** When a screen reader hears the time left, in minutes. */
const TOLD_AT = [30, 10, 5, 1];

/**
 * A full practice's clock (P35.3). It can't be paused: the time left is the server's, asked for when
 * the page opens and whenever the learner comes back to it, because the device's clock can be wrong
 * and a sleeping one stops. In between it is counted here. Running out locks nothing.
 */
export function SittingClock({
  sittingId,
  initialRemainingMs,
  onTimeUp,
}: {
  sittingId: string;
  /** The time left when the page was read. */
  initialRemainingMs: number;
  /** Called once, when the time runs out here or had run out before. */
  onTimeUp: () => void;
}) {
  const [remainingMs, setRemainingMs] = useState(initialRemainingMs);
  const [message, setMessage] = useState("");
  const timeUp = useRef(onTimeUp);
  useEffect(() => void (timeUp.current = onTimeUp));

  useEffect(() => {
    let endsAt = Date.now() + initialRemainingMs;
    let before = initialRemainingMs;
    let over = false;
    let gone = false;

    function tick() {
      const left = Math.max(0, endsAt - Date.now());
      setRemainingMs(left);
      // The time there is, not the mark: waking from sleep can pass several.
      const passed = TOLD_AT.some((m) => before > m * 60_000 && left <= m * 60_000);
      if (passed && left > 0) {
        setMessage(`${spokenRemaining(Math.ceil(left / 60_000) * 60_000)} left`);
      }
      if (left === 0 && !over) {
        over = true;
        // Never on opening a sitting whose time ran out before: the page says it.
        if (before > 0) setMessage("Time’s up. Nothing is locked, and your answers keep saving.");
        timeUp.current();
      }
      before = left;
    }
    async function ask() {
      const left = await sittingRemainingMs(sittingId);
      if (gone || left === null || over) return;
      endsAt = Date.now() + left;
      tick();
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") void ask();
    };

    tick();
    void ask();
    const timer = setInterval(tick, 500);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      gone = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [sittingId, initialRemainingMs]);

  return (
    <div role="group" aria-label="Time left" className="shrink-0">
      {remainingMs === 0 ? (
        <p className="flex items-center gap-1.5 type-label whitespace-nowrap text-warning">
          <AlarmClock aria-hidden className="size-4 shrink-0" />
          Time’s up
        </p>
      ) : (
        <p className="type-subheading text-foreground tabular-nums">
          <span aria-hidden>{formatRemaining(remainingMs)}</span>
          <span className="sr-only">{`${spokenRemaining(remainingMs)} left`}</span>
        </p>
      )}
      <p role="status" className="sr-only">
        {message}
      </p>
    </div>
  );
}
