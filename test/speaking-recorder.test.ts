import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_RECORDING_SECONDS } from "@/speaking/recording";

/**
 * The recorder against a stand-in for the browser's microphone (P11.5): what it asks for, that it
 * always lets the microphone go, and what it keeps. Fake timers fake `performance.now()` too.
 */
const Q = ["learner-a", "part-2-a-place"] as const;
let recorders: typeof import("@/features/speaking/recorder");
let tab: EventTarget;
let tracks: { stop: ReturnType<typeof vi.fn> }[];
let ask: ReturnType<typeof vi.fn>;
let audioParts: number;
let last: FakeRecorder;

class FakeRecorder {
  static isTypeSupported = (type: string) => type === "audio/mp4";
  state = "inactive";
  mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(_: unknown, options?: { mimeType?: string }) {
    this.mimeType = options?.mimeType ?? "";
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    last = this;
  }
  start() {
    this.state = "recording";
  }
  /** As browsers do: the audio and the end come later, not inside `stop()`. */
  stop() {
    if (this.state === "inactive") throw new DOMException("inactive", "InvalidStateError");
    this.state = "inactive";
    queueMicrotask(() => {
      for (let i = 0; i < audioParts; i++) this.ondataavailable?.({ data: new Blob(["abc"]) });
      this.onstop?.();
    });
  }
}

const refuse = (name: string) => ask.mockRejectedValue(new DOMException("no", name));
const settle = () => vi.advanceTimersByTimeAsync(0);
/** Whether the browser would ask before the tab is closed. */
const warns = () => !tab.dispatchEvent(new Event("beforeunload", { cancelable: true }));

beforeEach(async () => {
  vi.useFakeTimers();
  tracks = [];
  audioParts = 1;
  ask = vi.fn(async () => {
    const track = { stop: vi.fn() };
    tracks.push(track);
    return { getTracks: () => [track] };
  });
  tab = new EventTarget();
  vi.stubGlobal("window", tab);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: ask } });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:one");
  vi.spyOn(URL, "revokeObjectURL").mockReturnValue();
  vi.resetModules();
  recorders = await import("@/features/speaking/recorder");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const record = async (ms: number) => {
  const recorder = recorders.openRecorder(...Q);
  recorder.start();
  await settle();
  await vi.advanceTimersByTimeAsync(ms);
  return recorder;
};

describe("the recorder", () => {
  it("asks for the microphone only when started, then keeps the audio and lets it go", async () => {
    const recorder = recorders.openRecorder(...Q);
    recorder.subscribe(() => {});
    expect(ask).not.toHaveBeenCalled();
    await record(12_300);
    expect(ask).toHaveBeenCalledExactlyOnceWith({ audio: true });
    expect(recorder.read()).toMatchObject({ state: { phase: "recording" }, elapsedSeconds: 12 });
    recorder.stop();
    // At once, not when the audio arrives.
    expect(tracks[0]!.stop).toHaveBeenCalled();
    await settle();
    expect(recorder.read()).toMatchObject({
      state: { phase: "recorded", seconds: 12 },
      audio: { url: "blob:one", seconds: 12, key: expect.stringMatching(/^[0-9a-f-]{36}$/) },
    });
    expect(recorder.read().audio?.blob.type).toBe("audio/mp4");
    expect(tracks[0]!.stop).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ["NotAllowedError", "denied"],
    ["NotFoundError", "no_microphone"],
    ["NotReadableError", "microphone_busy"],
  ])("says what a %s means, and can try again", async (name, problem) => {
    refuse(name);
    const recorder = await record(0);
    expect(recorder.read().state).toEqual({ phase: "problem", problem });
    ask.mockResolvedValue({ getTracks: () => [] });
    recorder.start();
    await settle();
    expect(recorder.read().state.phase).toBe("recording");
  });

  it("is unsupported without the browser's recorder", async () => {
    vi.stubGlobal("MediaRecorder", undefined);
    const recorder = await record(0);
    expect(recorder.read().state).toEqual({ phase: "problem", problem: "unsupported" });
    expect(ask).not.toHaveBeenCalled();
  });

  it("says so when nothing was captured", async () => {
    audioParts = 0;
    const recorder = await record(2_000);
    recorder.stop();
    await settle();
    expect(recorder.read()).toMatchObject({
      state: { phase: "problem", problem: "failed" },
      audio: null,
    });
  });

  it("keeps what it has when the microphone goes away", async () => {
    const recorder = await record(4_000);
    last.stop();
    await settle();
    expect(recorder.read().state).toEqual({ phase: "recorded", seconds: 4 });
    expect(tracks[0]!.stop).toHaveBeenCalled();
  });

  it("stops by itself at the limit, and keeps the recording", async () => {
    const recorder = await record(MAX_RECORDING_SECONDS * 1000 + 500);
    expect(recorder.read().state).toEqual({ phase: "recorded", seconds: MAX_RECORDING_SECONDS });
  });

  it("discards on request, and lets go of the audio", async () => {
    const recorder = await record(2_000);
    recorder.stop();
    await settle();
    expect(warns()).toBe(true);
    recorder.discard();
    expect(recorder.read()).toMatchObject({ state: { phase: "idle" }, audio: null });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:one");
    expect(warns()).toBe(false);
  });

  it("discards while recording and while stopping: the late audio is ignored", async () => {
    for (const stopFirst of [false, true]) {
      const recorder = await record(2_000);
      if (stopFirst) recorder.stop();
      recorder.discard();
      expect(tracks.at(-1)!.stop).toHaveBeenCalled();
      await settle();
      expect(recorder.read()).toMatchObject({ state: { phase: "idle" }, audio: null });
    }
  });

  it("lets the microphone go when the browser can't start recording", async () => {
    vi.spyOn(FakeRecorder.prototype, "start").mockImplementation(() => {
      throw new DOMException("no", "NotSupportedError");
    });
    const recorder = await record(0);
    expect(recorder.read().state).toEqual({ phase: "problem", problem: "failed" });
    expect(tracks[0]!.stop).toHaveBeenCalled();
  });

  it("never gives one learner's recording to another in the same tab", async () => {
    const recorder = await record(2_000);
    recorder.stop();
    await settle();
    expect(recorders.openRecorder("learner-b", Q[1]).read().audio).toBeNull();
  });

  it("stops when the learner leaves the page, and still has the recording on coming back", async () => {
    await record(3_000);
    recorders.leaveRecorder(...Q);
    await settle();
    expect(tracks[0]!.stop).toHaveBeenCalled();
    expect(recorders.openRecorder(...Q).read().state).toEqual({ phase: "recorded", seconds: 3 });
    expect(recorders.openRecorder("learner-a", "another").read().state.phase).toBe("idle");
  });

  it("never keeps the microphone when the learner leaves before allowing it", async () => {
    let allow!: (stream: unknown) => void;
    ask.mockReturnValue(new Promise((resolve) => (allow = resolve)));
    const recorder = recorders.openRecorder(...Q);
    recorder.start();
    recorders.leaveRecorder(...Q);
    const track = { stop: vi.fn() };
    allow({ getTracks: () => [track] });
    await settle();
    expect(track.stop).toHaveBeenCalled();
    expect(recorder.read().state.phase).toBe("idle");
  });
});
