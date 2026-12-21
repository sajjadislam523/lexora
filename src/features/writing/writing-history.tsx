import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";

import { AttemptsUnavailable } from "./attempt-list";
import { HISTORY_HREF } from "./attempt-presentation";
import { HistoryAttempts } from "./history-attempts";
import { BackLink } from "./prompt-brief";

/**
 * Every Writing attempt the learner has started (P9.9a), the most recently changed first, each
 * opening its page, and each can be deleted from here (P9.9c). All of them: a limit would leave
 * older ones out of reach until pagination (P13.6). No draft text is read for it.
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
        ) : (
          // Also when there are none: the list draws the empty state, which a delete can bring.
          <HistoryAttempts attempts={attempts} now={now} />
        )}
      </div>
    </PageContainer>
  );
}
