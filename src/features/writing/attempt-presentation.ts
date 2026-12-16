import { DAY_MS } from "@/learning/scheduler";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";

/** An attempt's address, and the words its row shows. Pure: the caller passes the time. */

export const attemptHref = (id: string) => `/writing/attempts/${id}`;

const TASK_LABELS: Record<WritingAttemptSummary["taskType"], string> = {
  task_1: "Task 1",
  task_2: "Task 2",
};

export const taskLabel = (taskType: WritingAttemptSummary["taskType"]) => TASK_LABELS[taskType];

/** "1 word", "1,200 words". */
export const wordTotal = (count: number) =>
  `${count.toLocaleString("en-GB")} ${count === 1 ? "word" : "words"}`;

/** The same for a list of attempts, or "Nothing written yet". */
export const wordsText = (wordCount: number) =>
  wordCount === 0 ? "Nothing written yet" : wordTotal(wordCount);

/** Never "Draft": that word marks unpublished content (DraftBadge). */
export function attemptStatusLabel(status: WritingAttemptSummary["status"]) {
  return status === "completed" ? "Completed" : "In progress";
}

/**
 * "Edited 3 days ago", or "Completed 3 days ago" for a finished attempt. Whole elapsed days, no
 * timezones, as the next review is worded (src/learning/status.ts). The database writes the time
 * and the app reads the clock, so a time slightly ahead counts as now.
 */
export function activityText(
  attempt: Pick<WritingAttemptSummary, "status" | "completedAt" | "updatedAt">,
  now: Date,
) {
  const completedAt = attempt.status === "completed" ? attempt.completedAt : null;
  const elapsed = now.getTime() - (completedAt ?? attempt.updatedAt).getTime();
  const days = Math.max(0, Math.floor(elapsed / DAY_MS));
  const when = days === 0 ? "less than a day ago" : `${days} ${days === 1 ? "day" : "days"} ago`;
  return `${completedAt ? "Completed" : "Edited"} ${when}`;
}
