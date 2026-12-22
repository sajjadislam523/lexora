import { type LucideIcon, MessageCircle, MessagesSquare, Timer } from "lucide-react";
import { Suspense } from "react";

import {
  AttemptList,
  AttemptListSkeleton,
  AttemptRow,
  RecentAttemptsHeading,
} from "@/components/lexora/attempt-list";
import { PageHeader } from "@/components/lexora/page-header";
import { Tile } from "@/components/lexora/tile";
import { getNavEntry } from "@/components/shell/navigation";
import { PageContainer } from "@/components/shell/page-container";
import type { SpeakingAttemptSummary } from "@/server/repositories/speaking-attempts";
import { SPEAKING_PARTS, type SpeakingPart } from "@/speaking/schema/vocabulary";

import { attemptHref, HISTORY_HREF, recentAttemptDetails } from "./attempt-presentation";
import { AttemptsUnavailable, NoAttempts } from "./attempts-states";
import { libraryHref, partDescription, partLabel } from "./question-library";

const PART_ICONS: Record<SpeakingPart, LucideIcon> = {
  part_1: MessageCircle,
  part_2: Timer,
  part_3: MessagesSquare,
};

/** The three parts, opening their question libraries. */
function SpeakingPartSelector() {
  return (
    <section aria-labelledby="parts-title">
      <h2 id="parts-title" className="mb-3 type-heading text-foreground">
        Test parts
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {SPEAKING_PARTS.map((part) => (
          <Tile
            key={part}
            icon={PART_ICONS[part]}
            title={partLabel(part)}
            description={partDescription(part)}
            href={libraryHref(part)}
          />
        ))}
      </div>
    </section>
  );
}

/** The learner's latest attempts, opening their own pages. */
export function RecentAttempts({
  attempts,
  now,
}: {
  /** Newest first. Null when they couldn't be read. */
  attempts: SpeakingAttemptSummary[] | null;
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
        <AttemptsUnavailable retryHref="/speaking" />
      ) : attempts.length === 0 ? (
        <NoAttempts />
      ) : (
        <AttemptList>
          {attempts.map((attempt) => (
            <AttemptRow
              key={attempt.id}
              id={attempt.id}
              href={attemptHref(attempt.id)}
              name={attempt.question}
              details={recentAttemptDetails(attempt, now)}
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
      <AttemptListSkeleton
        label="Loading your recent attempts…"
        captionLines={1}
        withStatus={false}
      />
    </div>
  );
}

async function StreamedRecentAttempts({
  attempts,
  now,
}: {
  attempts: Promise<SpeakingAttemptSummary[] | null>;
  now: Date;
}) {
  return <RecentAttempts attempts={await attempts} now={now} />;
}

/**
 * The Speaking Lab's start page (P11.1), built like the Writing Lab's: the three parts, opening
 * their question libraries, go out at once; the learner's latest attempts stream in place of a
 * skeleton.
 */
export function SpeakingDashboard({
  attempts,
  now,
}: {
  /** Newest first. Null when they couldn't be read. A promise, so the parts don't wait for it. */
  attempts: Promise<SpeakingAttemptSummary[] | null>;
  now: Date;
}) {
  const { label, description } = getNavEntry("speaking");
  return (
    <PageContainer className="space-y-10">
      <PageHeader title={label} description={description} />
      <div className="max-w-reading min-w-0 space-y-10">
        <SpeakingPartSelector />
        <Suspense fallback={<RecentAttemptsSkeleton />}>
          <StreamedRecentAttempts attempts={attempts} now={now} />
        </Suspense>
      </div>
    </PageContainer>
  );
}
