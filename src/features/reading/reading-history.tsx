import { AttemptListSkeleton } from "@/components/lexora/attempt-list";
import { BackLink } from "@/components/lexora/back-link";
import { PageHeader } from "@/components/lexora/page-header";
import { Pagination } from "@/components/lexora/pagination";
import { PageContainer } from "@/components/shell/page-container";
import type { Paged } from "@/lib/paging";
import type { ReadingAttemptSummary } from "@/server/repositories/reading-attempts";

import { HISTORY_HREF, historyHref } from "./attempt-presentation";
import { HistoryAttempts } from "./history-attempts";
import { READING_HREF } from "./passage-presentation";
import { AttemptsUnavailable } from "./recent-attempts";

/** The history's back link, header and column, the same while it loads. */
function HistoryFrame({ children }: { children: React.ReactNode }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={READING_HREF}>Reading Lab</BackLink>
        <PageHeader
          title="Attempt history"
          description="Every Reading attempt you’ve started, the most recently changed first."
        />
      </div>
      <div className="max-w-reading min-w-0">{children}</div>
    </PageContainer>
  );
}

/** Every Reading attempt the learner has started (P31.5), a page at a time. */
export function ReadingHistory({
  attempts,
  now,
}: {
  /** Null when they couldn't be read. */
  attempts: Paged<ReadingAttemptSummary> | null;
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

export function ReadingHistorySkeleton() {
  return (
    <HistoryFrame>
      <AttemptListSkeleton label="Loading your attempt history…" captionLines={1} withAction />
    </HistoryFrame>
  );
}
