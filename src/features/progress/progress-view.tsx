import Link from "next/link";

import { AttemptList, AttemptRow } from "@/components/lexora/attempt-list";
import { BankLine } from "@/components/lexora/bank-line";
import { Callout } from "@/components/lexora/callout";
import { MistakeList } from "@/components/lexora/mistake-list";
import { PageHeader } from "@/components/lexora/page-header";
import { RecallTrend } from "@/components/lexora/recall-trend";
import { getNavEntry } from "@/components/shell/navigation";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import type { Progress } from "@/server/learning/progress";
import { RECENT_DAYS } from "@/server/repositories/progress";

import {
  activityRow,
  readingAttemptHref,
  readingCountsText,
  readingResultText,
  recentPracticeText,
  speakingAttemptHref,
  speakingEstimate,
  speakingPartText,
  writingAttemptHref,
  writingEstimate,
  writingTaskText,
} from "./progress-text";

function Section({
  id,
  title,
  link,
  children,
}: {
  id: string;
  title: string;
  link?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className="type-heading text-foreground">
          {title}
        </h2>
        {link ? (
          <Link
            href={link.href}
            className="-my-1 shrink-0 rounded-sm py-1 type-label text-ink hover:underline"
          >
            {link.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** One lab: its attempts in a line each, then the learner's latest estimates. */
function LabProgress({
  counts,
  none,
  estimates,
  compared,
}: {
  counts: string[];
  /** What to say before the first attempt. */
  none: React.ReactNode;
  estimates: { id: string; href: string; name: string; details: string[] }[];
  /** What "was" compares with. */
  compared: string;
}) {
  if (counts.length === 0) return <p className="type-body text-muted-foreground">{none}</p>;
  return (
    <>
      <ul className="space-y-1 type-body text-foreground">
        {counts.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {estimates.length > 0 ? (
        <div className="space-y-2">
          <h3 className="type-label text-foreground">Your latest estimates</h3>
          <p className="type-caption text-muted-foreground">
            Your own ratings from 1 to 9, not official scores. “Was” is your rating {compared}.
          </p>
          <AttemptList>
            {estimates.map((estimate) => (
              <AttemptRow key={estimate.id} {...estimate} />
            ))}
          </AttemptList>
        </div>
      ) : (
        <p className="type-caption text-muted-foreground">
          You haven’t rated an attempt yet. You can on the attempt’s page.
        </p>
      )}
    </>
  );
}

/** The Reading attempts in one line, then the latest scores, each on its own (P33.1). */
function ReadingProgress({ reading, now }: { reading: Progress["reading"]; now: Date }) {
  const { counts, results } = reading;
  if (counts.attempts === 0) {
    return (
      <p className="type-body text-muted-foreground">
        You haven’t started a passage.{" "}
        <Link href="/reading" className={textLink}>
          Open the Reading Lab
        </Link>
      </p>
    );
  }
  return (
    <>
      <p className="type-body text-foreground">{readingCountsText(counts)}</p>
      {results.length > 0 ? (
        <div className="space-y-2">
          <h3 className="type-label text-foreground">Your latest results</h3>
          <p className="type-caption text-muted-foreground">Right answers, not an IELTS band.</p>
          <AttemptList>
            {results.map((entry) => (
              <AttemptRow
                key={entry.attemptId}
                id={`reading-${entry.attemptId}`}
                href={readingAttemptHref(entry.attemptId)}
                name={entry.title}
                details={[readingResultText(entry, now)]}
              />
            ))}
          </AttemptList>
        </div>
      ) : (
        <p className="type-caption text-muted-foreground">
          You haven’t checked an attempt yet. You can on the attempt’s page.
        </p>
      )}
    </>
  );
}

const textLink = "rounded-sm text-ink underline-offset-4 hover:underline";

function FirstUse() {
  const steps = [
    {
      href: "/finder",
      label: "Save language",
      text: "Find what you want to say, save it, and review it when it’s due.",
    },
    {
      href: "/writing",
      label: "Write an answer",
      text: "Practise a Task 1 or Task 2 question, then assess it yourself.",
    },
    {
      href: "/speaking",
      label: "Answer a Speaking question",
      text: "Record yourself, listen back and rate your answer.",
    },
    {
      href: "/reading",
      label: "Read a passage",
      text: "Answer its questions, then see which are right and why.",
    },
  ];
  return (
    <section aria-labelledby="start-title" className="rounded-lg bg-highlight p-5 sm:p-6">
      <h2 id="start-title" className="type-heading text-highlight-foreground">
        Nothing to show yet
      </h2>
      <p className="mt-2 type-body text-foreground">
        Your progress appears here once you’ve practised. Start with any of these:
      </p>
      <ul className="mt-4 space-y-3">
        {steps.map((step) => (
          <li key={step.href} className="type-body text-foreground">
            <Link href={step.href} className="rounded-sm font-medium underline underline-offset-4">
              {step.label}
            </Link>
            <span className="block type-caption text-muted-foreground">{step.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Overview({ progress, now }: { progress: Progress; now: Date }) {
  const { bank, mistakes, trend, writing, speaking, reading, activity } = progress;
  const recent = recentPracticeText(progress.recent);
  return (
    <>
      <Section id="recent-title" title={`Last ${RECENT_DAYS} days`}>
        <p className="type-body text-foreground">
          {recent ?? "No practice in this time. Your earlier work is below."}
        </p>
      </Section>

      <Section
        id="vocabulary-title"
        title="Vocabulary"
        link={bank ? { href: "/bank", label: "Open language bank" } : undefined}
      >
        {bank ? (
          <BankLine links={bank} />
        ) : (
          <p className="type-body text-muted-foreground">
            Nothing is in your language bank.{" "}
            <Link href="/finder" className={textLink}>
              Find language to save
            </Link>
          </p>
        )}
        {trend ? <RecallTrend points={trend} /> : null}
        {mistakes.length > 0 ? (
          <div className="space-y-2">
            <h3 className="type-label text-foreground">Recurring mistakes</h3>
            <MistakeList mistakes={mistakes} />
          </div>
        ) : null}
      </Section>

      <Section
        id="writing-title"
        title="Writing"
        link={
          writing.tasks.length > 0
            ? { href: "/writing/history", label: "All Writing attempts" }
            : undefined
        }
      >
        <LabProgress
          counts={writing.tasks.map(writingTaskText)}
          none={
            <>
              You haven’t started an answer.{" "}
              <Link href="/writing" className={textLink}>
                Open the Writing Lab
              </Link>
            </>
          }
          estimates={writing.assessments.map((entry) => ({
            id: `writing-${entry.id}`,
            href: writingAttemptHref(entry.attemptId),
            name: entry.title,
            details: writingEstimate(entry, now),
          }))}
          compared="before it on the same task"
        />
      </Section>

      <Section
        id="speaking-title"
        title="Speaking"
        link={
          speaking.parts.length > 0
            ? { href: "/speaking/history", label: "All Speaking attempts" }
            : undefined
        }
      >
        <LabProgress
          counts={speaking.parts.map(speakingPartText)}
          none={
            <>
              You haven’t saved an answer.{" "}
              <Link href="/speaking" className={textLink}>
                Open the Speaking Lab
              </Link>
            </>
          }
          estimates={speaking.assessments.map((entry) => ({
            id: `speaking-${entry.attemptId}`,
            href: speakingAttemptHref(entry.attemptId),
            name: entry.question,
            details: speakingEstimate(entry, now),
          }))}
          compared="on the rated answer before it"
        />
      </Section>

      <Section
        id="reading-title"
        title="Reading"
        link={
          reading.counts.attempts > 0
            ? { href: "/reading/history", label: "All Reading attempts" }
            : undefined
        }
      >
        <ReadingProgress reading={reading} now={now} />
      </Section>

      <Section id="activity-title" title="Recent activity">
        <AttemptList>
          {activity.map((event, i) => {
            const { name, details, href } = activityRow(event, now);
            return (
              <AttemptRow
                key={`${event.kind}-${event.at.getTime()}-${i}`}
                id={`activity-${i}`}
                href={href}
                name={name}
                details={[details]}
              />
            );
          })}
        </AttemptList>
      </Section>
    </>
  );
}

/**
 * Progress (P12.4–P12.6, SPEC P1, P2): numbers and lists from the learner's own records, at most
 * one small trend, and no percentages, streaks or combined scores. What each number means is in
 * docs/ARCHITECTURE.md §9.2.
 */
export function ProgressView({
  progress,
  now,
}: {
  /** Null before the learner has done anything; "unavailable" when it couldn't be read. */
  progress: Progress | null | "unavailable";
  now: Date;
}) {
  const { label, description } = getNavEntry("progress");
  return (
    <PageContainer className="space-y-10">
      <PageHeader title={label} description={description} />
      <div className="max-w-reading min-w-0 space-y-10">
        {progress === "unavailable" ? (
          <Callout tone="danger" title="Your progress isn’t available right now" role="alert">
            <p>Something went wrong on our side. Your work is safe; please try again.</p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href="/progress">Try again</Link>
            </Button>
          </Callout>
        ) : progress === null ? (
          <FirstUse />
        ) : (
          <Overview progress={progress} now={now} />
        )}
      </div>
    </PageContainer>
  );
}
