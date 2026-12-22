import {
  IDLE,
  MAX_RECORDING_SECONDS,
  microphoneProblem,
  stepRecording,
  type RecordingEvent,
  type RecordingState,
} from "@/speaking/recording";

/**
 * Records an answer with the browser's own recorder (P11.5a, P11.5b, SPEC S3) and keeps it in this
 * tab. `recording.ts` decides; this runs it against the microphone. Nothing is sent anywhere.
 *
 * The microphone is asked for only when the learner starts, and let go as soon as recording ends,
 * whichever way it ends. A recording not saved yet outlives its page, as drafts do in Writing: a
 * link followed by accident loses nothing, and the browser asks before the tab is closed.
 */
export type Recorder = {
  subscribe(listener: () => void): () => void;
  /** The same object until something shown changes. */
  read(): RecorderSnapshot;
  start(): void;
  stop(): void;
  /** Drops the recording, or cancels one being made. */
  discard(): void;
};

export type RecordedAudio = {
  /** Random: what the recording is stored under, once saved (P11.6a). */
  key: string;
  blob: Blob;
  url: string;
  seconds: number;
};

export type RecorderSnapshot = {
  readonly state: RecordingState;
  /** Whole seconds recorded so far, while recording. */
  readonly elapsedSeconds: number;
  /** The audio, once recorded. */
  readonly audio: RecordedAudio | null;
};

/** What the server renders, and the first render in the browser. */
export const NOT_RECORDING: RecorderSnapshot = { state: IDLE, elapsedSeconds: 0, audio: null };

/** In order of preference. A browser that supports none of them picks its own. */
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"];

const now = () => performance.now();

export const canRecord = () =>
  typeof MediaRecorder !== "undefined" &&
  typeof navigator.mediaDevices?.getUserMedia === "function";

/** By learner and question: another account signing in here never finds this one's audio. */
const recorders = new Map<string, { recorder: Recorder; leave(): void }>();

const key = (learnerId: string, questionId: string) => `${learnerId} ${questionId}`;

/** The learner's recorder for a question in this tab. Only in the browser. */
export function openRecorder(learnerId: string, questionId: string): Recorder {
  const kept = recorders.get(key(learnerId, questionId));
  if (kept) return kept.recorder;
  const created = createRecorder();
  recorders.set(key(learnerId, questionId), created);
  return created.recorder;
}

/** The page has gone: recording stops and the microphone is let go. What was recorded is kept. */
export function leaveRecorder(learnerId: string, questionId: string) {
  recorders.get(key(learnerId, questionId))?.leave();
}

function createRecorder() {
  let state: RecordingState = IDLE;
  let audio: RecordedAudio | null = null;
  let snapshot = NOT_RECORDING;
  let media: { recorder: MediaRecorder; stream: MediaStream } | null = null;
  let tick: ReturnType<typeof setInterval> | undefined;
  /** Goes up whenever a run ends, so that a late answer to an old request is ignored. */
  let run = 0;
  const listeners = new Set<() => void>();

  const elapsed = () =>
    state.phase === "recording" ? Math.max(0, Math.floor((now() - state.since) / 1000)) : 0;

  function publish() {
    const elapsedSeconds = elapsed();
    if (
      snapshot.state === state &&
      snapshot.audio === audio &&
      snapshot.elapsedSeconds === elapsedSeconds
    ) {
      return;
    }
    snapshot = { state, elapsedSeconds, audio };
    watchLeaving();
    for (const listener of listeners) listener();
  }

  function dispatch(event: RecordingEvent) {
    state = stepRecording(state, event);
    publish();
  }

  /**
   * Ends the browser's recorder, which hands its audio over afterwards, and lets the microphone go
   * at once, so the browser's recording mark goes out.
   */
  function release() {
    clearInterval(tick);
    tick = undefined;
    if (media && media.recorder.state !== "inactive") media.recorder.stop();
    for (const track of media?.stream.getTracks() ?? []) track.stop();
    media = null;
  }

  function fail(event: Extract<RecordingEvent, { type: "problem" }>) {
    run += 1;
    release();
    dispatch(event);
  }

  async function start() {
    const before = state;
    dispatch({ type: "request" });
    if (state === before || state.phase !== "requesting") return;
    if (!canRecord()) return fail({ type: "problem", problem: "unsupported" });
    const mine = ++run;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (mine !== run) return;
      const name = error instanceof Error ? error.name : "";
      return fail({ type: "problem", problem: microphoneProblem(name) });
    }
    if (mine !== run) {
      // Cancelled while the browser was asking.
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    try {
      record(stream, mine);
    } catch {
      for (const track of stream.getTracks()) track.stop();
      fail({ type: "problem", problem: "failed" });
    }
  }

  function record(stream: MediaStream, mine: number) {
    const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = ({ data }) => {
      if (data.size > 0) chunks.push(data);
    };
    recorder.onerror = () => {
      // The browser stops the recorder next, with what it has: keep that if there is any.
    };
    // Also when the microphone is unplugged: the browser then stops the recorder itself.
    recorder.onstop = () => {
      if (mine !== run) return;
      run += 1;
      dispatch({ type: "stop", at: now() });
      release();
      if (chunks.length === 0) return dispatch({ type: "problem", problem: "failed" });
      const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]!.type });
      if (state.phase !== "stopping") return;
      audio = {
        key: crypto.randomUUID(),
        blob,
        url: URL.createObjectURL(blob),
        seconds: state.seconds,
      };
      dispatch({ type: "captured" });
    };
    recorder.start();
    media = { recorder, stream };
    dispatch({ type: "started", at: now() });
    tick = setInterval(() => {
      publish();
      if (elapsed() >= MAX_RECORDING_SECONDS) stop();
    }, 250);
  }

  function stop() {
    if (state.phase !== "recording") return;
    dispatch({ type: "stop", at: now() });
    release();
  }

  function discard() {
    run += 1;
    release();
    if (audio) URL.revokeObjectURL(audio.url);
    audio = null;
    dispatch({ type: "discard" });
  }

  // The browser asks before a reload or a closed tab only while there is something to lose.
  const warn = (event: BeforeUnloadEvent) => event.preventDefault();
  function watchLeaving() {
    const unsaved = ["recording", "stopping", "recorded"].includes(state.phase);
    if (unsaved) window.addEventListener("beforeunload", warn);
    else window.removeEventListener("beforeunload", warn);
  }

  return {
    recorder: {
      subscribe(listener) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      read: () => snapshot,
      start: () => void start(),
      stop,
      discard,
    } satisfies Recorder,
    leave() {
      if (state.phase === "requesting") discard();
      else stop();
    },
  };
}
