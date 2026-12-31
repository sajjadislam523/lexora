"use client";

import { DeletableAttempts, PageEmptied } from "@/components/lexora/deletable-attempts";
import type {
  LatestWritingAssessment,
  WritingAttemptSummary,
} from "@/server/repositories/writing-attempts";

import { NoAttempts, WritingAttemptRow } from "./attempt-list";
import {
  attemptHref,
  deleteAttemptLabel,
  deleteAttemptWarning,
  HISTORY_HREF,
  historyAttemptDetails,
} from "./attempt-presentation";
import { deleteAttempt } from "./delete-attempt";

/**
 * The Writing history's rows, each of which can be deleted (P9.9c).
 *
 * Leaving while a delete is on its way (Back, or the command palette) skips the refresh, which must
 * never run while an editor may be open: the Writing Lab may list the attempt until it is read
 * again, and its own page opened before the answer ignores typing once it lands (an accepted gap).
 */
export function HistoryAttempts({
  attempts,
  estimates = {},
  morePages = false,
  now,
}: {
  attempts: WritingAttemptSummary[];
  /** The latest self-assessment of each attempt that has one, by attempt ID (P10.7c). */
  estimates?: Record<string, LatestWritingAssessment>;
  /** Other pages have attempts, so deleting this one's last row doesn't mean there are none. */
  morePages?: boolean;
  now: Date;
}) {
  return (
    <DeletableAttempts
      attempts={attempts}
      renderRow={(attempt, action) => (
        <WritingAttemptRow
          attempt={attempt}
          details={historyAttemptDetails(attempt, now, estimates[attempt.id])}
          action={action}
        />
      )}
      hrefOf={({ id }) => attemptHref(id)}
      deleteLabel={(attempt) => deleteAttemptLabel(attempt, now)}
      deleteWarning={(attempt) => deleteAttemptWarning(attempt, now)}
      onDelete={(attempt) => deleteAttempt(attempt.id)}
      empty={morePages ? <PageEmptied historyHref={HISTORY_HREF} /> : <NoAttempts />}
      historyHref={HISTORY_HREF}
    />
  );
}
