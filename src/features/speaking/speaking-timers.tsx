"use client";

import { useState } from "react";

import { Countdown } from "@/components/lexora/countdown";
import { openSecondsTimer, spokenRemaining } from "@/writing/timer";
import { createTimerStore, type TimerControls, type TimerSnapshot } from "@/writing/timer-store";

import { durationText } from "./question-library";

/** What a screen reader hears when a timer changes, once. */
const announcer =
  (name: string, whenUp: string) => (from: TimerSnapshot["phase"], to: TimerSnapshot) => {
    const left = spokenRemaining(to.remainingMs);
    switch (to.phase) {
      case "running":
        return `${name} ${from === "paused" ? "resumed" : "started"}: ${left}${from === "paused" ? " left" : ""}`;
      case "paused":
        return `${name} paused: ${left} left`;
      case "ready":
        return `${name} reset to ${left}`;
      case "expired":
        return `Time’s up. ${whenUp}`;
    }
  };

const announcePreparation = announcer("Preparation timer", "Start speaking when you’re ready.");
const announceSpeaking = announcer("Speaking timer", "Finish your sentence.");

/** Starting one timer pauses the other: nobody prepares and speaks at once. */
export function pausing(controls: TimerControls, other: TimerControls | null): TimerControls {
  if (!other) return controls;
  return {
    ...controls,
    start() {
      other.pause();
      controls.start();
    },
    resume() {
      other.pause();
      controls.resume();
    },
  };
}

function openTimers(preparationSeconds: number, speakingSeconds: number) {
  const speaking = createTimerStore(openSecondsTimer(speakingSeconds));
  const preparation =
    preparationSeconds > 0 ? createTimerStore(openSecondsTimer(preparationSeconds)) : null;
  return {
    preparation: preparation && pausing(preparation, speaking),
    speaking: pausing(speaking, preparation),
  };
}

function Row({
  title,
  seconds,
  ...countdown
}: {
  title: string;
  seconds: number;
  name: string;
  controls: TimerControls;
  announce: ReturnType<typeof announcer>;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <p className="type-label text-foreground">{title}</p>
      <Countdown
        {...countdown}
        readyContent={
          <span className="type-label text-muted-foreground">{durationText(seconds)}</span>
        }
      />
    </div>
  );
}

/**
 * Optional countdowns for a question (P11.4, SPEC S2): preparing and speaking for a Part 2 card,
 * speaking alone in Parts 1 and 3. They use the Writing timer's clock, so a hidden tab or a sleeping
 * computer doesn't slow them. A timer that runs out only says so: it never stops a recording or
 * starts the next timer.
 */
export function SpeakingTimers({
  preparationSeconds,
  speakingSeconds,
}: {
  /** 0 when the part has no preparation. */
  preparationSeconds: number;
  speakingSeconds: number;
}) {
  const [timers] = useState(() => openTimers(preparationSeconds, speakingSeconds));
  return (
    <section aria-labelledby="timers-title" className="space-y-3">
      <div className="space-y-1">
        <h2 id="timers-title" className="type-heading text-foreground">
          {timers.preparation ? "Timers" : "Timer"}
        </h2>
        <p className="type-caption text-muted-foreground">
          Optional: you can practise without {timers.preparation ? "them" : "it"}.
        </p>
      </div>
      <div className="space-y-2 rounded-lg border border-border bg-card px-4 py-3">
        {timers.preparation ? (
          <Row
            title="Prepare"
            seconds={preparationSeconds}
            name="Preparation timer"
            controls={timers.preparation}
            announce={announcePreparation}
          />
        ) : null}
        <Row
          title="Speak"
          seconds={speakingSeconds}
          name="Speaking timer"
          controls={timers.speaking}
          announce={announceSpeaking}
        />
      </div>
    </section>
  );
}
