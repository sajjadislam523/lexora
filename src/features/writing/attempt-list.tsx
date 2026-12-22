import { PenLine } from "lucide-react";
import Link from "next/link";

import { AttemptRow } from "@/components/lexora/attempt-list";
import { Callout } from "@/components/lexora/callout";
import { EmptyState } from "@/components/lexora/empty-state";
import { Button } from "@/components/ui/button";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";

import { attemptHref, attemptName } from "./attempt-presentation";
import { AttemptStatus } from "./attempt-status";
import { libraryHref } from "./prompt-library";

/** One attempt, named by the learner's title or its prompt's, with its status. */
export function WritingAttemptRow({
  attempt,
  details,
  action,
}: {
  attempt: WritingAttemptSummary;
  /** One caption line each. */
  details: string[];
  action?: React.ReactNode;
}) {
  return (
    <AttemptRow
      id={attempt.id}
      href={attemptHref(attempt.id)}
      name={attemptName(attempt)}
      subtitle={attempt.title ? attempt.promptTitle : undefined}
      details={details}
      status={<AttemptStatus status={attempt.status} />}
      action={action}
    />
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
