import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton";

/**
 * A list of the learner's attempts, shared by the Writing and Speaking Labs' pages and histories.
 * Each row is one link to its attempt's page.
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
  id,
  href,
  name,
  subtitle,
  details,
  status,
  action,
}: {
  id: string;
  href: string;
  name: string;
  /** What the attempt answers, when the name is the learner's own. */
  subtitle?: string;
  /** One caption line each. */
  details: string[];
  status?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const ids = details.map((_, i) => `attempt-${id}-details-${i}`);
  return (
    <li className="relative flex items-start justify-between gap-4 px-4 py-3.5 transition-colors duration-120 ease-standard first:rounded-t-lg last:rounded-b-lg hover:bg-accent/60 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-inset">
      <div className="min-w-0 space-y-1">
        <p className="type-label wrap-break-word text-foreground">
          <Link
            href={href}
            aria-describedby={ids.join(" ")}
            className="outline-none after:absolute after:inset-0"
          >
            {name}
          </Link>
        </p>
        {subtitle ? (
          <p className="type-caption wrap-break-word text-muted-foreground">{subtitle}</p>
        ) : null}
        {details.map((line, i) => (
          <p key={ids[i]} id={ids[i]} className="type-caption text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
      {action ? (
        <div className="flex shrink-0 flex-col items-end gap-2">
          {status}
          {action}
        </div>
      ) : (
        status
      )}
    </li>
  );
}

/** "Recent attempts" on a lab's start page, with the way to all of them once there are any. */
export function RecentAttemptsHeading({
  id,
  historyHref,
  viewAll,
}: {
  id?: string;
  historyHref: string;
  viewAll: boolean;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 id={id} className="type-heading text-foreground">
        Recent attempts
      </h2>
      {viewAll ? (
        <Link
          href={historyHref}
          className="-my-1 rounded-sm py-1 type-label text-ink hover:underline"
        >
          View all<span className="sr-only"> attempts</span>
        </Link>
      ) : null}
    </div>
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
  withStatus = true,
  withAction = false,
}: {
  /** What screen readers hear while it loads. */
  label: string;
  captionLines: 1 | 2;
  /** Keep the place of the row's status pill. */
  withStatus?: boolean;
  /** Keep the place of the row's action (the history's delete button). */
  withAction?: boolean;
}) {
  const pill = withStatus ? <Skeleton className="h-5 w-20 rounded-full" /> : null;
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
