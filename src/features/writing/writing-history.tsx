import { AttemptListSkeleton } from "@/components/lexora/attempt-list";
import { BackLink } from "@/components/lexora/back-link";
import { Pagination } from "@/components/lexora/pagination";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import type { Paged } from "@/lib/paging";
import type {
  LatestWritingAssessment,
  WritingAttemptSummary,
} from "@/server/repositories/writing-attempts";

import { AttemptsUnavailable } from "./attempt-list";
import { HISTORY_HREF, historyHref } from "./attempt-presentation";
import { HistoryAttempts } from "./history-attempts";

/** The history's back link, header and column, the same while it loads (P9.10b). */
function HistoryFrame({ children }: { children: React.ReactNode }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/writing">Writing Lab</BackLink>
        <PageHeader
          title="Attempt history"
          description="Every Writing attempt you’ve started, the most recently changed first."
        />
      </div>
      <div className="max-w-reading min-w-0">{children}</div>
    </PageContainer>
  );
}

/**
 * The Writing attempts the learner has started (P9.9a), the most recently changed first, a page at a
 * time (P13.6), each opening its page and deletable from here (P9.9c). No draft text is read for it. Each row assessed
 * by the learner shows their latest estimate (P10.7c).
 */
export function WritingHistory({
  attempts,
  estimates,
  now,
}: {
  /** Null when they couldn't be read. */
  attempts: Paged<WritingAttemptSummary> | null;
  /** By attempt ID; null when they couldn't be read, and the rows show without them. */
  estimates: Record<string, LatestWritingAssessment> | null;
  now: Date;
}) {
  return (
    <HistoryFrame>
      {attempts === null ? (
        <AttemptsUnavailable retryHref={HISTORY_HREF} />
      ) : (
        <div className="space-y-3">
          {estimates === null && attempts.rows.length > 0 ? (
            <p className="type-caption text-muted-foreground">
              Your latest estimates aren’t available right now. Reload the page later to see them.
            </p>
          ) : null}
          {/* Also when there are none: the list draws the empty state, which a delete can bring. */}
          <HistoryAttempts
            attempts={attempts.rows}
            estimates={estimates ?? {}}
            morePages={attempts.pages > 1}
            now={now}
          />
          <Pagination page={attempts.page} pages={attempts.pages} hrefOf={historyHref} />
        </div>
      )}
    </HistoryFrame>
  );
}

/**
 * While the history is read (P9.10b): the real back link and header, so they appear at once and
 * don't move, and three placeholder rows with the delete button's place.
 */
export function WritingHistorySkeleton() {
  return (
    <HistoryFrame>
      <AttemptListSkeleton label="Loading your attempt history…" captionLines={2} withAction />
    </HistoryFrame>
  );
}
