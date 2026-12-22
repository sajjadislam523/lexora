import { daysAgo } from "@/learning/days-ago";
import type { SpeakingAttemptSummary } from "@/server/repositories/speaking-attempts";

import {
  SPEAKING_CRITERIA,
  SPEAKING_CRITERION_GUIDE,
  type SpeakingCriterion,
} from "@/speaking/self-assessment";

import { durationText, partLabel } from "./question-library";

/** An attempt's address, and the words its row uses. Pure: the caller passes the time. */

export const HISTORY_HREF = "/speaking/history";

/** One page of the history. The first has no `?page=`. */
export const historyHref = (page: number) =>
  page > 1 ? `${HISTORY_HREF}?page=${page}` : HISTORY_HREF;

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

/** "Your estimates: fluency 6, vocabulary 7, grammar 6, pronunciation 5", or null without ratings. */
export function estimatesText(attempt: { [K in SpeakingCriterion]: number | null }): string | null {
  if (attempt.fluencyRating === null) return null;
  const parts = SPEAKING_CRITERIA.map(
    (criterion) =>
      `${SPEAKING_CRITERION_GUIDE[criterion].name.toLowerCase()} ${attempt[criterion]}`,
  );
  return `Your estimates: ${parts.join(", ")}`;
}

/** The history's lines: what was recorded, when, and the learner's estimates if any. */
export function historyAttemptDetails(attempt: SpeakingAttemptSummary, now: Date) {
  const created = daysAgo(attempt.createdAt, now);
  const changed = daysAgo(attempt.updatedAt, now);
  const estimates = estimatesText(attempt);
  return [
    `${partLabel(attempt.part)} · ${recordingText(attempt.durationSeconds)}`,
    created === changed ? `Saved ${created}` : `Saved ${created} · Changed ${changed}`,
    ...(estimates ? [estimates] : []),
  ];
}

type Named = Pick<SpeakingAttemptSummary, "question" | "createdAt" | "durationSeconds">;

/** The delete button's name. Answers to one question share it, so when and how long tell them apart. */
export const deleteAttemptLabel = (attempt: Named, now: Date) =>
  `Delete “${attempt.question}”, saved ${daysAgo(attempt.createdAt, now)}, ${recordingText(attempt.durationSeconds).toLowerCase()}`;

/** What the confirmation says goes, and that it can't come back. */
export const deleteAttemptWarning = (attempt: Named, now: Date) =>
  `Your answer to “${attempt.question}”, saved ${daysAgo(attempt.createdAt, now)}, will be deleted${attempt.durationSeconds > 0 ? ", with its recording in this browser" : ""}. You can’t undo this.`;
