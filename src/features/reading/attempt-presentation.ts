import { daysAgo } from "@/learning/days-ago";
import type {
  OpenReadingAttempt,
  ReadingAttemptSummary,
} from "@/server/repositories/reading-attempts";

import { questionTotal } from "./passage-presentation";

/** An attempt's address, and the words its row uses. Pure: the caller passes the time. */

export const attemptHref = (id: string) => `/reading/attempts/${id}`;

/** "4 of 13 answered". */
export const answeredText = (answered: number, total: number) => `${answered} of ${total} answered`;

/** "9 of 13 correct". */
export const scoreText = (correct: number, total: number) => `${correct} of ${total} correct`;

/** "4 of 13 answered · Edited 3 days ago", for the attempt a learner can continue. */
export const openAttemptText = (attempt: OpenReadingAttempt, total: number, now: Date) =>
  `${answeredText(attempt.answered, total)} · Edited ${daysAgo(attempt.updatedAt, now)}`;

/** "9 of 13 correct · Checked 3 days ago", or how far an unchecked attempt got. */
export function recentAttemptDetails(attempt: ReadingAttemptSummary, now: Date) {
  const { checkedAt, correctCount, questionCount, answered, updatedAt } = attempt;
  return [
    checkedAt && correctCount !== null
      ? `${scoreText(correctCount, questionCount)} · Checked ${daysAgo(checkedAt, now)}`
      : `${answered === 0 ? questionTotal(questionCount) + ", none answered" : answeredText(answered, questionCount)} · Edited ${daysAgo(updatedAt, now)}`,
  ];
}

/** Never "Draft": that word marks unpublished content (DraftBadge). */
export const attemptStatusLabel = (attempt: Pick<ReadingAttemptSummary, "checkedAt">) =>
  attempt.checkedAt ? "Checked" : "In progress";
