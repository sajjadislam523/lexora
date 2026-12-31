import { daysAgo } from "@/learning/days-ago";
import { inTimeText } from "@/reading/sitting";
import type {
  OpenReadingAttempt,
  ReadingAttemptSummary,
} from "@/server/repositories/reading-attempts";
import { timedText } from "@/writing/timer";

import { questionTotal } from "./passage-presentation";

/** An attempt's address, and the words its row uses. Pure: the caller passes the time. */

export const HISTORY_HREF = "/reading/history";

/** One page of the history. The first has no `?page=`. */
export const historyHref = (page: number) =>
  page > 1 ? `${HISTORY_HREF}?page=${page}` : HISTORY_HREF;

export const attemptHref = (id: string) => `/reading/attempts/${id}`;

/** A full practice's page, and a sitting's (Phase 35). */
export const testHref = (id: string) => `/reading/tests/${id}`;
export const sittingHref = (id: string) => `/reading/sittings/${id}`;

/** Where a list's row opens. */
export const workHref = ({ id, sitting }: Pick<ReadingAttemptSummary, "id" | "sitting">) =>
  sitting ? sittingHref(id) : attemptHref(id);

/** "4 of 13 answered". */
export const answeredText = (answered: number, total: number) => `${answered} of ${total} answered`;

/** "9 of 13 correct". */
export const scoreText = (correct: number, total: number) => `${correct} of ${total} correct`;

/** What the check's dialog says about empty questions: "Questions 4, 7 and 12 are empty." */
export function emptyText(numbers: readonly number[]) {
  if (numbers.length === 0) return "You’ve answered every question.";
  if (numbers.length === 1) return `Question ${numbers[0]} is empty.`;
  return `Questions ${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)} are empty.`;
}

/** The same for a full practice, which can have too many to name. */
export const emptyOfMany = (numbers: readonly number[], total: number) =>
  numbers.length > 8 ? `${numbers.length} of ${total} questions are empty.` : emptyText(numbers);

/** "4 of 13 answered · Edited 3 days ago", for the attempt a learner can continue. */
export const openAttemptText = (attempt: OpenReadingAttempt, total: number, now: Date) =>
  `${answeredText(attempt.answered, total)} · Edited ${daysAgo(attempt.updatedAt, now)}`;

/**
 * "9 of 13 correct · Timed for 24 minutes · Checked 3 days ago", or how far an unchecked attempt got.
 * A full practice handed in late adds its score within the time.
 */
export function attemptDetails(attempt: ReadingAttemptSummary, now: Date) {
  const { checkedAt, correctCount, questionCount, answered, elapsedSeconds, updatedAt } = attempt;
  return [
    checkedAt && correctCount !== null
      ? `${scoreText(correctCount, questionCount)}${inTimeText(attempt)}${elapsedSeconds > 0 ? ` · ${timedText(elapsedSeconds)}` : ""} · Checked ${daysAgo(checkedAt, now)}`
      : `${answered === 0 ? questionTotal(questionCount) + ", none answered" : answeredText(answered, questionCount)} · Edited ${daysAgo(updatedAt, now)}`,
  ];
}

/** Never "Draft": that word marks unpublished content (DraftBadge). */
export const attemptStatusLabel = (attempt: Pick<ReadingAttemptSummary, "checkedAt">) =>
  attempt.checkedAt ? "Checked" : "In progress";

type Named = Pick<
  ReadingAttemptSummary,
  "title" | "startedAt" | "checkedAt" | "correctCount" | "questionCount" | "answered"
>;

/** How far it got, which tells two attempts on one passage apart. */
const resultText = ({ correctCount, answered, questionCount }: Named) =>
  correctCount === null
    ? answeredText(answered, questionCount)
    : scoreText(correctCount, questionCount);

/** The delete button's name. */
export const deleteAttemptLabel = (attempt: Named, now: Date) =>
  `Delete “${attempt.title}”, started ${daysAgo(attempt.startedAt, now)}, ${resultText(attempt)}`;

/** What the confirmation says goes, and that it can't come back. */
export const deleteAttemptWarning = (attempt: Named, now: Date) =>
  `Your attempt at “${attempt.title}”, started ${daysAgo(attempt.startedAt, now)}, will be deleted with its answers${attempt.checkedAt ? " and score" : ""}. You can’t undo this.`;
