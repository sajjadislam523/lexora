import Link from "next/link";

import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { daysAgo } from "@/learning/days-ago";
import { QUESTION_TYPE_LABEL } from "@/reading/labels";
import { scoreByType } from "@/reading/sitting";
import type { ReadingSitting } from "@/server/repositories/reading-sittings";

import { attemptHref, scoreText, sittingHref, testHref } from "./attempt-presentation";
import { passageFacts, READING_HREF } from "./passage-presentation";
import { ResultHeading } from "./result-heading";
import { SittingWorkspace } from "./sitting-workspace";

/** One of the learner's sittings of a full practice (P35.3): the test, or its result. */
export function ReadingSittingView({ sitting, now }: { sitting: ReadingSitting; now: Date }) {
  return (
    <PageContainer className="space-y-6">
      <div className="space-y-4">
        <BackLink href={testHref(sitting.testId)}>About this practice</BackLink>
        <PageHeader
          eyebrow={
            <p className="type-overline text-subtle-foreground">
              {sitting.checkedAt ? "Your result" : "Your full practice"}
            </p>
          }
          title={sitting.title}
        />
      </div>
      {sitting.checkedAt ? (
        <SittingResult sitting={sitting} checkedAt={sitting.checkedAt} now={now} />
      ) : (
        <SittingWorkspace
          key={sitting.id}
          id={sitting.id}
          parts={sitting.parts}
          remainingMs={sitting.remainingMs}
        />
      )}
    </PageContainer>
  );
}

const MINUTE_MS = 60_000;

/** The score at the end and within the time, then each passage and each question type. */
function SittingResult({
  sitting: { id, parts, startedAt, endsAt, correctInTime },
  checkedAt,
  now,
}: {
  sitting: ReadingSitting;
  checkedAt: Date;
  now: Date;
}) {
  // A sitting that is handed in always has its three results.
  const results = parts.flatMap(({ attempt, passage, result }) =>
    result ? [{ attempt, passage, result }] : [],
  );
  const correct = results.reduce((n, { result }) => n + result.correctCount, 0);
  const total = results.reduce((n, { result }) => n + result.questionCount, 0);
  const limit = Math.round((endsAt.getTime() - startedAt.getTime()) / MINUTE_MS);
  const late = checkedAt > endsAt;
  const minutes = Math.max(1, Math.round((checkedAt.getTime() - startedAt.getTime()) / MINUTE_MS));
  const types = scoreByType(
    results.map(({ passage, result }) => ({ groups: passage.groups, questions: result.questions })),
  );

  return (
    <div className="max-w-reading min-w-0 space-y-10">
      <section aria-labelledby="questions-title" className="space-y-3">
        <ResultHeading attemptId={id}>{scoreText(correct, total)}</ResultHeading>
        {late ? (
          <p className="type-body text-foreground">
            Within the {limit} minutes, you had {scoreText(correctInTime ?? 0, total)}.
          </p>
        ) : (
          <p className="type-body text-foreground">
            You handed in after {minutes} {minutes === 1 ? "minute" : "minutes"}, within the time.
          </p>
        )}
        <p className="type-caption text-muted-foreground">
          Handed in {daysAgo(checkedAt, now)}. Your answers can’t be changed.
        </p>
        <p className="type-body text-foreground">
          One mark for each right answer. This is Lexora’s own practice, so the score isn’t an IELTS
          band.
        </p>
      </section>

      <section aria-labelledby="by-passage" className="space-y-3">
        <h2 id="by-passage" className="type-heading text-foreground">
          Your answers
        </h2>
        <ul className="space-y-3">
          {results.map(({ attempt, passage, result }, i) => (
            <li key={attempt.id}>
              <Card className="relative transition-[border-color,box-shadow] duration-120 ease-standard hover:border-border-strong hover:shadow-sm has-[a[data-card-link]:focus-visible]:ring-2 has-[a[data-card-link]:focus-visible]:ring-ring">
                <CardContent className="space-y-1">
                  <h3 className="type-subheading wrap-break-word text-foreground">
                    <Link
                      href={attemptHref(attempt.id)}
                      data-card-link
                      className="outline-none after:absolute after:inset-0 after:rounded-lg"
                    >
                      Passage {i + 1}: {passage.title}
                    </Link>
                  </h3>
                  <p className="type-body text-foreground">
                    {scoreText(result.correctCount, result.questionCount)}
                  </p>
                  <p className="type-caption text-muted-foreground">{passageFacts(passage)}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
        <p className="type-caption text-muted-foreground">
          Open a passage to see the reasons and its useful expressions.
        </p>
      </section>

      <section aria-labelledby="by-type" className="space-y-3">
        <h2 id="by-type" className="type-heading text-foreground">
          By question type
        </h2>
        <dl className="divide-y divide-border-subtle rounded-lg border border-border bg-card px-4">
          {types.map(({ type, correct: right, total: all }) => (
            <div key={type} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
              <dt className="type-body text-foreground">{QUESTION_TYPE_LABEL[type]}</dt>
              <dd className="type-label text-foreground tabular-nums">
                {right} of {all}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

/** Shown when the sitting couldn't be read: an outage, not a missing sitting. */
export function ReadingSittingUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={READING_HREF}>Reading Lab</BackLink>
        <PageHeader title="Full practice" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This practice isn’t available right now" role="alert">
          <p>
            Something went wrong on our side. Your saved answers are safe, but the clock keeps
            running; please try again.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={sittingHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
