import Link from "next/link";

import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TEST_MINUTES, TEST_PASSAGES, TEST_QUESTIONS } from "@/reading/schema/vocabulary";
import type { ReadingTest } from "@/server/repositories/reading-sittings";

import { sittingHref, testHref } from "./attempt-presentation";
import type { OpenSitting } from "./load-sittings";
import { READING_HREF } from "./passage-presentation";
import { StartSittingButton } from "./start-sitting-button";

/** "3 passages · 40 questions · 60 minutes". */
export const TEST_FACTS = `${TEST_PASSAGES} passages · ${TEST_QUESTIONS} questions · ${TEST_MINUTES} minutes`;

const RULES = [
  "The clock starts when you press the button, and it can’t be paused. It keeps running if you close the page.",
  "You can move between the passages at any time. Your answers save as you go.",
  "You hand in all three passages together. Until then, nothing is checked.",
  "When the time is over, nothing is locked. You can go on, and your result shows your score within the time and at the end.",
];

/** A full practice's page (P35.3): the rules, before anything starts. */
export function ReadingTestView({ test, open }: { test: ReadingTest; open: OpenSitting }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={READING_HREF}>Reading Lab</BackLink>
        <PageHeader
          eyebrow={
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-overline text-subtle-foreground">Full reading practice</p>
              {test.status === "draft" ? <DraftBadge /> : null}
            </div>
          }
          title={test.title}
          description={TEST_FACTS}
        />
      </div>
      <div className="max-w-reading min-w-0 space-y-4">
        <Card>
          <CardContent className="space-y-3">
            <h2 className="type-subheading text-foreground">Before you start</h2>
            <ul className="list-disc space-y-2 pl-5 type-body text-foreground">
              {RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <p className="type-caption text-muted-foreground">
              A second sitting on the same passages is easier, because you’ve seen the answers.
            </p>
          </CardContent>
        </Card>
        {open === "unavailable" ? (
          <p className="type-caption text-muted-foreground">
            We couldn’t check whether you’ve already started. If you have, the button opens that
            sitting.
          </p>
        ) : null}
        {open && open !== "unavailable" ? (
          <div className="space-y-3">
            <p id="open-sitting" className="type-caption text-muted-foreground">
              You’ve already started, and the clock is running or over.
            </p>
            <Button asChild size="lg">
              <Link href={sittingHref(open.id)} aria-describedby="open-sitting">
                Continue your practice
              </Link>
            </Button>
          </div>
        ) : (
          <StartSittingButton testId={test.id} />
        )}
      </div>
    </PageContainer>
  );
}

/** Shown when the test couldn't be read: an outage, not a missing test. */
export function ReadingTestUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={READING_HREF}>Reading Lab</BackLink>
        <PageHeader title="Full reading practice" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This practice isn’t available right now" role="alert">
          <p>Something went wrong on our side. Please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={testHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
