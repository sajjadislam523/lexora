"use client";

import { useSyncExternalStore } from "react";

import { DEVICE_DARK, THEME_KEY } from "./theme-script";

/**
 * The learner's theme (docs/DESIGN.md §3.9): match the device, light or dark. It is kept in this
 * browser, never in the account. `<html class="dark">` turns the dark tokens on; the script in
 * `theme-script.ts` sets it before the first paint and `applyTheme` keeps it right afterwards.
 */
export const THEME_CHOICES = ["device", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

const listeners = new Set<() => void>();
/** The choice made on this page, for a browser that refuses storage. It lasts until a reload. */
let unsaved: ThemeChoice | null = null;

export function parseThemeChoice(value: string | null): ThemeChoice {
  return value === "light" || value === "dark" ? value : "device";
}

export function resolveTheme(choice: ThemeChoice, deviceIsDark: boolean): "light" | "dark" {
  if (choice === "device") return deviceIsDark ? "dark" : "light";
  return choice;
}

export function readThemeChoice(): ThemeChoice {
  if (unsaved) return unsaved;
  try {
    return parseThemeChoice(window.localStorage.getItem(THEME_KEY));
  } catch {
    return "device";
  }
}

/** Puts the current choice on the page. */
export function applyTheme() {
  const theme = resolveTheme(readThemeChoice(), window.matchMedia(DEVICE_DARK).matches);
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export function chooseTheme(choice: ThemeChoice) {
  try {
    if (choice === "device") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, choice);
    unsaved = null;
  } catch {
    unsaved = choice;
  }
  applyTheme();
  for (const listener of listeners) listener();
}

/** Follows the device's setting and choices made in other tabs. Returns how to stop. */
export function followTheme() {
  const device = window.matchMedia(DEVICE_DARK);
  const refresh = () => {
    applyTheme();
    for (const listener of listeners) listener();
  };
  const onStorage = (event: StorageEvent) => {
    // A null key means that all storage was cleared.
    if (event.key !== THEME_KEY && event.key !== null) return;
    unsaved = null;
    refresh();
  };
  applyTheme();
  device.addEventListener("change", applyTheme);
  window.addEventListener("storage", onStorage);
  // A page brought back by the Back button was asleep and may have missed a change.
  window.addEventListener("pageshow", refresh);
  return () => {
    device.removeEventListener("change", applyTheme);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", refresh);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The learner's choice ("device" while rendering on the server). */
export function useThemeChoice() {
  return useSyncExternalStore(subscribe, readThemeChoice, () => "device" as const);
}
