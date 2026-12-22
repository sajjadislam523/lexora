import { DAY_MS } from "@/learning/scheduler";
import type {
  LatestWritingAssessment,
  WritingAttemptSummary,
} from "@/server/repositories/writing-attempts";
import { CRITERIA, criterionGuide } from "@/writing/criteria";

/**
 * An attempt's address, and the words its row and its delete button (P9.9c) use. Pure: the caller
 * passes the time.
 */

export const attemptHref = (id: string) => `/writing/attempts/${id}`;

/** Every attempt the learner has started (P9.9a). */
export const HISTORY_HREF = "/writing/history";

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
 * "less than a day ago", "1 day ago", "3 days ago". Whole elapsed days, no timezones, as the next
 * review is worded (src/learning/status.ts). The database writes the time and the app reads the
 * clock, so a time slightly ahead counts as now.
 */
export function daysAgo(from: Date, now: Date) {
  const days = Math.max(0, Math.floor((now.getTime() - from.getTime()) / DAY_MS));
  return days === 0 ? "less than a day ago" : `${days} ${days === 1 ? "day" : "days"} ago`;
}

/** "Edited 3 days ago", or "Completed 3 days ago" for a finished attempt. */
export function activityText(
  attempt: Pick<WritingAttemptSummary, "status" | "completedAt" | "updatedAt">,
  now: Date,
) {
  const completedAt = attempt.status === "completed" ? attempt.completedAt : null;
  return `${completedAt ? "Completed" : "Edited"} ${daysAgo(completedAt ?? attempt.updatedAt, now)}`;
}

const count = (n: number, one: string) =>
  `${n.toLocaleString("en-GB")} ${n === 1 ? one : `${one}s`}`;

/**
 * How long the timer ran on the attempt (P9.8b): "Not timed", "Timed for less than a minute",
 * "Timed for 38 minutes", "Timed for 1 hour 5 minutes". Whole minutes, rounded down, so it never
 * claims time that didn't run.
 */
export function writingTimeText(seconds: number) {
  if (!(seconds > 0)) return "Not timed";
  const minutes = Math.floor(seconds / 60);
  if (minutes === 0) return "Timed for less than a minute";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `Timed for ${count(minutes, "minute")}`;
  return `Timed for ${count(hours, "hour")}${rest === 0 ? "" : ` ${count(rest, "minute")}`}`;
}

type AttemptDates = Pick<
  WritingAttemptSummary,
  "taskType" | "wordCount" | "status" | "completedAt" | "updatedAt"
>;

/** The dashboard's one line: "Task 1 · 250 words · Edited 3 days ago". */
export function recentAttemptDetails(attempt: AttemptDates, now: Date) {
  return [
    [taskLabel(attempt.taskType), wordsText(attempt.wordCount), activityText(attempt, now)].join(
      " · ",
    ),
  ];
}

/**
 * The learner's latest self-assessment of an attempt, in one line (P10.7c): "Your latest estimate,
 * 2 days ago: Task Response 6 · Coherence and Cohesion 7 · Lexical Resource 6 · Grammatical Range and
 * Accuracy 7". The task's own criterion names, in form order, and no average: each rating is the
 * learner's own estimate on one criterion.
 */
export function latestEstimateText(
  latest: Omit<LatestWritingAssessment, "attemptId">,
  taskType: WritingAttemptSummary["taskType"],
  now: Date,
) {
  const ratings = CRITERIA.map(
    (criterion) => `${criterionGuide(criterion, taskType).name} ${latest[criterion]}`,
  );
  return `Your latest estimate, ${daysAgo(latest.createdAt, now)}: ${ratings.join(" · ")}`;
}

/**
 * The history's lines: "Task 2 · 270 words · Timed for 38 minutes", then "Started 12 days ago ·
 * Edited 3 days ago", then the latest estimate when the learner has assessed the attempt (P10.7c).
 */
export function historyAttemptDetails(
  attempt: AttemptDates & Pick<WritingAttemptSummary, "elapsedSeconds" | "startedAt">,
  now: Date,
  latest?: Omit<LatestWritingAssessment, "attemptId">,
) {
  return [
    [
      taskLabel(attempt.taskType),
      wordsText(attempt.wordCount),
      writingTimeText(attempt.elapsedSeconds),
    ].join(" · "),
    `Started ${daysAgo(attempt.startedAt, now)} · ${activityText(attempt, now)}`,
    ...(latest ? [latestEstimateText(latest, attempt.taskType, now)] : []),
  ];
}

/** What the learner calls the attempt: its own title, else its prompt's. */
export const attemptName = (attempt: Pick<WritingAttemptSummary, "title" | "promptTitle">) =>
  attempt.title ?? attempt.promptTitle;

type Named = Pick<WritingAttemptSummary, "title" | "promptTitle" | "startedAt">;

/**
 * The delete button's name (P9.9c): "Delete “Working from home”, started 12 days ago". Attempts on
 * one prompt share a name, so when it started tells them apart.
 */
export const deleteAttemptLabel = (attempt: Named, now: Date) =>
  `Delete “${attemptName(attempt)}”, started ${daysAgo(attempt.startedAt, now)}`;

/** What the confirmation says goes, and that it can't come back. */
export const deleteAttemptWarning = (attempt: Named, now: Date) =>
  `“${attemptName(attempt)}”, started ${daysAgo(attempt.startedAt, now)}, and everything saved with it will be deleted. You can’t undo this.`;

/**
 * Where the keyboard goes after a row is deleted: the next row, else the one before it. Null when
 * it was the only one, or isn't listed.
 */
export function rowToFocusAfterDelete(ids: readonly string[], id: string): string | null {
  const at = ids.indexOf(id);
  if (at === -1) return null;
  return ids[at + 1] ?? ids[at - 1] ?? null;
}
