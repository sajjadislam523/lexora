import { Mic } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { EmptyState } from "@/components/lexora/empty-state";
import { Button } from "@/components/ui/button";
import { SPEAKING_PARTS } from "@/speaking/schema/vocabulary";

import { entriesName, libraryHref, partLabel } from "./question-library";

/** No attempts yet: where to start one. */
export function NoAttempts() {
  return (
    <EmptyState
      icon={Mic}
      title="No attempts yet"
      description="The answers you save will appear here, newest first."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {SPEAKING_PARTS.map((part) => (
            <Button key={part} asChild variant="outline">
              <Link href={libraryHref(part)}>
                {partLabel(part)} {entriesName(part)}
              </Link>
            </Button>
          ))}
        </div>
      }
    />
  );
}

/** The attempts couldn't be read. Trying again loads the same page. */
export function AttemptsUnavailable({ retryHref }: { retryHref: string }) {
  return (
    <Callout tone="danger" title="Your attempts aren’t available right now" role="alert">
      <p>Something went wrong on our side. Your saved answers are safe; please try again.</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link href={retryHref}>Try again</Link>
      </Button>
    </Callout>
  );
}
