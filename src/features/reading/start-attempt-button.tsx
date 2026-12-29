"use client";

import { StartAttemptButton as StartButton } from "@/components/lexora/start-attempt-button";

import { startAttempt } from "./attempt-requests";

/** Starts an attempt on a passage and opens its page (P31.3). */
export function StartAttemptButton({
  passageId,
  ...props
}: Omit<React.ComponentProps<typeof StartButton>, "onStart"> & { passageId: string }) {
  return <StartButton {...props} onStart={() => startAttempt(passageId)} />;
}
