import { daysAgo } from "@/learning/days-ago";
import type { SpeakingAttemptSummary } from "@/server/repositories/speaking-attempts";

import { durationText, partLabel } from "./question-library";

/** An attempt's address, and the words its row uses. Pure: the caller passes the time. */

export const attemptHref = (id: string) => `/speaking/attempts/${id}`;

/** "1 minute 20 seconds recorded", or "No recording". */
export const recordingText = (durationSeconds: number) =>
  durationSeconds > 0 ? `${durationText(durationSeconds)} recorded` : "No recording";

/** The dashboard's one line: "Part 2 · 1 minute 20 seconds recorded · Saved 3 days ago". */
export function recentAttemptDetails(
  attempt: Pick<SpeakingAttemptSummary, "part" | "durationSeconds" | "updatedAt">,
  now: Date,
) {
  return [
    [
      partLabel(attempt.part),
      recordingText(attempt.durationSeconds),
      `Saved ${daysAgo(attempt.updatedAt, now)}`,
    ].join(" · "),
  ];
}
