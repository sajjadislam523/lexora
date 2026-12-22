/**
 * Turns speech into text with the browser's own speech recognition (P11.9, SPEC S6), where there is
 * one: Chrome, Edge and Safari. Lexora receives only text. The browser decides where the speech is
 * processed, which may be its maker's servers, so nothing starts without the learner's press.
 *
 * Browsers end recognition by themselves after a silence or about a minute. It starts again until
 * the learner stops it, unless several runs in a row hear nothing.
 */

/** The part of the Web Speech API used here. TypeScript has no types for it. */
type Alternative = { transcript: string };
type Result = { isFinal: boolean; 0: Alternative };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

export type TranscriptionProblem =
  "denied" | "no_microphone" | "offline" | "failed" | "silent" | "full";
export type TranscriberSnapshot = {
  readonly phase: "idle" | "starting" | "listening" | "stopping";
  /** Words the browser hasn't settled on yet. */
  readonly interim: string;
  readonly problem: TranscriptionProblem | null;
};

export type Transcriber = {
  subscribe(listener: () => void): () => void;
  read(): TranscriberSnapshot;
  /**
   * Sets who gets each settled phrase, once and in order. They answer whether there was room for it.
   * When there wasn't, transcription stops, so the transcript has no gap in its middle.
   */
  onPhrase(listener: (phrase: string) => boolean): void;
  start(): void;
  /** Stops listening. Words already spoken may still arrive. */
  stop(): void;
  /** Stops at once, and drops whatever hasn't arrived: the page has gone. */
  abort(): void;
};

export const NOT_TRANSCRIBING: TranscriberSnapshot = { phase: "idle", interim: "", problem: null };

/** Runs in a row that may hear nothing before it gives up. */
const SILENT_RUNS = 3;
/** How long the last words may take after the learner stops, if the browser never says it ended. */
const STOP_TIMEOUT_MS = 5_000;

const PROBLEMS: Record<string, TranscriptionProblem> = {
  "not-allowed": "denied",
  "service-not-allowed": "denied",
  "audio-capture": "no_microphone",
  network: "offline",
};

function recognitionClass(): (new () => Recognition) | undefined {
  const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as Record<
    string,
    (new () => Recognition) | undefined
  >;
  return SpeechRecognition ?? webkitSpeechRecognition;
}

export const canTranscribe = () => recognitionClass() !== undefined;

/**
 * What a phrase adds to the one before it. Chrome on Android can settle "one", then "one two" as a
 * new phrase: only "two" is new. A learner who repeats a whole phrase after a pause loses the repeat,
 * which they can type.
 */
function addition(previous: string, phrase: string) {
  if (previous === "" || phrase.toLowerCase() === previous.toLowerCase()) {
    return previous === "" ? phrase : "";
  }
  return phrase.toLowerCase().startsWith(`${previous.toLowerCase()} `)
    ? phrase.slice(previous.length).trim()
    : phrase;
}

export function createTranscriber(): Transcriber {
  let onText: (phrase: string) => boolean = () => true;
  let snapshot = NOT_TRANSCRIBING;
  let current: Recognition | null = null;
  let silentRuns = 0;
  const listeners = new Set<() => void>();

  function show(next: Partial<TranscriberSnapshot>) {
    snapshot = { ...snapshot, ...next };
    for (const listener of listeners) listener();
  }

  function run() {
    const Recognition = recognitionClass();
    if (!Recognition) return show({ phase: "idle", problem: "failed" });
    const recognition = new Recognition();
    current = recognition;
    let problem: TranscriptionProblem | null = null;
    let heard = false;
    /** The settled results already passed on: Android sends some of them twice. */
    let settled = 0;
    let previous = "";
    function settle(phrase: string) {
      const added = addition(previous, phrase);
      previous = phrase;
      if (added && problem !== "full" && !onText(added)) problem = "full";
    }
    recognition.lang = "en-GB";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onstart = () => {
      if (current === recognition && snapshot.phase === "starting") show({ phase: "listening" });
    };
    recognition.onresult = ({ results }) => {
      if (current !== recognition) return;
      heard = true;
      let interim = "";
      for (let i = settled; i < results.length; i++) {
        const { isFinal, 0: best } = results[i]!;
        if (!isFinal) interim += best.transcript;
        else {
          settled = i + 1;
          if (best.transcript.trim()) settle(best.transcript.trim());
        }
      }
      show({ interim: interim.trim() });
      if (problem === "full") recognition.stop();
    };
    recognition.onerror = ({ error }) => {
      // Silence and our own stop aren't problems. `onend` always follows.
      if (error !== "no-speech" && error !== "aborted") problem = PROBLEMS[error] ?? "failed";
    };
    recognition.onend = () => {
      if (current !== recognition) return;
      // Some browsers end without settling the last words.
      if (snapshot.interim) {
        settle(snapshot.interim);
        show({ interim: "" });
      }
      current = null;
      silentRuns = heard ? 0 : silentRuns + 1;
      if (!problem && snapshot.phase !== "stopping") {
        if (silentRuns < SILENT_RUNS) return run();
        problem = "silent";
      }
      show({ phase: "idle", interim: "", problem });
    };
    try {
      recognition.start();
    } catch {
      current = null;
      show({ phase: "idle", interim: "", problem: "failed" });
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    read: () => snapshot,
    onPhrase(listener) {
      onText = listener;
    },
    start() {
      if (snapshot.phase !== "idle") return;
      silentRuns = 0;
      show({ phase: "starting", interim: "", problem: null });
      run();
    },
    stop() {
      if (snapshot.phase === "idle" || snapshot.phase === "stopping") return;
      show({ phase: "stopping" });
      const recognition = current;
      recognition?.stop();
      setTimeout(() => {
        if (recognition && current === recognition) {
          recognition.onend?.();
          recognition.abort();
        }
      }, STOP_TIMEOUT_MS);
    },
    abort() {
      const recognition = current;
      current = null;
      recognition?.abort();
      if (snapshot.phase !== "idle") show(NOT_TRANSCRIBING);
    },
  };
}
