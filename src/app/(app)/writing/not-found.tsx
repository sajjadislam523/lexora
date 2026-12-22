import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { HISTORY_HREF } from "@/features/writing/attempt-presentation";

export const metadata: Metadata = { title: "Page not found" };

/**
 * The Writing Lab's 404 (P9.10a), inside the shell, for every `notFound()` on a Writing page: an
 * unknown, malformed, draft or retired prompt, and an unknown, malformed, deleted or another
 * learner's attempt. One page whatever the reason, so it never says whether something exists or
 * whose it is. A server component with no session read: the (app) layout has checked it, and Next
 * sends this file with every Writing page. Its `[...unknown]` route sends every other Writing URL
 * here too (P13.5).
 */
export default function WritingNotFound() {
  return (
    <PageContainer className="space-y-8">
      <PageHeader
        eyebrow="Page not found"
        title="This page isn’t in your Writing Lab"
        description="The link may be out of date, or the prompt or attempt is no longer available."
      />
      <div className="flex max-w-reading flex-wrap gap-2">
        <Button asChild>
          <Link href="/writing">Go to the Writing Lab</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={HISTORY_HREF}>See your attempt history</Link>
        </Button>
      </div>
    </PageContainer>
  );
}
