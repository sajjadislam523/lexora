import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { canTranscribe, createTranscriber } from "@/features/speaking/transcriber";
import { TranscriptionPanel } from "@/features/speaking/transcription-panel";

/** The browser's transcription (P11.9), against a stand-in for its speech recognition. */
type Handler = ((event?: unknown) => void) | null;
class FakeRecognition {
  onstart: Handler = null;
  onresult: Handler = null;
  onerror: Handler = null;
  onend: Handler = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    runs.push(this);
  }
  /** Each entry is a phrase; one ending in "…" isn't settled yet. */
  hears(...phrases: string[]) {
    const results = phrases.map((text) => ({
      isFinal: !text.endsWith("…"),
      0: { transcript: text.replace("…", "") },
    }));
    this.onresult?.({ resultIndex: 0, results });
  }
}
let runs: FakeRecognition[];
let text: string[];
let room = true;
const keep = (phrase: string) => room && text.push(phrase) > 0;
const create = () => {
  const transcriber = createTranscriber();
  transcriber.onPhrase(keep);
  return transcriber;
};
const begin = () => {
  const transcriber = create();
  transcriber.start();
  runs[0]!.onstart?.();
  return transcriber;
};

beforeEach(() => {
  runs = [];
  text = [];
  room = true;
  vi.stubGlobal("window", { webkitSpeechRecognition: FakeRecognition });
});
afterEach(() => vi.unstubAllGlobals());

describe("the transcriber", () => {
  it("starts only when asked, and passes each settled phrase on once", () => {
    const transcriber = create();
    expect(runs).toHaveLength(0);
    transcriber.start();
    expect(transcriber.read().phase).toBe("starting");
    runs[0]!.onstart?.();
    runs[0]!.hears(" I live…");
    expect(transcriber.read()).toMatchObject({ phase: "listening", interim: "I live" });
    expect(text).toEqual([]);
    runs[0]!.hears(" I live here", " near…");
    runs[0]!.hears(" I live here", " near the sea");
    expect(text).toEqual(["I live here", "near the sea"]);
    expect(transcriber.read().interim).toBe("");
  });

  it("goes on after the browser ends a run, until the learner stops it", () => {
    const transcriber = begin();
    runs[0]!.hears("One");
    runs[0]!.onend?.();
    expect(runs).toHaveLength(2);
    transcriber.stop();
    expect(runs[1]!.stop).toHaveBeenCalled();
    // Words already spoken still arrive.
    runs[1]!.hears("Two");
    runs[1]!.onend?.();
    expect(text).toEqual(["One", "Two"]);
    expect(runs).toHaveLength(2);
    expect(transcriber.read()).toEqual({ phase: "idle", interim: "", problem: null });
  });

  it("adds only what is new when a phrase repeats the one before it, as on Android", () => {
    begin();
    runs[0]!.hears("one");
    runs[0]!.hears("one", "one two");
    runs[0]!.hears("one", "one two", "one two three");
    expect(text).toEqual(["one", "two", "three"]);
  });

  it("stops when the transcript is full", () => {
    const transcriber = begin();
    room = false;
    runs[0]!.hears("One");
    expect(runs[0]!.stop).toHaveBeenCalled();
    room = true;
    runs[0]!.hears("One", "a");
    runs[0]!.onend?.();
    expect(text).toEqual([]);
    expect(runs).toHaveLength(1);
    expect(transcriber.read()).toMatchObject({ phase: "idle", problem: "full" });
  });

  it("keeps the last words when the browser ends without settling them, or never ends", () => {
    vi.useFakeTimers();
    const transcriber = begin();
    runs[0]!.hears("last words…");
    transcriber.stop();
    vi.advanceTimersByTime(5_000);
    expect(text).toEqual(["last words"]);
    expect(transcriber.read().phase).toBe("idle");
    vi.useRealTimers();
  });

  it("adds unsettled last words once, though the browser starts another run", () => {
    const transcriber = begin();
    runs[0]!.hears("last words…");
    runs[0]!.onend?.();
    expect(transcriber.read().interim).toBe("");
    runs[1]!.onend?.();
    expect(text).toEqual(["last words"]);
  });

  it("starts again after the page let go of it, as in React's Strict Mode", () => {
    const transcriber = create();
    transcriber.abort();
    transcriber.start();
    runs[0]!.onstart?.();
    expect(transcriber.read().phase).toBe("listening");
  });

  it("gives up after three runs that hear nothing", () => {
    const transcriber = begin();
    for (let i = 0; i < 3; i++) {
      runs[i]!.onerror?.({ error: "no-speech" });
      runs[i]!.onend?.();
    }
    expect(runs).toHaveLength(3);
    expect(transcriber.read()).toMatchObject({ phase: "idle", problem: "silent" });
  });

  it.each([
    ["not-allowed", "denied"],
    ["service-not-allowed", "denied"],
    ["audio-capture", "no_microphone"],
    ["network", "offline"],
    ["language-not-supported", "failed"],
  ])("stops on %s and says why", (error, problem) => {
    const transcriber = begin();
    runs[0]!.onerror?.({ error });
    runs[0]!.onend?.();
    expect(runs).toHaveLength(1);
    expect(transcriber.read()).toMatchObject({ phase: "idle", problem });
  });

  it("drops everything when the page goes", () => {
    const transcriber = begin();
    transcriber.abort();
    expect(runs[0]!.abort).toHaveBeenCalled();
    runs[0]!.hears("Late");
    runs[0]!.onend?.();
    expect(text).toEqual([]);
    expect(runs).toHaveLength(1);
  });

  it("knows a browser without it", () => {
    vi.stubGlobal("window", {});
    expect(canTranscribe()).toBe(false);
  });
});

describe("the transcription panel", () => {
  it("says where the speech may go before it can start", () => {
    const html = renderToStaticMarkup(
      createElement(TranscriptionPanel, { transcriber: create(), locked: false }),
    );
    expect(html).toContain("may send your voice to its maker’s servers");
    expect(html).toContain("Start transcription");
  });
});
