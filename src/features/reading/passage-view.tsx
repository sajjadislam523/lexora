import Link from "next/link";

import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ReadingPassage } from "@/server/repositories/reading-passages";

import { attemptHref, openAttemptText } from "./attempt-presentation";
import type { OpenAttempt } from "./load-attempts";
import {
  groupLine,
  passageFacts,
  passageHref,
  passageLength,
  READING_HREF,
  wordsLine,
} from "./passage-presentation";
import { StartAttemptButton } from "./start-attempt-button";

/**
 * Continue the open attempt, or start one. With several open, only the latest is offered; the
 * Reading Lab's page lists the latest attempts on any passage.
 */
function AttemptActions({
  passage,
  open,
  now,
}: {
  passage: ReadingPassage;
  open: OpenAttempt;
  now: Date;
}) {
  const start = { passageId: passage.id, returnTo: passageHref(passage.id) };
  if (open === null) return <StartAttemptButton {...start} />;
  if (open === "unavailable") {
    return (
      <div className="space-y-3">
        <p className="type-caption text-muted-foreground">
          We couldn’t check for an attempt you’ve already started. Look in the{" "}
          <Link
            href={READING_HREF}
            className="rounded-xs text-ink underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Reading Lab
          </Link>{" "}
          before starting another.
        </p>
        <StartAttemptButton {...start} />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p id="open-attempt" className="type-caption text-muted-foreground">
        {openAttemptText(open, passage.questionCount, now)}
      </p>
      <StartAttemptButton {...start} label="Start another attempt" variant="outline">
        <Button asChild size="lg">
          <Link href={attemptHref(open.id)} aria-describedby="open-attempt">
            Continue your attempt
          </Link>
        </Button>
      </StartAttemptButton>
    </div>
  );
}

/** One passage's page (P31.2): what it is about and what it asks for. The text opens in an attempt. */
export function ReadingPassageView({
  passage,
  open,
  now,
}: {
  passage: ReadingPassage;
  open: OpenAttempt;
  now: Date;
}) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={READING_HREF}>Reading Lab</BackLink>
        <PageHeader
          eyebrow={
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-overline text-subtle-foreground">Reading passage</p>
              {passage.status === "draft" ? <DraftBadge /> : null}
            </div>
          }
          title={passage.title}
          description={passage.summary}
        />
      </div>
      <div className="max-w-reading min-w-0 space-y-4">
        <Card>
          <CardContent className="space-y-3">
            <h2 className="type-subheading text-foreground">What you’ll do</h2>
            <ul className="space-y-1 type-body text-foreground">
              {passage.groups.map((group, i) => (
                <li key={i}>{groupLine(group)}</li>
              ))}
            </ul>
            <p className="type-caption text-muted-foreground">
              {passageFacts(passage)} · {wordsLine(passage.paragraphs)} · {passageLength(passage)}
            </p>
          </CardContent>
        </Card>
        <AttemptActions passage={passage} open={open} now={now} />
      </div>
    </PageContainer>
  );
}

/** Shown when the passage couldn't be read: an outage, not a missing passage. */
export function ReadingPassageUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={READING_HREF}>Reading Lab</BackLink>
        <PageHeader title="Reading passage" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This passage isn’t available right now" role="alert">
          <p>Something went wrong on our side. Please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={passageHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
