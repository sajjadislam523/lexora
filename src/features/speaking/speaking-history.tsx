import { AttemptListSkeleton } from "@/components/lexora/attempt-list";
import { BackLink } from "@/components/lexora/back-link";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Pagination } from "@/components/lexora/pagination";
import type { Paged } from "@/lib/paging";
import type { SpeakingAttemptSummary } from "@/server/repositories/speaking-attempts";

import { HISTORY_HREF, historyHref } from "./attempt-presentation";
import { AttemptsUnavailable } from "./attempts-states";
import { HistoryAttempts } from "./history-attempts";

/** The history's back link, header and column, the same while it loads. */
function HistoryFrame({ children }: { children: React.ReactNode }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/speaking">Speaking Lab</BackLink>
        <PageHeader
          title="Attempt history"
          description="Every Speaking attempt you’ve saved, the most recently changed first."
        />
      </div>
      <div className="max-w-reading min-w-0">{children}</div>
    </PageContainer>
  );
}

/** The Speaking attempts the learner has saved (P11.8), a page at a time (P13.6). */
export function SpeakingHistory({
  attempts,
  now,
}: {
  /** Null when they couldn't be read. */
  attempts: Paged<SpeakingAttemptSummary> | null;
  now: Date;
}) {
  return (
    <HistoryFrame>
      {attempts === null ? (
        <AttemptsUnavailable retryHref={HISTORY_HREF} />
      ) : (
        <div className="space-y-6">
          <HistoryAttempts attempts={attempts.rows} morePages={attempts.pages > 1} now={now} />
          <Pagination page={attempts.page} pages={attempts.pages} hrefOf={historyHref} />
        </div>
      )}
    </HistoryFrame>
  );
}

export function SpeakingHistorySkeleton() {
  return (
    <HistoryFrame>
      <AttemptListSkeleton
        label="Loading your attempt history…"
        captionLines={2}
        withStatus={false}
        withAction
      />
    </HistoryFrame>
  );
}
