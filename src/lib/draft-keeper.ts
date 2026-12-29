import {
  hasUnsaved,
  openAutosave,
  settled,
  step,
  type Autosave,
  type AutosaveEvent,
  type SaveOutcome,
  type SaveProblem,
  type SaveRequest,
} from "@/writing/autosave";

/** Sends one save and says what came of it. Never throws. */
export type SaveDraft = (id: string, request: SaveRequest) => Promise<SaveOutcome>;

/**
 * Keeps each draft opened in this tab, and saves it (P9.6b): a Writing answer, or a Reading
 * attempt's answers as one text (P31.3). `autosave.ts` decides; this runs it with timers and
 * requests. All drafts are kept in one place, so a page is never refreshed while either lab has
 * something unsaved.
 *
 * A draft outlives its editor, until the page is loaded again. So a link clicked right after typing
 * loses nothing, and neither does leaving during a save. Next shows a visited page again on Back as
 * it was first read, with an old draft and revision: the editor takes the kept ones instead.
 *
 * Each save carries the attempt's writing time (P9.8c), read when the save goes. The editor hands in
 * a reader, so this module never knows about the timer. Time alone never saves, also when the
 * learner leaves.
 *
 * A deleted attempt's draft is forgotten (P9.9b): nothing more is sent for it.
 */
export type DraftKeeper = {
  subscribe(listener: () => void): () => void;
  /** The same object until something changes. */
  read(): Autosave;
  type(text: string): void;
  /** Saves now: the learner is leaving. */
  flush(): void;
  /** Tries again after a problem. */
  retry(): void;
  /**
   * Saves now, and answers once nothing is unsaved (P10.9b): `saved`, the problem that stopped the
   * save, or `timeout` when neither came within `withinMs`. A problem from before is tried again
   * first, where that can help.
   */
  whenSaved(withinMs: number): Promise<SettledDraft>;
  /**
   * The editor is on the page. Call the result when it goes. `refresh` drops the pages Next
   * remembers, so that others show the new word count.
   */
  visit(refresh: () => void): () => void;
};

export type SettledDraft = "saved" | "timeout" | SaveProblem;

/** How long after leaving the editor a refresh is still safe. */
const REFRESH_WITHIN_MS = 3_000;

/** A clock that only moves forward, as timers do. The computer's own can be set back. */
const now = () => performance.now();

const keepers = new Map<string, { keeper: DraftKeeper; forget(): void }>();
/** How many editors are on the page: one, or none. */
let editors = 0;
let leftAt = 0;
/** A save has landed since the last refresh. */
let landed = false;
let refreshPages = () => {};

/**
 * The attempt's draft: the kept one, unless the page brought a newer one and nothing is unsaved.
 * No editor can still hold a replaced one, because Next removes a page's editor when it leaves the
 * page. It would keep it if `cacheComponents` were turned on.
 *
 * `save` sends a draft to its lab's endpoint. `elapsedSeconds` reads the attempt's writing time. A kept draft keeps the reader it was first
 * opened with: the attempt's own timer, which this tab keeps as long as the draft.
 */
export function openDraft(
  id: string,
  stored: { draft: string; revision: number },
  save: SaveDraft,
  elapsedSeconds: () => number,
): DraftKeeper {
  // The server's modules are shared between learners, so a draft must never be kept there.
  if (typeof window === "undefined") return createKeeper(id, stored, save, elapsedSeconds).keeper;
  const kept = keepers.get(id)?.keeper;
  if (kept && (hasUnsaved(kept.read()) || kept.read().revision >= stored.revision)) return kept;
  const created = createKeeper(id, stored, save, elapsedSeconds);
  keepers.set(id, created);
  return created.keeper;
}

/** The draft this tab keeps for an attempt, if any: what the learner sees, saved or not (P10.5a). */
export function keptDraft(id: string): DraftKeeper | undefined {
  return keepers.get(id)?.keeper;
}

/**
 * Forgets the draft of an attempt that was deleted (P9.9b) or finished (P10.9b). Nothing more is sent for it, the answer
 * of a save already on its way changes nothing, and the browser stops asking about its text. Opening
 * the attempt again starts from the page. Does nothing when this tab keeps no draft for it, as on
 * the server.
 */
export function forgetDraft(id: string) {
  const kept = keepers.get(id);
  if (!kept) return;
  kept.forget();
  keepers.delete(id);
  warnWhileUnsaved();
}

function createKeeper(
  id: string,
  stored: { draft: string; revision: number },
  save: SaveDraft,
  elapsedSeconds: () => number,
): { keeper: DraftKeeper; forget(): void } {
  let state = openAutosave(stored.draft, stored.revision);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  /** The attempt was deleted or finished: the draft is inert. */
  let forgotten = false;

  function dispatch(event: AutosaveEvent) {
    if (forgotten) return;
    const next = step(state, event);
    if (next.state === state) return;
    state = next.state;
    clearTimeout(timer);
    if (next.send) {
      void send(next.send);
    } else if (state.dueAt !== null) {
      timer = setTimeout(
        () => dispatch({ type: "due", seconds: elapsedSeconds() }),
        state.dueAt - now(),
      );
    }
    warnWhileUnsaved();
    for (const listener of listeners) listener();
  }

  async function send(request: SaveRequest) {
    const outcome = await save(id, request);
    // Its answer is for an attempt that is gone: no retry, no listener, no refresh.
    if (forgotten) return;
    if (outcome.kind === "saved") landed = true;
    // Read after the answer, so text that follows goes with the time it goes at.
    dispatch({ type: "answered", outcome, at: now(), seconds: elapsedSeconds() });
    refreshOnceLeft();
  }

  const flush = () => dispatch({ type: "flush", seconds: elapsedSeconds() });
  const retry = () => dispatch({ type: "retry", seconds: elapsedSeconds() });

  const keeper: DraftKeeper = {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    read: () => state,
    type: (text) => dispatch({ type: "typed", text, at: now() }),
    flush,
    retry,
    whenSaved(withinMs) {
      flush();
      // A flush doesn't repeat a save refused for good; the learner may have signed in again since.
      retry();
      return new Promise((resolve) => {
        const answer = (result: SettledDraft) => {
          clearTimeout(limit);
          listeners.delete(check);
          resolve(result);
        };
        const check = () => {
          const result = settled(state);
          if (result !== "waiting") answer(result);
        };
        const limit = setTimeout(() => answer("timeout"), withinMs);
        listeners.add(check);
        check();
      });
    },
    visit(refresh) {
      refreshPages = refresh;
      editors += 1;
      // Coming back to a draft that couldn't be saved tries again.
      retry();
      // A phone may close a hidden tab without another event.
      const onVisibility = () => (document.visibilityState === "hidden" ? flush() : retry());
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("pagehide", flush);
      window.addEventListener("online", retry);
      window.addEventListener("focus", retry);
      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("pagehide", flush);
        window.removeEventListener("online", retry);
        window.removeEventListener("focus", retry);
        editors -= 1;
        leftAt = now();
        flush();
        // Not yet: when one editor replaces another, the new one arrives right after this.
        queueMicrotask(refreshOnceLeft);
      };
    },
  };

  function forget() {
    forgotten = true;
    clearTimeout(timer);
    listeners.clear();
  }

  return { keeper, forget };
}

/**
 * Something else was saved for an attempt (a self-assessment, P10.7b), so the pages Next remembers
 * are out of date. With no editor on the page and nothing unsaved, refreshes them now: the page
 * keeps what the learner sees, and Back shows the new list. With an editor open, the refresh waits
 * until the learner leaves it, as after a draft's save, because a refresh that fails reloads the
 * page and would lose unsaved text.
 */
export function refreshAfterChange(refresh: () => void) {
  landed = true;
  if (editors > 0 || anyUnsaved() || navigator.onLine === false) return;
  landed = false;
  refresh();
}

/**
 * Refreshes the other pages after the learner leaves the editor, or Back would show their old word
 * count. Next turns a failed refresh into a full page load, which would lose unsaved text, so it
 * never happens while an editor is open, text is unsaved or the browser is offline. And it restarts
 * a Practice session, so it never happens long after leaving.
 */
function refreshOnceLeft() {
  if (!landed || editors > 0 || anyUnsaved() || navigator.onLine === false) return;
  if (now() - leftAt > REFRESH_WITHIN_MS) return;
  landed = false;
  refreshPages();
}

function anyUnsaved() {
  return [...keepers.values()].some(({ keeper }) => hasUnsaved(keeper.read()));
}

/**
 * The browser asks before closing or reloading while any draft is unsaved, also from another page
 * of Lexora. The listener is there only then, because it keeps some browsers from remembering the
 * page. Adding it again does nothing.
 */
function warnWhileUnsaved() {
  if (anyUnsaved()) window.addEventListener("beforeunload", warn);
  else window.removeEventListener("beforeunload", warn);
}

function warn(event: Event) {
  // Usually saved by the time the learner answers the browser's question.
  for (const { keeper } of keepers.values()) keeper.flush();
  event.preventDefault();
}
