import { ChartLine, MessageSquareText, PenLine } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { EmptyState } from "@/components/lexora/empty-state";
import { PageHeader } from "@/components/lexora/page-header";
import { Tile } from "@/components/lexora/tile";
import { getNavEntry } from "@/components/shell/navigation";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WritingAttemptSummary } from "@/server/repositories/writing-attempts";
import { WRITING_TASK_DEFAULTS } from "@/writing/schema/vocabulary";

import { activityText, attemptStatusLabel, taskLabel, wordsText } from "./attempt-presentation";

const { task_1: TASK_1, task_2: TASK_2 } = WRITING_TASK_DEFAULTS;

/**
 * The two Academic tasks with their word minimum and time. Not links yet: the prompt libraries
 * they will open arrive in P9.2, so the section says so instead of pretending.
 */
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
          description={`Describe a chart, table or process in at least ${TASK_1.minimumWords} words. About ${TASK_1.suggestedMinutes} minutes.`}
        />
        <Tile
          icon={MessageSquareText}
          title={taskLabel("task_2")}
          description={`Write an essay on a question in at least ${TASK_2.minimumWords} words. About ${TASK_2.suggestedMinutes} minutes.`}
        />
      </div>
      <p className="mt-3 type-caption text-muted-foreground">
        The prompt libraries aren’t built yet, so you can’t start a task here yet.
      </p>
    </section>
  );
}

/** Where the attempt stands, as a pill (DESIGN.md §9.6): text and a dot, never colour alone. */
function AttemptStatus({ status }: { status: WritingAttemptSummary["status"] }) {
  const completed = status === "completed";
  return (
    <span
      data-slot="attempt-status"
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 type-micro whitespace-nowrap",
        completed ? "bg-success-soft text-success" : "bg-ink-soft text-ink-strong",
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", completed ? "bg-success" : "bg-ink")}
      />
      {attemptStatusLabel(status)}
    </span>
  );
}

/** One attempt. Plain text until its page exists (P9.4). */
function AttemptRow({ attempt, now }: { attempt: WritingAttemptSummary; now: Date }) {
  const details = [
    taskLabel(attempt.taskType),
    wordsText(attempt.wordCount),
    activityText(attempt, now),
  ];
  return (
    <li className="flex items-start justify-between gap-4 px-4 py-3.5">
      <div className="min-w-0 space-y-1">
        <p className="type-label wrap-break-word text-foreground">
          {attempt.title ?? attempt.promptTitle}
        </p>
        {attempt.title ? (
          <p className="type-caption wrap-break-word text-muted-foreground">
            {attempt.promptTitle}
          </p>
        ) : null}
        <p className="type-caption text-muted-foreground">{details.join(" · ")}</p>
      </div>
      <AttemptStatus status={attempt.status} />
    </li>
  );
}

function RecentAttempts({ attempts, now }: { attempts: WritingAttemptSummary[]; now: Date }) {
  if (attempts.length === 0) {
    return (
      <EmptyState
        icon={PenLine}
        title="No attempts yet"
        description="Your drafts and finished answers will appear here, newest first."
        action={
          <Button asChild variant="outline">
            <Link href="/finder?use=writing">Browse language for writing</Link>
          </Button>
        }
      />
    );
  }
  return (
    <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-card">
      {attempts.map((attempt) => (
        <AttemptRow key={attempt.id} attempt={attempt} now={now} />
      ))}
    </ul>
  );
}

function AttemptsError() {
  return (
    <Callout tone="danger" title="Your attempts aren’t available right now" role="alert">
      <p>Something went wrong on our side. Your writing is safe; please try again.</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link href="/writing">Try again</Link>
      </Button>
    </Callout>
  );
}

/**
 * The Writing Lab's start page (P9.1): the two tasks and the learner's latest attempts. It links
 * only to pages that exist; P9.2 links the tasks and P9.4 the attempts.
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
          <h2 id="attempts-title" className="mb-3 type-heading text-foreground">
            Recent attempts
          </h2>
          {attempts ? <RecentAttempts attempts={attempts} now={now} /> : <AttemptsError />}
        </section>
      </div>
    </PageContainer>
  );
}
