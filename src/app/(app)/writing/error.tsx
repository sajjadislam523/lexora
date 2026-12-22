"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Callout } from "@/components/lexora/callout";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";

/**
 * The Writing Lab's error boundary (P9.10a), inside the shell: unexpected errors on any Writing
 * page. Failed reads have their own callouts and never reach it. _Try again_ calls `retry`, which
 * refreshes the router and then re-renders, so it can recover from a server error; `reset` only
 * re-renders what failed. It never shows the error's message, digest or stack, and logs nothing:
 * Next logs server errors with their digest, and a browser error's message could hold anything.
 */
export default function WritingError({
  retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  retry: () => void;
}) {
  // Next clears this boundary only when the path changes, so on /writing the link would do nothing.
  const onDashboard = usePathname() === "/writing";
  return (
    <PageContainer className="space-y-8">
      <PageHeader eyebrow="Writing Lab" title="Something went wrong" />
      <div className="max-w-reading min-w-0 space-y-4">
        <Callout role="alert" tone="danger" title="This page couldn’t be shown">
          It wasn’t something you did, and your saved writing is safe. Please try again.
        </Callout>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => retry()}>
            Try again
          </Button>
          {onDashboard ? null : (
            <Button asChild variant="ghost">
              <Link href="/writing">Go to the Writing Lab</Link>
            </Button>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
