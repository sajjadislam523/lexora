import { CalendarCheck, Search } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { EmptyState } from "@/components/lexora/empty-state";
import { FilterChipLink } from "@/components/lexora/filter-chip";
import { PageHeader } from "@/components/lexora/page-header";
import { Button } from "@/components/ui/button";
import type { PracticeFocus } from "@/learning/exercises";
import type { ReviewSession as Session } from "@/server/learning/review";

import { DRILL_NOUN, PRACTICE_LINKS, practicePath } from "./practice-path";
import { ReviewSession } from "./review-session";

const HEADER = {
  title: "Practice",
  description: "Short reviews of the language you’ve saved, when each one is due.",
};

/** "All due · Prepositions · Collocations": the default session and the drills (Phase 15 §3). */
function FocusLinks({ focus }: { focus: PracticeFocus | undefined }) {
  return (
    <nav aria-label="What to practise">
      <ul className="flex flex-wrap gap-2">
        {PRACTICE_LINKS.map((link) => (
          <li key={link.label}>
            <FilterChipLink href={practicePath(link.focus)} current={link.focus === focus}>
              {link.label}
            </FilterChipLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** When the next review is, if there is one to name. */
function nextReviewIn(nextReview: Extract<Session, { kind: "caught_up" }>["nextReview"]) {
  return nextReview && !nextReview.due
    ? `${nextReview.days} ${nextReview.days === 1 ? "day" : "days"}`
    : null;
}

/**
 * Practice (Phase 5 specification §14, §15): the learner's review session, or why there isn't
 * one, for everything due or for a drill (Phase 15 §3). No counts are invented: "caught up" names
 * the next review only when there is one.
 */
export function PracticeView({
  session,
  focus,
  loadedAt,
}: {
  session: Session;
  focus?: PracticeFocus;
  loadedAt: string;
}) {
  if (session.kind === "session") {
    // A new load (Review 5 more, a refresh) starts a new session; the URL keeps the focus.
    return (
      <div className="space-y-6">
        <FocusLinks focus={focus} />
        <ReviewSession key={loadedAt} items={session.items} more={session.more} focus={focus} />
      </div>
    );
  }
  if (session.kind === "empty") {
    return (
      <div className="space-y-8">
        <PageHeader {...HEADER} />
        <FocusLinks focus={focus} />
        <EmptyState
          icon={Search}
          title="Nothing to review yet"
          description="Save language from the Finder to start reviewing it."
          action={
            <Button asChild>
              <Link href="/finder">Find language</Link>
            </Button>
          }
        />
      </div>
    );
  }
  const next = nextReviewIn(session.nextReview);
  return (
    <div className="space-y-8">
      <PageHeader {...HEADER} />
      <FocusLinks focus={focus} />
      <EmptyState
        icon={CalendarCheck}
        title={
          focus ? `No ${DRILL_NOUN[focus]} practice is due right now` : "Nothing is due right now"
        }
        description={
          focus
            ? next
              ? `The next one is in ${next}.`
              : `Nothing you’ve saved has ${DRILL_NOUN[focus]} practice coming up.`
            : next
              ? `Your next review is in ${next}.`
              : "You’re up to date with everything you’ve saved."
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/bank">Open language bank</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/finder">Find language</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}

/** The session couldn't be read: say so, without details, and offer another try. */
export function PracticeError({ focus }: { focus?: PracticeFocus }) {
  return (
    <div className="space-y-8">
      <PageHeader {...HEADER} />
      <Callout tone="danger" title="Practice isn’t available right now" role="alert">
        <p>Nothing was lost: your saved language and its schedule are unchanged.</p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link href={practicePath(focus)}>Try again</Link>
        </Button>
      </Callout>
    </div>
  );
}
