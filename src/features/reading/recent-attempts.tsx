import { BookOpenText } from "lucide-react";
import Link from "next/link";

import {
  AttemptList,
  AttemptListSkeleton,
  AttemptRow,
  RecentAttemptsHeading,
} from "@/components/lexora/attempt-list";
import { Callout } from "@/components/lexora/callout";
import { EmptyState } from "@/components/lexora/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ReadingAttemptSummary } from "@/server/repositories/reading-attempts";

import {
  attemptDetails,
  attemptHref,
  attemptStatusLabel,
  HISTORY_HREF,
} from "./attempt-presentation";
import { READING_HREF } from "./passage-presentation";

/** Where the attempt stands, as a pill (DESIGN.md §9.6): text and a dot, never colour alone. */
export function AttemptStatus({ attempt }: { attempt: ReadingAttemptSummary }) {
  const checked = attempt.checkedAt !== null;
  return (
    <span
      data-slot="attempt-status"
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 type-micro whitespace-nowrap",
        checked ? "bg-success-soft text-success" : "bg-ink-soft text-ink-strong",
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", checked ? "bg-success" : "bg-ink")}
      />
      {attemptStatusLabel(attempt)}
    </span>
  );
}

/** The attempts couldn't be read. Trying again loads the same page. */
export function AttemptsUnavailable({ retryHref }: { retryHref: string }) {
  return (
    <Callout tone="danger" title="Your attempts aren’t available right now" role="alert">
      <p>Something went wrong on our side. Your saved answers are safe; please try again.</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link href={retryHref}>Try again</Link>
      </Button>
    </Callout>
  );
}

/** No attempts yet. */
export function NoAttempts({ action }: { action?: React.ReactNode }) {
  return (
    <EmptyState
      icon={BookOpenText}
      title="No attempts yet"
      description="The passages you work on will appear here, newest first."
      action={action}
    />
  );
}

/** The learner's latest attempts, opening their own pages. */
export function RecentAttempts({
  attempts,
  now,
}: {
  /** Newest first. Null when they couldn't be read. */
  attempts: ReadingAttemptSummary[] | null;
  now: Date;
}) {
  return (
    <section aria-labelledby="attempts-title">
      <RecentAttemptsHeading
        id="attempts-title"
        historyHref={HISTORY_HREF}
        viewAll={!!attempts && attempts.length > 0}
      />
      {attempts === null ? (
        <AttemptsUnavailable retryHref={READING_HREF} />
      ) : attempts.length === 0 ? (
        <NoAttempts />
      ) : (
        <AttemptList>
          {attempts.map((attempt) => (
            <AttemptRow
              key={attempt.id}
              id={attempt.id}
              href={attemptHref(attempt.id)}
              name={attempt.title}
              details={attemptDetails(attempt, now)}
              status={<AttemptStatus attempt={attempt} />}
            />
          ))}
        </AttemptList>
      )}
    </section>
  );
}

/** While the attempts are read. No id on the heading, so the page never holds it twice. */
export function RecentAttemptsSkeleton() {
  return (
    <div>
      <RecentAttemptsHeading historyHref={HISTORY_HREF} viewAll={false} />
      <AttemptListSkeleton label="Loading your recent attempts…" captionLines={1} />
    </div>
  );
}
