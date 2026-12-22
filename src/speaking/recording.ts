/**
 * What a recording can be doing, and what each event makes of it (P11.5b, SPEC S3). Pure: it knows
 * no microphone and reads no clock; every time arrives in milliseconds as `at`. The recorder
 * (src/features/speaking/recorder.ts) runs it against the browser.
 */

/**
 * - `unsupported`: this browser, or an address without HTTPS, has no recorder;
 * - `denied`: the learner, the browser or the computer refused the microphone;
 * - `no_microphone`: none is connected;
 * - `microphone_busy`: there is one, but it can't be opened, often because another app holds it;
 * - `failed`: recording started and captured nothing, or stopped with an error.
 */
export type RecordingProblem =
  "unsupported" | "denied" | "no_microphone" | "microphone_busy" | "failed";

export type RecordingState =
  | { readonly phase: "idle" }
  /** Waiting for the learner to allow the microphone. */
  | { readonly phase: "requesting" }
  | { readonly phase: "recording"; readonly since: number }
  /** Stopped, and waiting for the browser to hand over the audio. */
  | { readonly phase: "stopping"; readonly seconds: number }
  | { readonly phase: "recorded"; readonly seconds: number }
  | { readonly phase: "problem"; readonly problem: RecordingProblem };

export type RecordingEvent =
  | { type: "request" }
  | { type: "started"; at: number }
  | { type: "stop"; at: number }
  | { type: "captured" }
  | { type: "problem"; problem: RecordingProblem }
  /** Drops what there is, in any phase. */
  | { type: "discard" };

/**
 * A recording stops by itself here, and is kept. Well above the longest answer (3 minutes,
 * SPEAKING_SECONDS_RANGE), so it only ends one that was forgotten.
 */
export const MAX_RECORDING_SECONDS = 600;

export const IDLE: RecordingState = { phase: "idle" };

/** The state after an event. An event that doesn't apply returns the same object. */
export function stepRecording(state: RecordingState, event: RecordingEvent): RecordingState {
  switch (event.type) {
    case "request":
      // A recording is never replaced by accident: it is discarded first.
      return state.phase === "idle" || state.phase === "problem" ? { phase: "requesting" } : state;
    case "started":
      return state.phase === "requesting" ? { phase: "recording", since: event.at } : state;
    case "stop":
      return state.phase === "recording"
        ? { phase: "stopping", seconds: recordedSeconds(state.since, event.at) }
        : state;
    case "captured":
      return state.phase === "stopping" ? { phase: "recorded", seconds: state.seconds } : state;
    case "problem":
      // Audio already captured outlives a late error.
      return state.phase === "idle" || state.phase === "recorded"
        ? state
        : { phase: "problem", problem: event.problem };
    case "discard":
      return state.phase === "idle" ? state : IDLE;
  }
}

/** Whole seconds, at least 1: 0 means that an attempt has no recording. */
function recordedSeconds(since: number, at: number) {
  return Math.min(MAX_RECORDING_SECONDS, Math.max(1, Math.round((at - since) / 1000)));
}

/** What the browser's refusal of the microphone means, from the error's name. */
export function microphoneProblem(errorName: string): RecordingProblem {
  switch (errorName) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "no_microphone";
    case "NotReadableError":
    case "AbortError":
      return "microphone_busy";
    default:
      return "failed";
  }
}
