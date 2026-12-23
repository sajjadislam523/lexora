"use client";

import { useLayoutEffect } from "react";

import { followTheme } from "@/lib/theme";

/** Keeps the page's theme right after the first paint: see `lib/theme`. Renders nothing. */
export function ThemeSync() {
  useLayoutEffect(followTheme, []);
  return null;
}
