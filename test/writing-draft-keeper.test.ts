import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveStatus } from "@/writing/autosave";

/**
 * The drafts kept in one tab: what opens, when requests go, what survives leaving the editor, and
 * when other pages are refreshed. A tab is a fresh copy of the module with its own `window`.
 */
const A = "0f8fad5b-d9cb-469f-a165-70867728950e";
const B = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

type Save = { id: string; draft: string; revision: number };
let keeper: typeof import("@/features/writing/draft-keeper");
let page: EventTarget & { visibilityState: string };
let saves: Save[];
/** Answers each save. By default the server accepts it. */
let respond: (save: Save) => Response | Promise<Response>;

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
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", page);
  online(true);
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (url, init) => {
      const { draft, revision } = JSON.parse(init!.body as string) as Save;
      const save = { id: String(url).split("/").at(-1)!, draft, revision };
      saves.push(save);
      return respond(save);
    }),
  );
  vi.resetModules();
  keeper = await import("@/features/writing/draft-keeper");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("saving while writing", () => {
  it("saves 2 seconds after the last key, and tells the editor", async () => {
    const draft = keeper.openDraft(A, { draft: "Stored", revision: 4 });
    const seen: string[] = [];
    const stop = draft.subscribe(() => seen.push(saveStatus(draft.read())));
    draft.type("Stored.");
    await wait(1_500);
    draft.type("Stored. More");
    await wait(1_999);
    expect(saves).toEqual([]);
    await wait(1);
    expect(saves).toEqual([{ id: A, draft: "Stored. More", revision: 4 }]);
    expect(seen).toEqual(["unsaved", "unsaved", "saving", "saved"]);
    expect(draft.read()).toBe(draft.read());
    stop();
    draft.type("Stored.");
    expect(seen).toHaveLength(4);
  });

  it("tries again after a failure, then sends the newest text", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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

  it("still tries again on time when the computer's clock is set back", async () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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
    keeper.openDraft(A, stored).type("Written since");
    await wait(2_000);
    const again = keeper.openDraft(A, stored);
    expect(again.read()).toMatchObject({ text: "Written since", revision: 1 });
    again.type("Written since, and more");
    await wait(2_000);
    expect(saves.at(-1)).toMatchObject({ draft: "Written since, and more", revision: 1 });
  });

  it("is the page's when another device has saved since", async () => {
    keeper.openDraft(A, { draft: "Here", revision: 1 });
    const newer = { draft: "On the phone", revision: 2 };
    expect(keeper.openDraft(A, newer).read()).toMatchObject({ text: "On the phone", revision: 2 });
  });

  it("is never replaced while it is unsaved", () => {
    keeper.openDraft(A, { draft: "", revision: 0 }).type("Only here");
    expect(keeper.openDraft(A, { draft: "Other", revision: 5 }).read()).toMatchObject({
      text: "Only here",
      revision: 0,
    });
  });

  it("keeps each attempt's own", () => {
    keeper.openDraft(A, { draft: "First", revision: 1 });
    expect(keeper.openDraft(B, { draft: "Second", revision: 1 }).read().text).toBe("Second");
  });

  it("is never kept on the server, which learners share", () => {
    vi.stubGlobal("window", undefined);
    const first = keeper.openDraft(A, { draft: "Private", revision: 3 });
    const second = keeper.openDraft(A, { draft: "", revision: 0 });
    expect(second).not.toBe(first);
    expect(second.read().text).toBe("");
  });
});

describe("leaving", () => {
  it("saves at once when the editor goes, and the newest text after a save in progress", async () => {
    let answerFirst = () => {};
    respond = (save) => new Promise((resolve) => (answerFirst = () => resolve(ok(save))));
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
    const leave = draft.visit(() => {});
    draft.type("One");
    leave();
    expect(saves).toHaveLength(1);
    // Back at once, some more typing, and away again.
    const leaveAgain = keeper.openDraft(A, { draft: "", revision: 0 }).visit(() => {});
    draft.type("One two");
    leaveAgain();
    respond = ok;
    answerFirst();
    await wait(0);
    expect(saves.map(({ draft, revision }) => [draft, revision])).toEqual([
      ["One", 0],
      ["One two", 1],
    ]);
  });

  it("saves when the tab is hidden or closed, but only while the editor is there", () => {
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
    respond = () => new Promise(() => {});
    const leave = draft.visit(() => {});
    draft.type("One");
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(saves).toHaveLength(1);

    const other = keeper.openDraft(B, { draft: "", revision: 0 });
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
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
    respond = () => status(401);
    draft.type("One");
    await wait(60_000);
    expect(saves).toHaveLength(1);
    keeper.openDraft(A, { draft: "", revision: 0 }).visit(() => {});
    expect(saves).toHaveLength(2);
  });

  it("stops listening once the editor has gone", async () => {
    respond = () => status(503);
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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
    const draft = keeper.openDraft(A, { draft: "Stored", revision: 1 });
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
    const left = keeper.openDraft(A, { draft: "", revision: 0 });
    const leave = left.visit(() => {});
    left.type("One");
    leave();
    await wait(100);
    keeper.openDraft(B, { draft: "", revision: 0 });
    expect(asksBeforeClosing()).toBe(true);
  });
});

describe("refreshing the other pages", () => {
  it("happens once after leaving, when the last save is in", async () => {
    const refresh = vi.fn();
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
    const leave = draft.visit(refresh);
    draft.type("One");
    await wait(60_000);
    leave();
    await wait(0);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("waits when one editor replaces another", async () => {
    const refresh = vi.fn();
    const first = keeper.openDraft(A, { draft: "", revision: 0 });
    const leaveFirst = first.visit(refresh);
    first.type("One");
    await wait(2_000);
    // React removes the old editor and adds the new one in one go.
    leaveFirst();
    const leaveSecond = keeper.openDraft(B, { draft: "", revision: 0 }).visit(refresh);
    await wait(1_000);
    expect(refresh).not.toHaveBeenCalled();
    leaveSecond();
    await wait(0);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("doesn't happen while any draft is unsaved, or offline", async () => {
    const refresh = vi.fn();
    const failing = keeper.openDraft(B, { draft: "", revision: 0 });
    respond = () => status(404);
    failing.type("Can't be saved");
    await wait(2_000);

    respond = ok;
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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
    const draft = keeper.openDraft(A, { draft: "", revision: 0 });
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
