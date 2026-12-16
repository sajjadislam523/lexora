"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the editor lets the browser check and correct spelling. Off until the learner turns it
 * on, as in the exam. Their choice stays in this browser's localStorage: it is a preference, not
 * learner data, so it isn't stored with the account.
 */
const KEY = "lexora:spelling-help";
const listeners = new Set<() => void>();
/** The choice when storage refused it, so the button still works until the page is reloaded. */
let unstored: boolean | null = null;

export function setSpellingHelp(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
    unstored = null;
  } catch {
    unstored = on;
  }
  for (const listener of listeners) listener();
}

export function readSpellingHelp() {
  if (unstored !== null) return unstored;
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the choice. Without this, this one would switch at the next keystroke.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The learner's choice (always off while rendering on the server). */
export function useSpellingHelp() {
  return useSyncExternalStore(subscribe, readSpellingHelp, () => false);
}
