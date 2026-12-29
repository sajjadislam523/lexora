"use client";

import { AttemptRow } from "@/components/lexora/attempt-list";
import { DeletableAttempts, PageEmptied } from "@/components/lexora/deletable-attempts";
import type { ReadingAttemptSummary } from "@/server/repositories/reading-attempts";

import {
  attemptDetails,
  attemptHref,
  deleteAttemptLabel,
  deleteAttemptWarning,
  HISTORY_HREF,
} from "./attempt-presentation";
import { deleteAttempt } from "./attempt-requests";
import { AttemptStatus, NoAttempts } from "./recent-attempts";

/** The Reading history's rows (P31.5), each with a button that deletes its attempt. */
export function HistoryAttempts({
  attempts,
  morePages,
  now,
}: {
  attempts: ReadingAttemptSummary[];
  /** Other pages have attempts, so deleting this one's last row doesn't mean there are none. */
  morePages: boolean;
  now: Date;
}) {
  return (
    <DeletableAttempts
      attempts={attempts}
      renderRow={(attempt, action) => (
        <AttemptRow
          id={attempt.id}
          href={attemptHref(attempt.id)}
          name={attempt.title}
          details={attemptDetails(attempt, now)}
          status={<AttemptStatus attempt={attempt} />}
          action={action}
        />
      )}
      hrefOf={attemptHref}
      deleteLabel={(attempt) => deleteAttemptLabel(attempt, now)}
      deleteWarning={(attempt) => deleteAttemptWarning(attempt, now)}
      onDelete={({ id }) => deleteAttempt(id)}
      empty={morePages ? <PageEmptied historyHref={HISTORY_HREF} /> : <NoAttempts />}
      historyHref={HISTORY_HREF}
    />
  );
}
