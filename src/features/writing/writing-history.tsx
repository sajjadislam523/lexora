import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";

import { AttemptList, AttemptRow, AttemptsUnavailable, NoAttempts } from "./attempt-list";
import { HISTORY_HREF, historyAttemptDetails } from "./attempt-presentation";
import { BackLink } from "./prompt-brief";

/**
 * Every Writing attempt the learner has started (P9.9a), the most recently changed first, each
 * opening its page. All of them: a limit would leave older ones out of reach until pagination
 * (P13.6). No draft text is read for it.
 */
export function WritingHistory({
  attempts,
  now,
}: {
  /** Null when they couldn't be read. */
  attempts: WritingAttemptSummary[] | null;
  now: Date;
}) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/writing">Writing Lab</BackLink>
        <PageHeader
          title="Attempt history"
          description="Every Writing attempt you’ve started, the most recently changed first."
        />
      </div>
      <div className="max-w-reading min-w-0">
        {attempts === null ? (
          <AttemptsUnavailable retryHref={HISTORY_HREF} />
        ) : attempts.length === 0 ? (
          <NoAttempts />
        ) : (
          <AttemptList>
            {attempts.map((attempt) => (
              <AttemptRow
                key={attempt.id}
                attempt={attempt}
                details={historyAttemptDetails(attempt, now)}
              />
            ))}
          </AttemptList>
        )}
      </div>
    </PageContainer>
  );
}
