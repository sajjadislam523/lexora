"use client";

import { AudioLines, Square } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";

import {
  canTranscribe,
  NOT_TRANSCRIBING,
  type Transcriber,
  type TranscriptionProblem,
} from "./transcriber";

const PROBLEMS: Record<TranscriptionProblem, string> = {
  denied:
    "Allow the microphone and speech recognition for this site in your browser’s settings, then try again.",
  no_microphone: "No microphone was found. Connect one, then try again.",
  offline: "The browser couldn’t reach its speech service. Check your connection and try again.",
  full: "The transcript is full. You can shorten it below, then start again.",
  silent: "Nothing was heard for a while, so transcription stopped.",
  failed: "Transcription stopped working. Try again, or type what you said.",
};

const noSubscription = () => () => {};

/**
 * Starts and stops the browser's transcription (P11.9, SPEC S6), which fills the transcript below. It
 * says whether this browser has it, and where the speech may go. Everything else on the page works
 * without it.
 */
export function TranscriptionPanel({
  transcriber,
  locked,
}: {
  transcriber: Transcriber;
  /** While the answer is being saved: words heard now would be lost. */
  locked: boolean;
}) {
  const supported = useSyncExternalStore(noSubscription, canTranscribe, () => null);
  const { phase, interim, problem } = useSyncExternalStore(
    transcriber.subscribe,
    transcriber.read,
    () => NOT_TRANSCRIBING,
  );
  const active = phase !== "idle";
  return (
    <section aria-labelledby="transcription-title" className="space-y-3">
      <div className="space-y-1">
        <h2 id="transcription-title" className="type-heading text-foreground">
          Transcribe as you speak
        </h2>
        <p id="transcription-note" className="type-caption text-muted-foreground">
          {supported === false
            ? "This browser can’t turn speech into text. You can type what you said below instead."
            : "Optional. Your browser writes down what you say, and may send your voice to its maker’s servers to do it. Lexora gets only the text, when you check or save it."}
        </p>
      </div>
      {supported === false ? null : (
        <div className="flex min-h-control-input flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-describedby="transcription-note"
            disabled={supported === null || locked}
            aria-disabled={phase === "stopping" || undefined}
            onClick={active ? transcriber.stop : transcriber.start}
          >
            {active ? (
              <Square data-icon="inline-start" aria-hidden />
            ) : (
              <AudioLines data-icon="inline-start" aria-hidden />
            )}
            {active ? "Stop transcription" : "Start transcription"}
          </Button>
          <p role="status" className="type-label text-foreground">
            {phase === "listening" ? "Listening" : phase === "starting" ? "Starting…" : ""}
          </p>
        </div>
      )}
      {interim ? (
        // Guesses change several times a second: too much to read out. The settled words land in the
        // transcript.
        <p aria-hidden className="type-body wrap-break-word text-muted-foreground">
          {interim}
        </p>
      ) : null}
      {problem ? (
        <Callout tone="warning" role="alert" title="Transcription stopped">
          {PROBLEMS[problem]}
        </Callout>
      ) : null}
    </section>
  );
}
