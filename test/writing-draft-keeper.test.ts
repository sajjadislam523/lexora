import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveStatus } from "@/writing/autosave";

/**
 * The drafts kept in one tab: what opens, when requests go, what survives leaving the editor, and
 * when other pages are refreshed, and the writing time each save carries. A tab is a fresh copy of
 * the module with its own `window`.
 */
const A = "0f8fad5b-d9cb-469f-a165-70867728950e";
const B = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

type Save = { id: string; draft: string; revision: number; elapsedSeconds: number };
let keeper: typeof import("@/features/writing/draft-keeper");
let page: EventTarget & { visibilityState: string };
let saves: Save[];
/** Answers each save. By default the server accepts it. */
let respond: (save: Save) => Response | Promise<Response>;
/** The attempt's writing time, which the timer would give. */
let writingTime: number;
const time = () => writingTime;

const ok = ({ revision }: Save) => Response.json({ revision: revision + 1 });
const status = (code: number, body: unknown = {}) => Response.json(body, { status: code });
const online = (onLine: boolean) => vi.stubGlobal("navigator", { onLine });

/** Whether the browser would ask before closing the tab. */
function asksBeforeClosing() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(async () => {
  vi.useFakeTimers();
  saves = [];
  respond = ok;
  writingTime = 0;
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", page);
  online(true);
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (url, init) => {
      const { draft, revision, elapsedSeconds } = JSON.parse(init!.body as string) as Save;
      const save = { id: String(url).split("/").at(-1)!, draft, revision, elapsedSeconds };
      saves.push(save);
      return respond(save);
    }),
  );
  vi.resetModules();
  keeper = await import("@/features/writing/draft-keeper");
});
afterEach(async () => {
  vi.useRealTimers();
  // Reading a response takes real turns of the event loop, so a save sent at the end of a test may
  // still be waiting for its answer: let it finish while `window` is there.
  for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setImmediate(resolve));
  vi.unstubAllGlobals();
});

describe("saving while writing", () => {
  it("saves 2 seconds after the last key, and tells the editor", async () => {
    const draft = keeper.openDraft(A, { draft: "Stored", revision: 4 }, time);
    const seen: string[] = [];
    const stop = draft.subscribe(() => seen.push(saveStatus(draft.read())));
    draft.type("Stored.");
    await wait(1_500);
    draft.type("Stored. More");
    await wait(1_999);
    expect(saves).toEqual([]);
    await wait(1);
    expect(saves).toEqual([{ id: A, draft: "Stored. More", revision: 4, elapsedSeconds: 0 }]);
    expect(seen).toEqual(["unsaved", "unsaved", "saving", "saved"]);
    expect(draft.read()).toBe(draft.read());
    stop();
    draft.type("Stored.");
    expect(seen).toHaveLength(4);
  });

  it("tries again after a failure, then sends the newest text", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => status(503);
    draft.type("One");
    await wait(2_000);
    respond = ok;
    draft.type("One two");
    await wait(1_999);
    expect(saves).toHaveLength(1);
    await wait(1);
    await wait(2_000);
    expect(saves.map(({ draft, revision }) => [draft, revision])).toEqual([
      ["One", 0],
      ["One", 0],
      ["One two", 1],
    ]);
  });

  it("sends the writing time when the save goes, not when the text was typed", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    writingTime = 10;
    draft.type("One");
    writingTime = 25;
    await wait(2_000);
    expect(saves).toEqual([{ id: A, draft: "One", revision: 0, elapsedSeconds: 25 }]);
    const leave = draft.visit(() => {});
    draft.type("One more");
    writingTime = 33;
    leave();
    expect(saves.at(-1)).toEqual({ id: A, draft: "One more", revision: 1, elapsedSeconds: 33 });
  });

  it("repeats a failed save with the time it first went with", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => status(503);
    writingTime = 10;
    draft.type("One");
    await wait(2_000);
    writingTime = 40;
    respond = ok;
    await wait(2_000);
    writingTime = 50;
    draft.type("One two");
    await wait(2_000);
    expect(
      saves.map(({ draft, revision, elapsedSeconds }) => [draft, revision, elapsedSeconds]),
    ).toEqual([
      ["One", 0, 10],
      ["One", 0, 10],
      ["One two", 1, 50],
    ]);
  });

  it("saves nothing, tells nothing and lets the tab close when only the time moves", async () => {
    const draft = keeper.openDraft(A, { draft: "Stored", revision: 1 }, time);
    const listener = vi.fn();
    const stop = draft.subscribe(listener);
    const leave = draft.visit(() => {});
    for (const seconds of [1, 60, 3_600]) {
      writingTime = seconds;
      draft.flush();
      draft.retry();
      for (const name of ["pagehide", "online", "focus"]) window.dispatchEvent(new Event(name));
      for (const visibility of ["hidden", "visible"]) {
        page.visibilityState = visibility;
        page.dispatchEvent(new Event("visibilitychange"));
      }
      expect(asksBeforeClosing()).toBe(false);
      await wait(60_000);
    }
    leave();
    await wait(0);
    expect(saves).toEqual([]);
    expect(listener).not.toHaveBeenCalled();
    expect(saveStatus(draft.read())).toBe("saved");
    stop();
  });

  it("still tries again on time when the computer's clock is set back", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => status(503);
    draft.type("One");
    await wait(2_000);
    vi.setSystemTime(Date.now() - 3_600_000);
    draft.type("One two");
    await wait(2_000);
    expect(saves).toHaveLength(2);
  });

  it.each([
    ["NUL", "My\0 answer"],
    ["half an emoji", "My answer \uD83D"],
  ])("counts text with %s as saved, though the server repairs it", async (_, text) => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    draft.type(text);
    await wait(60_000);
    expect(saves).toHaveLength(1);
    expect(saveStatus(draft.read())).toBe("saved");
    expect(draft.read().text).toBe(text);
  });
});

describe("which text opens", () => {
  it("is the kept one when Back brings an old page", async () => {
    const stored = { draft: "", revision: 0 };
    keeper.openDraft(A, stored, time).type("Written since");
    await wait(2_000);
    const again = keeper.openDraft(A, stored, time);
    expect(again.read()).toMatchObject({ text: "Written since", revision: 1 });
    again.type("Written since, and more");
    await wait(2_000);
    expect(saves.at(-1)).toMatchObject({ draft: "Written since, and more", revision: 1 });
  });

  it("is the page's when another device has saved since", async () => {
    keeper.openDraft(A, { draft: "Here", revision: 1 }, time);
    const newer = { draft: "On the phone", revision: 2 };
    expect(keeper.openDraft(A, newer, time).read()).toMatchObject({
      text: "On the phone",
      revision: 2,
    });
  });

  it("is never replaced while it is unsaved", () => {
    keeper.openDraft(A, { draft: "", revision: 0 }, time).type("Only here");
    expect(keeper.openDraft(A, { draft: "Other", revision: 5 }, time).read()).toMatchObject({
      text: "Only here",
      revision: 0,
    });
  });

  it("keeps each attempt's own", () => {
    keeper.openDraft(A, { draft: "First", revision: 1 }, time);
    expect(keeper.openDraft(B, { draft: "Second", revision: 1 }, time).read().text).toBe("Second");
  });

  it("is never kept on the server, which learners share", () => {
    vi.stubGlobal("window", undefined);
    const first = keeper.openDraft(A, { draft: "Private", revision: 3 }, time);
    const second = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    expect(second).not.toBe(first);
    expect(second.read().text).toBe("");
  });
});

describe("leaving", () => {
  it("saves at once when the editor goes, and the newest text after a save in progress", async () => {
    let answerFirst = () => {};
    respond = (save) => new Promise((resolve) => (answerFirst = () => resolve(ok(save))));
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = draft.visit(() => {});
    draft.type("One");
    writingTime = 5;
    leave();
    expect(saves).toHaveLength(1);
    // Back at once, some more typing, and away again.
    const leaveAgain = keeper.openDraft(A, { draft: "", revision: 0 }, time).visit(() => {});
    draft.type("One two");
    leaveAgain();
    respond = ok;
    // The newest text goes with the time when it goes, after the answer.
    writingTime = 9;
    answerFirst();
    await wait(0);
    expect(
      saves.map(({ draft, revision, elapsedSeconds }) => [draft, revision, elapsedSeconds]),
    ).toEqual([
      ["One", 0, 5],
      ["One two", 1, 9],
    ]);
  });

  it("saves when the tab is hidden or closed, but only while the editor is there", () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => new Promise(() => {});
    const leave = draft.visit(() => {});
    draft.type("One");
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(saves).toHaveLength(1);

    const other = keeper.openDraft(B, { draft: "", revision: 0 }, time);
    const leaveOther = other.visit(() => {});
    other.type("Two");
    window.dispatchEvent(new Event("pagehide"));
    expect(saves).toHaveLength(2);
    leave();
    leaveOther();
  });

  it.each([
    ["the connection returns", () => window.dispatchEvent(new Event("online"))],
    ["the learner comes back to the window", () => window.dispatchEvent(new Event("focus"))],
    ["the tab is shown again", () => page.dispatchEvent(new Event("visibilitychange"))],
  ])("tries a failed save again when %s", async (_, happen) => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = draft.visit(() => {});
    respond = () => status(401);
    draft.type("One");
    await wait(60_000);
    expect(saves).toHaveLength(1);
    respond = ok;
    happen();
    await wait(0);
    expect(saves).toHaveLength(2);
    expect(saveStatus(draft.read())).toBe("saved");
    leave();
  });

  it("tries a failed save again when the attempt is opened again", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => status(401);
    draft.type("One");
    await wait(60_000);
    expect(saves).toHaveLength(1);
    keeper.openDraft(A, { draft: "", revision: 0 }, time).visit(() => {});
    expect(saves).toHaveLength(2);
  });

  it("stops listening once the editor has gone", async () => {
    respond = () => status(503);
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = draft.visit(() => {});
    draft.type("One");
    leave();
    await wait(0);
    expect(saves).toHaveLength(1);
    for (const name of ["pagehide", "online", "focus"]) window.dispatchEvent(new Event(name));
    for (const state of ["hidden", "visible"]) {
      page.visibilityState = state;
      page.dispatchEvent(new Event("visibilitychange"));
    }
    expect(saves).toHaveLength(1);
  });

  it("makes the browser ask only while something is unsaved, and saves meanwhile", async () => {
    const draft = keeper.openDraft(A, { draft: "Stored", revision: 1 }, time);
    expect(asksBeforeClosing()).toBe(false);
    draft.type("Stored, and more");
    expect(asksBeforeClosing()).toBe(true);
    expect(saves).toHaveLength(1);
    expect(asksBeforeClosing()).toBe(true); // still on its way
    await wait(0);
    expect(asksBeforeClosing()).toBe(false);
  });

  it("makes the browser ask about a draft left unsaved on another page of Lexora", async () => {
    respond = () => status(503);
    const left = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = left.visit(() => {});
    left.type("One");
    leave();
    await wait(100);
    keeper.openDraft(B, { draft: "", revision: 0 }, time);
    expect(asksBeforeClosing()).toBe(true);
  });
});

describe("refreshing the other pages", () => {
  it("happens once after leaving, when the last save is in", async () => {
    const refresh = vi.fn();
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = draft.visit(refresh);
    draft.type("One");
    await wait(60_000);
    expect(saves).toHaveLength(1);
    expect(refresh).not.toHaveBeenCalled(); // never while the editor is open
    draft.type("One two");
    leave();
    await Promise.resolve();
    expect(refresh).not.toHaveBeenCalled(); // not before the save is in
    await wait(0);
    expect(refresh).toHaveBeenCalledOnce();

    // Nothing new: opening it again and leaving needs none.
    draft.visit(refresh)();
    await wait(5_000);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("also happens when everything was saved before leaving", async () => {
    const refresh = vi.fn();
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = draft.visit(refresh);
    draft.type("One");
    await wait(60_000);
    leave();
    await wait(0);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("waits when one editor replaces another", async () => {
    const refresh = vi.fn();
    const first = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leaveFirst = first.visit(refresh);
    first.type("One");
    await wait(2_000);
    // React removes the old editor and adds the new one in one go.
    leaveFirst();
    const leaveSecond = keeper.openDraft(B, { draft: "", revision: 0 }, time).visit(refresh);
    await wait(1_000);
    expect(refresh).not.toHaveBeenCalled();
    leaveSecond();
    await wait(0);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("doesn't happen while any draft is unsaved, or offline", async () => {
    const refresh = vi.fn();
    const failing = keeper.openDraft(B, { draft: "", revision: 0 }, time);
    respond = () => status(404);
    failing.type("Can't be saved");
    await wait(2_000);

    respond = ok;
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = draft.visit(refresh);
    draft.type("One");
    leave();
    await wait(100);
    expect(saves).toHaveLength(2);
    expect(refresh).not.toHaveBeenCalled();

    failing.retry();
    online(false);
    await wait(0);
    expect(saveStatus(failing.read())).toBe("saved");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("doesn't happen long after leaving, when it could restart a Practice session", async () => {
    const refresh = vi.fn();
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => status(503);
    const leave = draft.visit(refresh);
    draft.type("One");
    leave();
    await wait(3_000); // the second try, after 2 seconds, fails too
    respond = ok;
    await wait(10_000);
    expect(saveStatus(draft.read())).toBe("saved");
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("refreshing after a self-assessment is saved (P10.7b)", () => {
  it("happens at once when no editor is on the page", () => {
    const refresh = vi.fn();
    keeper.refreshAfterChange(refresh);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("waits until the learner leaves the editor, then happens once", async () => {
    const refresh = vi.fn();
    const later = vi.fn();
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const leave = draft.visit(refresh);
    keeper.refreshAfterChange(later);
    await wait(10_000);
    expect(refresh).not.toHaveBeenCalled();
    expect(later).not.toHaveBeenCalled();
    leave();
    await wait(0);
    // The editor's own refresh: the same router's.
    expect(refresh).toHaveBeenCalledOnce();
    expect(later).not.toHaveBeenCalled();
  });

  it("doesn't happen while any draft is unsaved, or offline", async () => {
    const refresh = vi.fn();
    const failing = keeper.openDraft(B, { draft: "", revision: 0 }, time);
    respond = () => status(404);
    failing.type("Can't be saved");
    await wait(2_000);
    keeper.refreshAfterChange(refresh);
    expect(refresh).not.toHaveBeenCalled();

    vi.resetModules();
    keeper = await import("@/features/writing/draft-keeper");
    online(false);
    keeper.refreshAfterChange(refresh);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("waiting until the text is saved (P10.9b)", () => {
  it("answers at once when nothing is unsaved, and sends nothing", async () => {
    const draft = keeper.openDraft(A, { draft: "Stored", revision: 1 }, time);
    expect(await draft.whenSaved(15_000)).toBe("saved");
    expect(saves).toEqual([]);
  });

  it("saves unsaved text now rather than after the pause", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    draft.type("One");
    expect(await draft.whenSaved(15_000)).toBe("saved");
    expect(saves.map(({ draft, revision }) => [draft, revision])).toEqual([["One", 0]]);
  });

  it("waits for a save in progress and for the text typed during it", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    let release = () => {};
    respond = (save) =>
      new Promise((resolve) => {
        release = () => resolve(ok(save));
      });
    draft.type("One");
    await wait(2_000);
    draft.type("One two");
    const answered = vi.fn();
    const waiting = draft.whenSaved(15_000).then(answered);
    await wait(5_000);
    expect(answered).not.toHaveBeenCalled();
    respond = ok;
    release();
    await waiting;
    expect(answered).toHaveBeenCalledWith("saved");
    expect(saves.map(({ draft, revision }) => [draft, revision])).toEqual([
      ["One", 0],
      ["One two", 1],
    ]);
    expect(draft.read().saved).toBe("One two");
  });

  it("names the problem when the save fails, and keeps the text", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => status(503);
    draft.type("One");
    expect(await draft.whenSaved(15_000)).toBe("unavailable");
    expect(draft.read().text).toBe("One");
  });

  it("tries again after signing in, but never after a conflict", async () => {
    const signedOut = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    respond = () => status(401);
    signedOut.type("One");
    expect(await signedOut.whenSaved(15_000)).toBe("signed_out");
    respond = ok;
    expect(await signedOut.whenSaved(15_000)).toBe("saved");

    const conflict = keeper.openDraft(B, { draft: "", revision: 0 }, time);
    respond = () => status(409, { error: "stale_revision", revision: 3 });
    conflict.type("Two");
    expect(await conflict.whenSaved(15_000)).toBe("conflict");
    const sent = saves.length;
    expect(await conflict.whenSaved(15_000)).toBe("conflict");
    expect(saves).toHaveLength(sent);
  });

  it("gives up after the time it was given, also when the draft is forgotten meanwhile", async () => {
    respond = () => new Promise(() => {});
    for (const forget of [false, true]) {
      const draft = keeper.openDraft(forget ? B : A, { draft: "", revision: 0 }, time);
      draft.type("One");
      const waiting = draft.whenSaved(3_000);
      if (forget) keeper.forgetDraft(B);
      await wait(3_000);
      expect(await waiting).toBe("timeout");
    }
  });
});

describe("forgetting a deleted attempt (P9.9b)", () => {
  it("sends nothing more, tells nobody and lets the tab close", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const listener = vi.fn();
    draft.subscribe(listener);
    draft.type("One");
    expect(asksBeforeClosing()).toBe(true);
    // The browser's question saves at once: let that answer come, then type again.
    await wait(0);
    draft.type("One two");
    const told = listener.mock.calls.length;
    const sent = saves.length;
    keeper.forgetDraft(A);
    expect(vi.getTimerCount()).toBe(0);
    expect(asksBeforeClosing()).toBe(false);
    await wait(60_000);
    draft.type("One two three");
    draft.flush();
    draft.retry();
    await wait(60_000);
    expect(saves).toHaveLength(sent);
    expect(listener).toHaveBeenCalledTimes(told);
  });

  it.each([200, 503, 404])("ignores the answer of a save on its way, here %i", async (code) => {
    let answer = () => {};
    respond = (save) =>
      new Promise((resolve) => (answer = () => resolve(code === 200 ? ok(save) : status(code))));
    const refresh = vi.fn();
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    const listener = vi.fn();
    draft.subscribe(listener);
    const leave = draft.visit(refresh);
    draft.type("One");
    leave();
    expect(saves).toHaveLength(1);
    keeper.forgetDraft(A);
    const told = listener.mock.calls.length;
    answer();
    await wait(60_000);
    expect(saves).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(told);
    expect(refresh).not.toHaveBeenCalled();
    expect(asksBeforeClosing()).toBe(false);
    // Nor does it count as a save that landed when another editor is left.
    keeper.openDraft(B, { draft: "", revision: 0 }, time).visit(refresh)();
    await wait(0);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("forgets only that attempt", async () => {
    respond = () => status(503);
    keeper.openDraft(A, { draft: "", revision: 0 }, time).type("One");
    keeper.openDraft(B, { draft: "", revision: 0 }, time).type("Two");
    await wait(2_000);
    keeper.forgetDraft(A);
    expect(asksBeforeClosing()).toBe(true); // B is still unsaved
    const sentFor = (id: string) => saves.filter((save) => save.id === id).length;
    const [a, b] = [sentFor(A), sentFor(B)];
    await wait(60_000);
    expect(sentFor(A)).toBe(a);
    expect(sentFor(B)).toBeGreaterThan(b);
    keeper.forgetDraft(B);
    expect(asksBeforeClosing()).toBe(false);
  });

  it("opens the attempt again from the page, and keeps the others", async () => {
    respond = () => status(503);
    const forgotten = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    forgotten.type("Unsaved");
    const other = keeper.openDraft(B, { draft: "Kept", revision: 1 }, time);
    await wait(2_000);
    keeper.forgetDraft(A);
    const reopened = keeper.openDraft(A, { draft: "From the page", revision: 3 }, time);
    expect(reopened).not.toBe(forgotten);
    expect(reopened.read().text).toBe("From the page");
    expect(reopened.read().revision).toBe(3);
    expect(keeper.openDraft(B, { draft: "", revision: 0 }, time)).toBe(other);
  });

  it("does nothing for an attempt this tab doesn't keep", () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 }, time);
    draft.type("One");
    keeper.forgetDraft(B);
    expect(keeper.openDraft(A, { draft: "", revision: 0 }, time)).toBe(draft);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("does nothing on the server, where nothing is kept", () => {
    vi.stubGlobal("window", undefined);
    keeper.openDraft(A, { draft: "Private", revision: 3 }, time);
    expect(() => keeper.forgetDraft(A)).not.toThrow();
  });
});
