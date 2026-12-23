"use client";

import { useServerInsertedHTML } from "next/navigation";
import { useRef } from "react";

import { THEME_SCRIPT, THEME_STYLE } from "@/lib/theme-script";

/**
 * Puts the theme's script in the page's <head>, before anything is painted. It adds `dark` to
 * <html>, which React leaves alone when it hydrates, and `ThemeSync` keeps right after that.
 *
 * Inserted while the server renders, not written in the layout, so that it also reaches the empty
 * shell Next.js sends instead of the layout when a signed-in page isn't found or its render fails
 * (P17.3). It has to render before whatever fails, so it comes first in <body>.
 */
export function ThemeScript() {
  // The callback runs each time a part of the page is sent. The flag is per render, so per request.
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return (
      <>
        <style dangerouslySetInnerHTML={{ __html: THEME_STYLE }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </>
    );
  });
  return null;
}
