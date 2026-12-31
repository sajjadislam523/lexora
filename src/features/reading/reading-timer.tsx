"use client";

import { useState } from "react";

import { AttemptTimer } from "@/components/lexora/attempt-timer";
import { openAttemptTimer } from "@/lib/timer-keeper";

/**
 * The attempt's optional timer (P33.4), above the passage and the questions, so it is in reach from
 * both. It never starts by itself and never submits anything. The answers' saves read its time
 * (answer-sheet.tsx).
 */
export function ReadingTimer({
  attemptId,
  suggestedMinutes,
  initialElapsedSeconds,
}: {
  attemptId: string;
  suggestedMinutes: number;
  /** The time stored when the page was read, in seconds. */
  initialElapsedSeconds: number;
}) {
  const [timer] = useState(() =>
    openAttemptTimer(attemptId, suggestedMinutes, initialElapsedSeconds),
  );
  return (
    <AttemptTimer
      name="Reading timer"
      keeper={timer}
      suggestedMinutes={suggestedMinutes}
      timeUp="Time’s up. Nothing is submitted, and your answers keep saving."
      compact
    />
  );
}
