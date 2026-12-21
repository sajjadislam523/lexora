import { ChartLine, MessageSquareText } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/lexora/page-header";
import { Tile } from "@/components/lexora/tile";
import { getNavEntry } from "@/components/shell/navigation";
import { PageContainer } from "@/components/shell/page-container";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";

import { AttemptList, AttemptRow, AttemptsUnavailable, NoAttempts } from "./attempt-list";
import { HISTORY_HREF, recentAttemptDetails, taskLabel } from "./attempt-presentation";
import { libraryHref, taskDescription } from "./prompt-library";

/** The two Academic tasks, with their word minimum and time, opening their prompt libraries. */
function WritingTaskSelector() {
  return (
    <section aria-labelledby="tasks-title">
      <h2 id="tasks-title" className="mb-3 type-heading text-foreground">
        Academic tasks
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Tile
          icon={ChartLine}
          title={taskLabel("task_1")}
          description={taskDescription("task_1")}
          href={libraryHref("task_1")}
        />
        <Tile
          icon={MessageSquareText}
          title={taskLabel("task_2")}
          description={taskDescription("task_2")}
          href={libraryHref("task_2")}
        />
      </div>
    </section>
  );
}

function RecentAttempts({ attempts, now }: { attempts: WritingAttemptSummary[]; now: Date }) {
  if (attempts.length === 0) return <NoAttempts />;
  return (
    <AttemptList>
      {attempts.map((attempt) => (
        <AttemptRow
          key={attempt.id}
          attempt={attempt}
          details={recentAttemptDetails(attempt, now)}
        />
      ))}
    </AttemptList>
  );
}

/**
 * The Writing Lab's start page (P9.1): the two tasks, opening their prompt libraries, and the
 * learner's latest attempts, opening their own pages. View all opens the history (P9.9a).
 */
export function WritingDashboard({
  attempts,
  now,
}: {
  /** Newest first. Null when they couldn't be read. */
  attempts: WritingAttemptSummary[] | null;
  now: Date;
}) {
  const { label, description } = getNavEntry("writing");
  return (
    <PageContainer className="space-y-10">
      <PageHeader title={label} description={description} />
      <div className="max-w-reading min-w-0 space-y-10">
        <WritingTaskSelector />
        <section aria-labelledby="attempts-title">
          {/* As the home page's section headings: the link at the right, only with attempts. */}
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 id="attempts-title" className="type-heading text-foreground">
              Recent attempts
            </h2>
            {attempts && attempts.length > 0 ? (
              <Link
                href={HISTORY_HREF}
                className="-my-1 rounded-sm py-1 type-label text-ink hover:underline"
              >
                View all<span className="sr-only"> attempts</span>
              </Link>
            ) : null}
          </div>
          {attempts ? (
            <RecentAttempts attempts={attempts} now={now} />
          ) : (
            <AttemptsUnavailable retryHref="/writing" />
          )}
        </section>
      </div>
    </PageContainer>
  );
}
