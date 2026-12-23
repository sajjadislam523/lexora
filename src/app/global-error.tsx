"use client";

import { PageFailed } from "@/components/lexora/page-failed";
import { ThemeSync } from "@/components/site/theme-sync";

import "./globals.css";

/**
 * When the root layout fails, this replaces it, so it brings its own document (P13.4). Only the
 * browser renders it, and a script that React adds there never runs, so it has none for the theme:
 * the document it takes over has already run `ThemeScript`'s, unless the layout failed on the server
 * before reaching it, and `ThemeSync` puts the theme back before the next paint.
 */
export default function GlobalError() {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <title>Lexora isn’t available</title>
        <ThemeSync />
        <PageFailed />
      </body>
    </html>
  );
}
