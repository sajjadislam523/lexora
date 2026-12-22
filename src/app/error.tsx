"use client";

import { PageFailed } from "@/components/lexora/page-failed";

/**
 * When a layout itself fails, such as the signed-in one while the session can't be read (P13.4).
 * Errors in a page are caught nearer to it, inside the shell.
 */
export default function RootError() {
  return <PageFailed />;
}
