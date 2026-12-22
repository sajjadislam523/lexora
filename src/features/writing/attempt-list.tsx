import { PenLine } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { EmptyState } from "@/components/lexora/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";

import { attemptHref, attemptName } from "./attempt-presentation";
import { AttemptStatus } from "./attempt-status";
import { libraryHref } from "./prompt-library";

/**
 * A list of the learner's attempts, shared by the Writing Lab's page and the history (P9.9a). Each
 * row is one link to its attempt's page.
 */
export function AttemptList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-card">
      {children}
    </ul>
  );
}

/**
 * One attempt. Several attempts on a prompt can share a title, so the link is described by the
 * lines that tell them apart.
 *
 * An `action` (the history's delete button, P9.9c) sits under the status, after the link in
 * keyboard order. The caller makes it `relative z-10`, above the link's overlay; the wrapper stays
 * below it, so the pill still opens the attempt.
 */
export function AttemptRow({
  attempt,
  details,
  action,
}: {
  attempt: WritingAttemptSummary;
  /** One caption line each. */
  details: string[];
  action?: React.ReactNode;
}) {
  const ids = details.map((_, i) => `attempt-${attempt.id}-details-${i}`);
  return (
    <li className="relative flex items-start justify-between gap-4 px-4 py-3.5 transition-colors duration-120 ease-standard first:rounded-t-lg last:rounded-b-lg hover:bg-accent/60 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-inset">
      <div className="min-w-0 space-y-1">
        <p className="type-label wrap-break-word text-foreground">
          <Link
            href={attemptHref(attempt.id)}
            aria-describedby={ids.join(" ")}
            className="outline-none after:absolute after:inset-0"
          >
            {attemptName(attempt)}
          </Link>
        </p>
        {attempt.title ? (
          <p className="type-caption wrap-break-word text-muted-foreground">
            {attempt.promptTitle}
          </p>
        ) : null}
        {details.map((line, i) => (
          <p key={ids[i]} id={ids[i]} className="type-caption text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
      {action ? (
        <div className="flex shrink-0 flex-col items-end gap-2">
          <AttemptStatus status={attempt.status} />
          {action}
        </div>
      ) : (
        <AttemptStatus status={attempt.status} />
      )}
    </li>
  );
}

/** No attempts yet: where to start one. */
export function NoAttempts() {
  return (
    <EmptyState
      icon={PenLine}
      title="No attempts yet"
      description="Your drafts and finished answers will appear here, newest first."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <Link href={libraryHref("task_1")}>Task 1 prompts</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={libraryHref("task_2")}>Task 2 prompts</Link>
          </Button>
        </div>
      }
    />
  );
}

/** The attempts couldn't be read. Trying again loads the same page. */
export function AttemptsUnavailable({ retryHref }: { retryHref: string }) {
  return (
    <Callout tone="danger" title="Your attempts aren’t available right now" role="alert">
      <p>Something went wrong on our side. Your writing is safe; please try again.</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link href={retryHref}>Try again</Link>
      </Button>
    </Callout>
  );
}

/**
 * While the attempts load (P9.10b): placeholders that mirror `AttemptRow` in the list's frame, so
 * nothing moves when the rows arrive. Always three rows, because the count isn't known before the
 * read. On purpose not a list: it holds nothing yet, and the rows are the list. The pulse stops
 * under reduced motion (globals.css).
 */
export function AttemptListSkeleton({
  label,
  captionLines,
  withAction = false,
}: {
  /** What screen readers hear while it loads. */
  label: string;
  captionLines: 1 | 2;
  /** Keep the place of the row's action (the history's delete button). */
  withAction?: boolean;
}) {
  const pill = <Skeleton className="h-5 w-20 rounded-full" />;
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div
        aria-hidden
        className="divide-y divide-border-subtle rounded-lg border border-border bg-card"
      >
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-start justify-between gap-4 px-4 py-3.5">
            <div className="min-w-0 flex-1 space-y-1">
              <Skeleton className="h-5 w-48 max-w-full" />
              {Array.from({ length: captionLines }, (_, line) => (
                <Skeleton key={line} className="h-4 w-64 max-w-full" />
              ))}
            </div>
            {withAction ? (
              <div className="flex shrink-0 flex-col items-end gap-2">
                {pill}
                <Skeleton className="size-control-sm rounded-sm max-sm:size-11" />
              </div>
            ) : (
              pill
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
