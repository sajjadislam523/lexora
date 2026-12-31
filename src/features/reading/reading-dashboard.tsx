import { BookOpenText } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { EmptyState } from "@/components/lexora/empty-state";
import { PageHeader } from "@/components/lexora/page-header";
import { getNavEntry } from "@/components/shell/navigation";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ReadingAttemptSummary } from "@/server/repositories/reading-attempts";
import type { ReadingPassageSummary } from "@/server/repositories/reading-passages";
import type { ReadingTest } from "@/server/repositories/reading-sittings";

import { testHref } from "./attempt-presentation";
import { passageFacts, passageHref, passageLength, READING_HREF } from "./passage-presentation";
import { RecentAttempts, RecentAttemptsSkeleton } from "./recent-attempts";
import { TEST_FACTS } from "./test-view";

/** A card that is one link to its page. */
function LabCard({
  href,
  title,
  children,
}: {
  href: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="relative h-full transition-[border-color,box-shadow] duration-120 ease-standard hover:border-border-strong hover:shadow-sm has-[a[data-card-link]:focus-visible]:ring-2 has-[a[data-card-link]:focus-visible]:ring-ring">
      <CardContent className="space-y-1">
        <h3 className="type-subheading wrap-break-word text-foreground">
          <Link
            href={href}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:rounded-lg"
          >
            {title}
          </Link>
        </h3>
        {children}
      </CardContent>
    </Card>
  );
}

function PassageCard({ passage }: { passage: ReadingPassageSummary }) {
  return (
    <LabCard href={passageHref(passage.id)} title={passage.title}>
      <p className="type-body text-foreground">{passage.summary}</p>
      <p className="type-caption text-muted-foreground">{passageFacts(passage)}</p>
      <p className="type-caption text-muted-foreground">{passageLength(passage)}</p>
      {passage.status === "draft" ? <DraftBadge className="mt-2" /> : null}
    </LabCard>
  );
}

function Passages({ passages }: { passages: ReadingPassageSummary[] | null }) {
  if (passages === null) {
    return (
      <Callout tone="danger" title="The passages aren’t available right now" role="alert">
        <p>Something went wrong on our side. Please try again.</p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link href={READING_HREF}>Try again</Link>
        </Button>
      </Callout>
    );
  }
  if (passages.length === 0) {
    return (
      <EmptyState
        icon={BookOpenText}
        title="No passages yet"
        description="Passages appear here once they’ve been reviewed."
      />
    );
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {passages.map((passage) => (
        <li key={passage.id}>
          <PassageCard passage={passage} />
        </li>
      ))}
    </ul>
  );
}

async function StreamedRecentAttempts({
  attempts,
  now,
}: {
  attempts: Promise<ReadingAttemptSummary[] | null>;
  now: Date;
}) {
  return <RecentAttempts attempts={await attempts} now={now} />;
}

/**
 * The Reading Lab's start page (P31.2): the passages a learner may see, then the learner's latest
 * attempts, streamed in place of a skeleton.
 */
export function ReadingDashboard({
  passages,
  tests,
  attempts,
  now,
}: {
  /** Null when they couldn't be read. */
  passages: ReadingPassageSummary[] | null;
  /** Full practices (P35.3). Their section shows only when there is one. */
  tests: ReadingTest[];
  /** Newest first. Null when they couldn't be read. A promise, so the passages don't wait for it. */
  attempts: Promise<ReadingAttemptSummary[] | null>;
  now: Date;
}) {
  const { label, description } = getNavEntry("reading");
  return (
    <PageContainer className="space-y-10">
      <PageHeader title={label} description={description} />
      <div className="max-w-reading min-w-0 space-y-10">
        <section aria-labelledby="passages-title">
          <h2 id="passages-title" className="mb-3 type-heading text-foreground">
            Passages
          </h2>
          <Passages passages={passages} />
        </section>
        {tests.length > 0 ? (
          <section aria-labelledby="tests-title">
            <h2 id="tests-title" className="mb-3 type-heading text-foreground">
              Full practice
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {tests.map((test) => (
                <li key={test.id}>
                  <LabCard href={testHref(test.id)} title={test.title}>
                    <p className="type-body text-foreground">
                      One sitting against the clock, with passages you won’t find above.
                    </p>
                    <p className="type-caption text-muted-foreground">{TEST_FACTS}</p>
                    {test.status === "draft" ? <DraftBadge className="mt-2" /> : null}
                  </LabCard>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <Suspense fallback={<RecentAttemptsSkeleton />}>
          <StreamedRecentAttempts attempts={attempts} now={now} />
        </Suspense>
      </div>
    </PageContainer>
  );
}
