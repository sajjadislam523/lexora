"use client";

import { Mic, Square, Trash2 } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import type { RecordingProblem, RecordingState } from "@/speaking/recording";
import { formatRemaining, spokenRemaining } from "@/writing/timer";

import { AudioPlayback } from "./audio-playback";
import { removeAudio } from "./audio-store";
import { canRecord, NOT_RECORDING, type Recorder } from "./recorder";

const PROBLEMS: Record<RecordingProblem, { title: string; text: string }> = {
  unsupported: {
    title: "This browser can’t record here",
    text: "Try a recent version of Chrome, Edge, Firefox or Safari. You can still practise aloud with the question and the timers.",
  },
  denied: {
    title: "Lexora can’t use your microphone",
    text: "Allow the microphone for this site in your browser’s settings, and check that your computer or phone lets the browser use it. Then try again.",
  },
  no_microphone: {
    title: "No microphone found",
    text: "Connect a microphone or a headset, then try again.",
  },
  microphone_busy: {
    title: "The microphone can’t be opened",
    text: "Another app may be using it. Close calls and other recorders, then try again.",
  },
  failed: {
    title: "The recording didn’t work",
    text: "Nothing was recorded. Please try again.",
  },
};

/** What a screen reader hears when the recording changes, once. */
function announcement(state: RecordingState) {
  switch (state.phase) {
    case "requesting":
      return "Waiting for you to allow the microphone.";
    case "recording":
      return "Recording.";
    case "recorded":
      return `Recording finished: ${spokenRemaining(state.seconds * 1000)}. You can play it back.`;
    // Discarding says so itself: a recording also goes when it has been saved.
    case "idle":
    // The callout is an alert of its own.
    case "stopping":
    case "problem":
      return "";
  }
}

/** The recorder's section (P11.5, SPEC S3). The answer panel opens the recorder and saves with it. */
export function RecorderSection({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="recorder-title" className="space-y-3">
      <div className="space-y-1">
        <h2 id="recorder-title" className="type-heading text-foreground">
          Record your answer
        </h2>
        <p className="type-caption text-muted-foreground">
          Optional. The recording stays in this browser: Lexora never uploads it. Clearing the
          browser’s data deletes it.
        </p>
      </div>
      {children}
    </section>
  );
}

/** The start button before React takes over: the recorder lives in the browser. */
export function RecorderPlaceholder() {
  return (
    <Button type="button" disabled>
      <Mic data-icon="inline-start" aria-hidden />
      Start recording
    </Button>
  );
}

/**
 * Records and plays back an answer. The microphone is asked for only on the learner's press; every
 * reason it can't be used has its own message, and the rest of the page works without it. Start and
 * stop are one button, so the keyboard focus stays on it. When the recording takes its place, the
 * focus it had goes to the recording.
 */
export function RecorderControls({
  recorder,
  locked,
  onLeave,
}: {
  recorder: Recorder;
  /** While the recording is being saved. */
  locked: boolean;
  onLeave: () => void;
}) {
  const { state, elapsedSeconds, audio } = useSyncExternalStore(
    recorder.subscribe,
    recorder.read,
    () => NOT_RECORDING,
  );
  const toggle = useRef<HTMLButtonElement>(null);
  const recording = useRef<HTMLDivElement>(null);
  /** Whether the start button had the focus when it went. */
  const hadFocus = useRef(false);
  const leave = useEffectEvent(onLeave);
  useEffect(() => () => leave(), []);
  useLayoutEffect(() => {
    if (audio && hadFocus.current) recording.current?.focus();
    hadFocus.current = false;
  }, [audio]);

  // Never on load: only changes seen here.
  const [told, setTold] = useState({ phase: state.phase, message: "" });
  if (told.phase !== state.phase) {
    setTold({ phase: state.phase, message: announcement(state) });
  }

  if (!canRecord()) {
    return <Callout title={PROBLEMS.unsupported.title}>{PROBLEMS.unsupported.text}</Callout>;
  }
  const active = state.phase === "recording" || state.phase === "stopping";
  return (
    <div className="space-y-3">
      {state.phase === "problem" ? (
        <Callout tone="warning" role="alert" title={PROBLEMS[state.problem].title}>
          {PROBLEMS[state.problem].text}
        </Callout>
      ) : null}
      {audio ? (
        <div
          ref={recording}
          tabIndex={-1}
          role="group"
          aria-label="Your recording"
          className="space-y-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <AudioPlayback url={audio.url} label="Your recording" seconds={audio.seconds} />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={locked}
            onClick={() => {
              // This button goes with the recording; the start button takes the focus.
              flushSync(() => {
                setTold({ phase: "idle", message: "Recording discarded." });
                recorder.discard();
              });
              // A save that failed may have kept it already.
              void removeAudio(audio.key);
              toggle.current?.focus();
            }}
          >
            <Trash2 data-icon="inline-start" aria-hidden />
            Discard recording
          </Button>
        </div>
      ) : (
        <div className="flex min-h-control-input flex-wrap items-center gap-3">
          <Button
            ref={(node) => {
              toggle.current = node;
              // Runs before the button leaves the page.
              return () => {
                hadFocus.current = document.activeElement === node;
                toggle.current = null;
              };
            }}
            type="button"
            variant={active ? "outline" : "default"}
            // Not `disabled`, which would drop the keyboard focus.
            aria-disabled={state.phase === "requesting" || state.phase === "stopping"}
            onClick={state.phase === "recording" ? recorder.stop : recorder.start}
          >
            {active ? (
              <Square data-icon="inline-start" aria-hidden />
            ) : (
              <Mic data-icon="inline-start" aria-hidden />
            )}
            {active
              ? "Stop recording"
              : state.phase === "problem"
                ? "Try again"
                : "Start recording"}
          </Button>
          {state.phase === "requesting" ? (
            <p className="type-caption text-muted-foreground">
              Allow the microphone when your browser asks.
            </p>
          ) : null}
          {state.phase === "recording" ? (
            <p className="flex items-center gap-2 type-label text-foreground tabular-nums">
              <span aria-hidden className="size-2 rounded-full bg-danger" />
              Recording
              <span aria-hidden>{formatRemaining(elapsedSeconds * 1000)}</span>
            </p>
          ) : null}
        </div>
      )}
      <p role="status" className="sr-only">
        {told.message}
      </p>
    </div>
  );
}
