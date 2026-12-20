/**
 * When the editor saves a draft, and what it does with each answer (P9.6b). Pure: no React, timers,
 * clock or network. Times arrive in events, in milliseconds. `draft-keeper.ts` runs it.
 *
 * Two rules keep text safe:
 * - One save at a time, each based on the revision the last one returned.
 * - Only a "saved" answer ends a save. After any other, the next request repeats the same text and
 *   revision, because the first may have reached the server. Newer text on the old revision would
 *   then be refused as if another tab had changed the attempt.
 */

/** How long typing must pause before a save. */
export const SAVE_PAUSE_MS = 2_000;
/** The longest a change waits while typing never pauses. */
export const SAVE_MAX_WAIT_MS = 10_000;
/** The waits before each new try while saves fail. The last one repeats. */
export const RETRY_WAITS_MS = [2_000, 5_000, 15_000, 30_000] as const;

export type SaveProblem =
  // These try again by themselves.
  | "unavailable"
  | "offline"
  | "rate_limited"
  // These don't. After the last two, nothing more is sent.
  | "signed_out"
  | "not_found"
  | "refused"
  | "conflict"
  | "finished";

export type SaveOutcome =
  | { kind: "saved"; revision: number }
  | { kind: "rate_limited"; retryAfterMs: number }
  | { kind: Exclude<SaveProblem, "rate_limited"> };

export type SaveRequest = { draft: string; revision: number };

export type Autosave = {
  /** What the editor holds now. */
  text: string;
  /**
   * The last text known to be saved, as this tab sent it. The server repairs characters it can't
   * store, so comparing with its copy could leave a saved draft looking unsaved.
   */
  saved: string;
  /** The revision of `saved`. */
  revision: number;
  /** The text of a save that hasn't been confirmed. The next request repeats it. */
  sent: string | null;
  inFlight: boolean;
  /** Since when the editor has held text that no request carries. */
  changedAt: number | null;
  /** When to save next. Never set during a save. */
  dueAt: number | null;
  /** The learner is leaving, so newer text goes straight after the save in progress. */
  hurry: boolean;
  /** How many saves in a row got no useful answer. */
  failures: number;
  problem: SaveProblem | null;
  /** A save has worked again after a problem. */
  recovered: boolean;
};

export type AutosaveEvent =
  | { type: "typed"; text: string; at: number }
  /** `dueAt` has come. */
  | { type: "due" }
  /** The learner is leaving the page, the tab or the field. */
  | { type: "flush" }
  /** The learner asked to try again, or came back. */
  | { type: "retry" }
  | { type: "answered"; outcome: SaveOutcome; at: number };

/** The next state, and the save to send now, if any. */
export type AutosaveStep = { state: Autosave; send?: SaveRequest };

export function openAutosave(draft: string, revision: number): Autosave {
  return {
    text: draft,
    saved: draft,
    revision,
    sent: null,
    inFlight: false,
    changedAt: null,
    dueAt: null,
    hurry: false,
    failures: 0,
    problem: null,
    recovered: false,
  };
}

/**
 * Whether closing the page could lose something. A save without an answer counts even when the
 * learner has undone the change since: the server may hold the text they took back.
 */
export function hasUnsaved(state: Autosave) {
  return state.text !== state.saved || state.sent !== null;
}

export type SaveStatus = SaveProblem | "saving" | "unsaved" | "new" | "saved";

/** The one thing to show. A problem stays until a save works, also while it is tried again. */
export function saveStatus(state: Autosave): SaveStatus {
  if (state.problem) return state.problem;
  if (state.inFlight) return "saving";
  if (hasUnsaved(state)) return "unsaved";
  return state.revision === 0 ? "new" : "saved";
}

export function step(state: Autosave, event: AutosaveEvent): AutosaveStep {
  switch (event.type) {
    case "typed":
      return { state: typed(state, event.text, event.at) };
    case "due":
      // Not compared with the clock: a timer can fire slightly early, and nothing would set another.
      return state.dueAt === null ? { state } : start(state);
    case "flush":
      return flush(state);
    case "retry":
      return canRetry(state) ? start(state) : { state };
    case "answered":
      return answered(state, event.outcome, event.at);
  }
}

function typed(state: Autosave, text: string, at: number): Autosave {
  if (text === state.text) return state;
  // Back to what is saved, or on its way: there is nothing new to send.
  const isNew = text !== (state.sent ?? state.saved);
  const next = { ...state, text, changedAt: isNew ? (state.changedAt ?? at) : null };
  // A save in progress, or the wait after a failed one, decides when the next goes.
  return state.inFlight || state.problem ? next : { ...next, dueAt: nextDue(next, at) };
}

/** After a pause, but never later than the longest wait. */
function nextDue({ changedAt }: Autosave, at: number) {
  return changedAt === null ? null : Math.min(at + SAVE_PAUSE_MS, changedAt + SAVE_MAX_WAIT_MS);
}

function start(state: Autosave): AutosaveStep {
  const draft = state.sent ?? state.text;
  const isNewest = draft === state.text;
  return {
    state: {
      ...state,
      sent: draft,
      inFlight: true,
      dueAt: null,
      changedAt: isNewest ? null : state.changedAt,
      hurry: state.hurry && !isNewest,
    },
    send: { draft, revision: state.revision },
  };
}

function flush(state: Autosave): AutosaveStep {
  if (!hasUnsaved(state)) return { state };
  if (state.inFlight) return { state: state.hurry ? state : { ...state, hurry: true } };
  const worthTrying =
    state.problem === null || state.problem === "unavailable" || state.problem === "offline";
  return worthTrying ? start({ ...state, hurry: true }) : { state };
}

/** Not while rate limited, which would be refused again, nor when the server's text has moved on. */
function canRetry({ inFlight, problem }: Autosave) {
  return (
    !inFlight &&
    problem !== null &&
    problem !== "rate_limited" &&
    problem !== "conflict" &&
    problem !== "finished"
  );
}

function answered(state: Autosave, outcome: SaveOutcome, at: number): AutosaveStep {
  if (state.sent === null) return { state };
  switch (outcome.kind) {
    case "saved": {
      const next: Autosave = {
        ...state,
        // What was sent, never what the editor holds by now.
        saved: state.sent,
        revision: outcome.revision,
        sent: null,
        inFlight: false,
        failures: 0,
        problem: null,
        recovered: state.recovered || state.problem !== null,
      };
      if (!hasUnsaved(next)) return { state: { ...next, changedAt: null, hurry: false } };
      return next.hurry ? start(next) : { state: { ...next, dueAt: nextDue(next, at) } };
    }
    case "unavailable":
    case "offline": {
      const wait = RETRY_WAITS_MS[Math.min(state.failures, RETRY_WAITS_MS.length - 1)]!;
      return {
        state: {
          ...state,
          inFlight: false,
          failures: state.failures + 1,
          problem: outcome.kind,
          dueAt: at + wait,
        },
      };
    }
    case "rate_limited":
      return {
        state: {
          ...state,
          inFlight: false,
          problem: outcome.kind,
          dueAt: at + outcome.retryAfterMs,
        },
      };
    default:
      return {
        state: { ...state, inFlight: false, problem: outcome.kind, dueAt: null, hurry: false },
      };
  }
}
