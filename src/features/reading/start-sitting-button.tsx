"use client";

import { StartAttemptButton as StartButton } from "@/components/lexora/start-attempt-button";

import { startSitting } from "./attempt-requests";
import { testHref } from "./attempt-presentation";

/** Starts a full practice, and its clock (P35.3). */
export function StartSittingButton({ testId }: { testId: string }) {
  return (
    <StartButton
      label="Start the 60 minutes"
      returnTo={testHref(testId)}
      onStart={() => startSitting(testId)}
    />
  );
}
