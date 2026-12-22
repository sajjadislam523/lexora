import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

/**
 * The Speaking Lab's 404, inside the shell, for every `notFound()` on a Speaking page, as in
 * Writing: one page whatever the reason, so it never says whether something exists or whose it is.
 */
export default function SpeakingNotFound() {
  return (
    <PageContainer className="space-y-8">
      <PageHeader
        eyebrow="Page not found"
        title="This page isn’t in your Speaking Lab"
        description="The link may be out of date, or the question or attempt is no longer available."
      />
      <Button asChild>
        <Link href="/speaking">Go to the Speaking Lab</Link>
      </Button>
    </PageContainer>
  );
}
