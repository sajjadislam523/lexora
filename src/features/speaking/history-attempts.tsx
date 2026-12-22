"use client";

import { AttemptRow } from "@/components/lexora/attempt-list";
import { DeletableAttempts } from "@/components/lexora/deletable-attempts";
import type { SpeakingAttemptSummary } from "@/server/repositories/speaking-attempts";

import {
  attemptHref,
  deleteAttemptLabel,
  deleteAttemptWarning,
  HISTORY_HREF,
  historyAttemptDetails,
} from "./attempt-presentation";
import { deleteAttempt } from "./attempt-requests";
import { NoAttempts } from "./attempts-states";

/** The Speaking history's rows (P11.8). Deleting one also removes its recording from this browser. */
export function HistoryAttempts({
  attempts,
  now,
}: {
  attempts: SpeakingAttemptSummary[];
  now: Date;
}) {
  return (
    <DeletableAttempts
      attempts={attempts}
      renderRow={(attempt, action) => (
        <AttemptRow
          id={attempt.id}
          href={attemptHref(attempt.id)}
          name={attempt.question}
          details={historyAttemptDetails(attempt, now)}
          action={action}
        />
      )}
      hrefOf={attemptHref}
      deleteLabel={(attempt) => deleteAttemptLabel(attempt, now)}
      deleteWarning={(attempt) => deleteAttemptWarning(attempt, now)}
      onDelete={deleteAttempt}
      empty={<NoAttempts />}
      historyHref={HISTORY_HREF}
    />
  );
}
