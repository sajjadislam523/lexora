"use client";

import { PageFailed } from "@/components/lexora/page-failed";

import "./globals.css";

/** When the root layout fails, this replaces it, so it brings its own document (P13.4). */
export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <title>Lexora isn’t available</title>
        <PageFailed />
      </body>
    </html>
  );
}
