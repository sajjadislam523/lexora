"use client";

import { StartAttemptButton as StartButton } from "@/components/lexora/start-attempt-button";

import { startAttempt } from "./start-attempt";

/** Starts an attempt on a prompt and opens its page (P9.4). */
export function StartAttemptButton({
  promptId,
  ...props
}: Omit<React.ComponentProps<typeof StartButton>, "onStart"> & { promptId: string }) {
  return <StartButton {...props} onStart={() => startAttempt(promptId)} />;
}
