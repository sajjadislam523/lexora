"use client";

import { PageFailed } from "@/components/lexora/page-failed";
import { ThemeSync } from "@/components/site/theme-sync";

import "./globals.css";

/** When the root layout fails, this replaces it, so it brings its own document (P13.4). */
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
