import { BookOpenText } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { EmptyState } from "@/components/lexora/empty-state";
import { PageHeader } from "@/components/lexora/page-header";
import { getNavEntry } from "@/components/shell/navigation";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ReadingPassageSummary } from "@/server/repositories/reading-passages";

import { passageFacts, passageHref, passageLength, READING_HREF } from "./passage-presentation";

/** One passage. The whole card is one link to its page. */
function PassageCard({ passage }: { passage: ReadingPassageSummary }) {
  return (
    <Card className="relative h-full transition-[border-color,box-shadow] duration-120 ease-standard hover:border-border-strong hover:shadow-sm has-[a[data-card-link]:focus-visible]:ring-2 has-[a[data-card-link]:focus-visible]:ring-ring">
      <CardContent className="space-y-1">
        <h3 className="type-subheading wrap-break-word text-foreground">
          <Link
            href={passageHref(passage.id)}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:rounded-lg"
          >
            {passage.title}
          </Link>
        </h3>
        <p className="type-body text-foreground">{passage.summary}</p>
        <p className="type-caption text-muted-foreground">{passageFacts(passage)}</p>
        <p className="type-caption text-muted-foreground">{passageLength(passage)}</p>
        {passage.status === "draft" ? <DraftBadge className="mt-2" /> : null}
      </CardContent>
    </Card>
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

/** The Reading Lab's start page (P31.2): the passages a learner may see. */
export function ReadingDashboard({
  passages,
}: {
  /** Null when they couldn't be read. */
  passages: ReadingPassageSummary[] | null;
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
      </div>
    </PageContainer>
  );
}
