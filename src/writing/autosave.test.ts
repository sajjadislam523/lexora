import { describe, expect, it } from "vitest";

import {
  hasUnsaved,
  openAutosave,
  saveStatus,
  settled,
  step,
  type Autosave,
  type AutosaveEvent,
  type SaveOutcome,
  type SaveProblem,
  type SaveRequest,
} from "./autosave";

/**
 * Runs events through the machine and keeps what it sends. The caller sets the time, and the
 * writing time with `time`.
 */
function open(draft = "", revision = 0) {
  let state = openAutosave(draft, revision);
  let seconds = 0;
  const sent: SaveRequest[] = [];
  const feed = (event: AutosaveEvent) => {
    const next = step(state, event);
    state = next.state;
    if (next.send) sent.push(next.send);
  };
  return {
    sent,
    read: () => state,
    time: (now: number) => void (seconds = now),
    type: (text: string, at = 0) => feed({ type: "typed", text, at }),
    due: () => feed({ type: "due", seconds }),
    flush: () => feed({ type: "flush", seconds }),
    retry: () => feed({ type: "retry", seconds }),
    answer: (outcome: SaveOutcome, at = 0) => feed({ type: "answered", outcome, at, seconds }),
    saved: (revision: number, at = 0) =>
      feed({ type: "answered", outcome: { kind: "saved", revision }, at, seconds }),
  };
}

const STOPPED = ["signed_out", "not_found", "refused", "conflict", "finished"] as const;

describe("when a save goes", () => {
  it("waits until typing pauses, then sends the text and the revision it is based on", () => {
    const draft = open("Stored", 4);
    draft.type("Stored.", 0);
    expect(draft.read().dueAt).toBe(2_000);
    draft.type("Stored. More", 1_500);
    expect(draft.read().dueAt).toBe(3_500);
    expect(draft.sent).toEqual([]);
    // Whenever the timer fires, even a little early.
    draft.due();
    expect(draft.sent).toEqual([{ draft: "Stored. More", revision: 4, elapsedSeconds: 0 }]);
    draft.due();
    expect(draft.sent).toHaveLength(1);
  });

  it("goes within 10 seconds when typing never pauses", () => {
    const draft = open();
    const times: number[] = [];
    for (let now = 0; now <= 30_000; now += 500) {
      const { dueAt } = draft.read();
      if (dueAt !== null && dueAt <= now) {
        draft.due();
        times.push(now);
        draft.saved(times.length, now);
      }
      draft.type(`Key ${now}`, now);
    }
    expect(times).toEqual([10_000, 20_000, 30_000]);
  });

  it("stays at 30 saves a minute at most", () => {
    const draft = open();
    let count = 0;
    for (let now = 0; now < 60_000; now += 10) {
      if (draft.read().dueAt === now) {
        draft.due();
        draft.saved(++count, now);
      }
      // The worst case: one key right after each save.
      if (!hasUnsaved(draft.read())) draft.type(`Key ${now}`, now);
    }
    expect(count).toBeGreaterThan(25);
    expect(count).toBeLessThanOrEqual(30);
  });

  it("doesn't go for text typed back to what is saved", () => {
    const draft = open("Stored", 1);
    draft.type("Stored!", 0);
    draft.type("Stored", 500);
    expect(draft.read()).toEqual(openAutosave("Stored", 1));
    for (const leave of [draft.due, draft.flush, draft.retry]) leave();
    expect(draft.sent).toEqual([]);
  });

  it("changes nothing when nothing happened", () => {
    const state = openAutosave("Stored", 1);
    for (const event of [
      { type: "typed", text: "Stored", at: 5 },
      { type: "due", seconds: 60 },
      { type: "flush", seconds: 60 },
      { type: "retry", seconds: 60 },
      { type: "answered", outcome: { kind: "saved", revision: 9 }, at: 5, seconds: 60 },
    ] as const) {
      expect(step(state, event).state, event.type).toBe(state);
    }
  });
});

describe("during a save", () => {
  it("never starts another, and keeps what is typed meanwhile as unsaved", () => {
    const draft = open();
    draft.type("One", 0);
    draft.due();
    draft.type("One two", 2_100);
    for (const event of [draft.due, draft.retry, draft.due]) event();
    expect(draft.sent).toHaveLength(1);

    draft.saved(1, 2_500);
    expect(draft.read()).toMatchObject({ text: "One two", saved: "One", revision: 1 });
    expect(hasUnsaved(draft.read())).toBe(true);
    expect(draft.read().dueAt).toBe(4_500);
    draft.due();
    expect(draft.sent.at(-1)).toEqual({ draft: "One two", revision: 1, elapsedSeconds: 0 });
    draft.saved(2);
    expect(hasUnsaved(draft.read())).toBe(false);
    expect(draft.read().dueAt).toBeNull();
  });

  it("sends newer text straight after it when the learner leaves", () => {
    const draft = open();
    draft.type("One", 0);
    draft.due();
    draft.type("One two", 2_100);
    draft.flush();
    const state = draft.read();
    draft.flush();
    expect(draft.read()).toBe(state);
    expect(draft.sent).toHaveLength(1);
    draft.saved(1, 2_500);
    expect(draft.sent).toEqual([
      { draft: "One", revision: 0, elapsedSeconds: 0 },
      { draft: "One two", revision: 1, elapsedSeconds: 0 },
    ]);
    draft.saved(2, 2_600);
    expect(draft.sent).toHaveLength(2);
    expect(draft.read().hurry).toBe(false);
  });

  it("goes back to waiting for a pause when the learner only left the field", () => {
    const draft = open();
    draft.type("One", 0);
    draft.flush();
    draft.type("One two", 500);
    draft.saved(1, 800);
    expect(draft.sent).toHaveLength(1);
    expect(draft.read().dueAt).toBe(2_800);
  });

  it("counts as unsaved until it is answered, even when the change is undone", () => {
    const draft = open("Stored", 1);
    draft.type("Stored!", 0);
    draft.due();
    draft.type("Stored", 2_100);
    expect(hasUnsaved(draft.read())).toBe(true);
    // The server now holds the text the learner took back, so the undone one must follow.
    draft.saved(2, 2_500);
    draft.due();
    expect(draft.sent.at(-1)).toEqual({ draft: "Stored", revision: 2, elapsedSeconds: 0 });
  });
});

describe("a save without a useful answer", () => {
  it("is repeated exactly before anything newer", () => {
    const draft = open("", 3);
    draft.type("One", 0);
    draft.due();
    draft.answer({ kind: "unavailable" }, 2_000);
    draft.type("One two", 2_500);
    draft.due();
    expect(draft.sent).toEqual([
      { draft: "One", revision: 3, elapsedSeconds: 0 },
      { draft: "One", revision: 3, elapsedSeconds: 0 },
    ]);
    draft.saved(4, 4_100);
    draft.due();
    expect(draft.sent.at(-1)).toEqual({ draft: "One two", revision: 4, elapsedSeconds: 0 });
  });

  it("is repeated even when the learner has undone the change", () => {
    const draft = open("Stored", 1);
    draft.type("Stored!", 0);
    draft.due();
    draft.answer({ kind: "unavailable" }, 2_000);
    draft.type("Stored", 2_500);
    expect(hasUnsaved(draft.read())).toBe(true);
    draft.due();
    draft.saved(2, 4_100);
    draft.due();
    expect(draft.sent).toEqual([
      { draft: "Stored!", revision: 1, elapsedSeconds: 0 },
      { draft: "Stored!", revision: 1, elapsedSeconds: 0 },
      { draft: "Stored", revision: 2, elapsedSeconds: 0 },
    ]);
  });

  it.each(["unavailable", "offline"] as const)(
    "is tried again after 2, 5, 15, then every 30 seconds (%s)",
    (kind) => {
      const draft = open();
      draft.type("One", 0);
      draft.due();
      const waits = [2_000, 5_000, 15_000, 30_000, 30_000].map((_, i) => {
        const now = 100_000 * (i + 1);
        draft.answer({ kind }, now);
        // Typing doesn't move the next try.
        draft.type(`One, then ${i}`, now + 1_000);
        const wait = draft.read().dueAt! - now;
        draft.due();
        return wait;
      });
      expect(waits).toEqual([2_000, 5_000, 15_000, 30_000, 30_000]);
      // Once one works, the next problem starts from the shortest wait again.
      draft.saved(1, 900_000);
      draft.due();
      draft.answer({ kind }, 1_000_000);
      expect(draft.read().dueAt).toBe(1_002_000);
    },
  );

  it.each(["unavailable", "offline"] as const)(
    "is tried at once when the learner asks, comes back or leaves (%s)",
    (kind) => {
      const draft = open();
      draft.type("One", 0);
      draft.due();
      draft.answer({ kind }, 2_000);
      draft.retry();
      draft.answer({ kind }, 3_000);
      draft.type("One two", 3_100);
      draft.flush();
      expect(draft.sent.map((save) => save.draft)).toEqual(["One", "One", "One"]);
      // Leaving: the newest text follows as soon as the older one is in.
      draft.saved(1, 3_500);
      expect(draft.sent.at(-1)).toEqual({ draft: "One two", revision: 1, elapsedSeconds: 0 });
    },
  );

  it("waits as long as the server asks when there were too many", () => {
    const draft = open();
    draft.type("One", 0);
    draft.due();
    draft.answer({ kind: "rate_limited", retryAfterMs: 42_000 }, 2_000);
    draft.type("One two", 3_000);
    for (const event of [draft.retry, draft.flush]) event();
    expect(draft.sent).toHaveLength(1);
    expect(draft.read().dueAt).toBe(44_000);
    draft.due();
    expect(draft.sent.at(-1)).toEqual({ draft: "One", revision: 0, elapsedSeconds: 0 });
  });

  it.each(STOPPED)("stops after %s, and keeps the text", (kind) => {
    const draft = open();
    draft.type("One", 0);
    draft.due();
    draft.flush();
    draft.answer({ kind }, 2_000);
    draft.type("One two", 3_000);
    draft.due();
    draft.flush();
    expect(draft.sent).toHaveLength(1);
    expect(draft.read()).toMatchObject({ text: "One two", problem: kind, dueAt: null });
    expect(hasUnsaved(draft.read())).toBe(true);
  });

  it.each([
    ["signed_out", true],
    ["not_found", true],
    ["refused", true],
    ["conflict", false],
    ["finished", false],
  ] as const)("can be tried again by the learner after %s: %s", (kind, again) => {
    const draft = open();
    draft.type("One", 0);
    draft.due();
    draft.answer({ kind }, 2_000);
    draft.type("One two", 3_000);
    draft.retry();
    draft.retry();
    expect(draft.sent).toHaveLength(again ? 2 : 1);
    if (!again) return;
    expect(draft.sent[1]).toEqual({ draft: "One", revision: 0, elapsedSeconds: 0 });
    draft.saved(1, 4_000);
    expect(draft.read()).toMatchObject({ problem: null, recovered: true, dueAt: 6_000 });
  });
});

describe("the writing time", () => {
  it("goes with every save as it is when the save goes, not when the text was typed", () => {
    const draft = open();
    draft.time(5);
    draft.type("One", 0);
    draft.time(7);
    draft.due();
    expect(draft.sent).toEqual([{ draft: "One", revision: 0, elapsedSeconds: 7 }]);
    draft.saved(1, 100);
    draft.time(12);
    draft.type("One two", 200);
    draft.flush();
    expect(draft.sent.at(-1)).toEqual({ draft: "One two", revision: 1, elapsedSeconds: 12 });
  });

  it.each<[SaveOutcome, "due" | "retry" | "flush"]>([
    [{ kind: "unavailable" }, "due"],
    [{ kind: "signed_out" }, "retry"],
    [{ kind: "offline" }, "flush"],
    [{ kind: "rate_limited", retryAfterMs: 5_000 }, "due"],
  ])("is repeated as it first went: after %j, by %s", (outcome, again) => {
    const draft = open();
    draft.time(10);
    draft.type("One", 0);
    draft.due();
    draft.time(40);
    draft.answer(outcome, 2_000);
    draft[again]();
    expect(draft.sent).toEqual([
      { draft: "One", revision: 0, elapsedSeconds: 10 },
      { draft: "One", revision: 0, elapsedSeconds: 10 },
    ]);
    draft.saved(1, 3_000);
    expect(draft.read()).toMatchObject({ sent: null, sentSeconds: null });
    draft.time(50);
    draft.type("Two", 4_000);
    draft.due();
    expect(draft.sent.at(-1)).toEqual({ draft: "Two", revision: 1, elapsedSeconds: 50 });
  });

  it("goes with the save that follows one in progress as it is when that save goes", () => {
    const draft = open();
    draft.time(10);
    draft.type("One", 0);
    draft.due();
    draft.type("One two", 2_100);
    draft.time(20);
    draft.flush();
    draft.time(30);
    draft.saved(1, 2_500);
    expect(draft.sent).toEqual([
      { draft: "One", revision: 0, elapsedSeconds: 10 },
      { draft: "One two", revision: 1, elapsedSeconds: 30 },
    ]);
  });

  it("never saves alone, and never counts as unsaved", () => {
    const draft = open("Stored", 1);
    const state = draft.read();
    for (const seconds of [1, 60, 3_600]) {
      draft.time(seconds);
      for (const event of [draft.due, draft.flush, draft.retry, () => draft.saved(9)]) {
        event();
        expect(draft.read()).toBe(state);
      }
    }
    expect(draft.sent).toEqual([]);
    expect(saveStatus(draft.read())).toBe("saved");

    // During a save, with newer text waiting to follow it.
    draft.type("Stored!", 0);
    draft.flush();
    draft.type("Stored!!", 100);
    draft.flush();
    const saving = draft.read();
    for (const seconds of [4_000, 5_000]) {
      draft.time(seconds);
      for (const event of [draft.due, draft.flush, draft.retry]) {
        event();
        expect(draft.read()).toBe(saving);
      }
    }
    expect(draft.sent).toHaveLength(1);
  });
});

describe("what to show", () => {
  const base = openAutosave("", 0);
  const problem: SaveProblem = "offline";
  it.each<[string, Partial<Autosave>]>([
    ["new", {}],
    ["unsaved", { text: "One" }],
    ["saving", { text: "One", sent: "One", inFlight: true }],
    ["saving", { text: "One two", sent: "One", inFlight: true }],
    ["saved", { text: "One", saved: "One", revision: 1 }],
    ["saved", { revision: 2 }], // everything deleted
    ["unsaved", { text: "One two", saved: "One", revision: 1 }],
    ["offline", { text: "One", sent: "One", problem }],
    ["offline", { text: "One", sent: "One", problem, inFlight: true }],
  ])("is %s for %j", (status, change) => {
    expect(saveStatus({ ...base, ...change })).toBe(status);
  });

  it("says once that saving works again after a problem, never before one", () => {
    const draft = open();
    draft.type("One", 0);
    draft.due();
    draft.saved(1);
    expect(draft.read().recovered).toBe(false);
    draft.type("Two", 0);
    draft.due();
    draft.answer({ kind: "unavailable" });
    expect(draft.read().recovered).toBe(false);
    draft.due();
    draft.saved(2);
    expect(draft.read().recovered).toBe(true);
  });
});

describe("whether the text has settled (P10.9b)", () => {
  it("is saved when nothing is unsaved, also before the first save", () => {
    expect(settled(open().read())).toBe("saved");
    expect(settled(open("Stored", 3).read())).toBe("saved");
  });

  it("waits while a save is due, on its way, or tried again after a problem", () => {
    const draft = open();
    draft.type("One");
    expect(settled(draft.read())).toBe("waiting");
    draft.due();
    expect(settled(draft.read())).toBe("waiting");
    draft.answer({ kind: "unavailable" });
    expect(settled(draft.read())).toBe("unavailable");
    draft.retry();
    expect(settled(draft.read())).toBe("waiting");
    draft.saved(1);
    expect(settled(draft.read())).toBe("saved");
  });

  it("goes on waiting for text typed during a save", () => {
    const draft = open();
    draft.type("One");
    draft.due();
    draft.type("One two");
    draft.saved(1);
    expect(settled(draft.read())).toBe("waiting");
  });

  it.each<SaveOutcome>([
    { kind: "unavailable" },
    { kind: "offline" },
    { kind: "rate_limited", retryAfterMs: 1_000 },
    { kind: "signed_out" },
    { kind: "not_found" },
    { kind: "refused" },
    { kind: "conflict" },
    { kind: "finished" },
  ])("names the problem after $kind", (outcome) => {
    const draft = open();
    draft.type("One");
    draft.due();
    draft.answer(outcome);
    expect(settled(draft.read())).toBe(outcome.kind);
  });
});
