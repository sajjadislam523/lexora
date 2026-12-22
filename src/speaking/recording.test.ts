import { describe, expect, it } from "vitest";

import {
  IDLE,
  MAX_RECORDING_SECONDS,
  microphoneProblem,
  stepRecording,
  type RecordingEvent,
  type RecordingState,
} from "./recording";

const run = (...events: RecordingEvent[]) =>
  events.reduce<RecordingState>((state, event) => stepRecording(state, event), IDLE);

const recorded = (ms: number) =>
  run(
    { type: "request" },
    { type: "started", at: 1_000 },
    { type: "stop", at: 1_000 + ms },
    { type: "captured" },
  );

describe("a recording", () => {
  it("goes from asking for the microphone to audio with its length", () => {
    expect(run({ type: "request" })).toEqual({ phase: "requesting" });
    expect(run({ type: "request" }, { type: "started", at: 5 })).toEqual({
      phase: "recording",
      since: 5,
    });
    expect(recorded(61_400)).toEqual({ phase: "recorded", seconds: 61 });
  });

  it("is at least a second long, and never longer than the limit", () => {
    expect(recorded(200)).toEqual({ phase: "recorded", seconds: 1 });
    expect(recorded(99 * 60_000)).toEqual({ phase: "recorded", seconds: MAX_RECORDING_SECONDS });
  });

  it("is never replaced by a new request: it must be discarded first", () => {
    const state = recorded(3_000);
    expect(stepRecording(state, { type: "request" })).toBe(state);
    expect(stepRecording(state, { type: "discard" })).toBe(IDLE);
  });

  it("keeps captured audio when an error comes late", () => {
    const state = recorded(3_000);
    expect(stepRecording(state, { type: "problem", problem: "failed" })).toBe(state);
  });

  it("can be tried again after a problem", () => {
    const state = run({ type: "request" }, { type: "problem", problem: "denied" });
    expect(state).toEqual({ phase: "problem", problem: "denied" });
    expect(stepRecording(state, { type: "request" })).toEqual({ phase: "requesting" });
  });

  it("ignores events that don't apply, returning the same object", () => {
    for (const event of [
      { type: "started", at: 1 },
      { type: "stop", at: 1 },
      { type: "captured" },
      { type: "problem", problem: "failed" },
      { type: "discard" },
    ] as const) {
      expect(stepRecording(IDLE, event)).toBe(IDLE);
    }
  });
});

describe("a refused microphone", () => {
  it("is told apart by the error's name", () => {
    expect(microphoneProblem("NotAllowedError")).toBe("denied");
    expect(microphoneProblem("SecurityError")).toBe("denied");
    expect(microphoneProblem("NotFoundError")).toBe("no_microphone");
    expect(microphoneProblem("NotReadableError")).toBe("microphone_busy");
    expect(microphoneProblem("TypeError")).toBe("failed");
  });
});
