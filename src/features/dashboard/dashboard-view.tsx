import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";

import { CATEGORY_BY_KIND } from "@/components/language/card-props";
import { AttemptList, AttemptRow } from "@/components/lexora/attempt-list";
import { BankLine } from "@/components/lexora/bank-line";
import { Callout } from "@/components/lexora/callout";
import { LanguageRow } from "@/components/lexora/language-row";
import { MistakeList } from "@/components/lexora/mistake-list";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { daysAgo } from "@/learning/days-ago";
import type { NextReview } from "@/learning/status";
import type { Home, HomeReady } from "@/server/learning/home";
import type { UnfinishedAttempt } from "@/server/repositories/progress";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "Your next review is in 2 days." — whole days, as the bank says it. */
function nextReviewSentence(next: NextReview | null) {
  return next && !next.due
    ? `Your next review is in ${plural(next.days, "day")}.`
    : "Nothing is scheduled yet.";
}

/** "3 meanings", or "200 or more meanings" when the backlog may be larger than the pool. */
function readyCount(ready: Extract<HomeReady, { kind: "session" }>) {
  return ready.atLeast ? `${ready.count} or more meanings` : plural(ready.count, "meaning");
}

/** The header line: what is ready to review, or when the next review comes. */
function readySentence(ready: HomeReady) {
  if (ready.kind === "caught_up") {
    return `Nothing is due right now. ${nextReviewSentence(ready.nextReview)}`;
  }
  return `${readyCount(ready)} ${ready.count === 1 && !ready.atLeast ? "is" : "are"} ready to review.`;
}

/** What is left to do, and when the learner last did some of it. */
function unfinishedText(attempt: UnfinishedAttempt, now: Date) {
  const when = daysAgo(attempt.updatedAt, now);
  switch (attempt.lab) {
    case "writing":
      return `Writing · Edited ${when}`;
    case "speaking":
      return `Speaking · Saved ${when}, not rated yet`;
    case "reading":
      return `Reading · ${attempt.answered} of ${attempt.questions} answered · Edited ${when}`;
  }
}

/** The one unfinished attempt worth going back to, as one line (P12.7). Never a list or a button. */
function ContinueAttempt({ attempt, now }: { attempt: UnfinishedAttempt; now: Date }) {
  return (
    <section aria-labelledby="continue-title">
      <SectionHeading id="continue-title" title="Continue where you left off" />
      <AttemptList>
        <AttemptRow
          id="unfinished"
          href={`/${attempt.lab}/${attempt.lab === "reading" && attempt.sitting ? "sittings" : "attempts"}/${attempt.attemptId}`}
          name={attempt.title}
          details={[unfinishedText(attempt, now)]}
        />
      </AttemptList>
    </section>
  );
}

/**
 * The next session's reasons, in Practice's words and order: "2 meanings: Missed last time."
 * Muted secondary text under the ready count.
 */
function SessionReasons({ reasons }: { reasons: { text: string; count: number }[] }) {
  return (
    <div className="type-caption text-muted-foreground">
      <p id="next-session" className="type-label text-foreground">
        Your next session
      </p>
      <ul aria-labelledby="next-session" className="mt-1 space-y-0.5">
        {reasons.map((reason) => (
          <li key={reason.text}>
            {plural(reason.count, "meaning")}: {reason.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SectionHeading({
  id,
  title,
  link,
}: {
  id: string;
  title: string;
  link?: { href: string; label: string };
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 id={id} className="type-heading text-foreground">
        {title}
      </h2>
      {link ? (
        <Link
          href={link.href}
          className="-my-1 rounded-sm py-1 type-label text-ink hover:underline"
        >
          {link.label}
        </Link>
      ) : null}
    </div>
  );
}

function VerificationReminder({ email }: { email: string }) {
  return (
    <Callout tone="info" title="Verify your email when it suits you">
      We sent a link to <span className="font-medium wrap-break-word">{email}</span>. Everything in
      Lexora works in the meantime. Need a new link?{" "}
      <Link href="/settings#account-title" className="font-medium text-ink hover:underline">
        Send one from Settings
      </Link>
      .
    </Callout>
  );
}

function FindLanguage({ variant = "outline" }: { variant?: "outline" | "default" }) {
  return (
    <Button asChild variant={variant}>
      <Link href="/finder">
        <Search data-icon="inline-start" />
        Find language
      </Link>
    </Button>
  );
}

function StartReview() {
  return (
    <Button asChild>
      <Link href="/practice">
        Start review
        <ArrowRight data-icon="inline-end" />
      </Link>
    </Button>
  );
}

/**
 * The learner's Home (Phase 5 specification §18; Phase 7.4, decision #94): what is ready to
 * review and why — the session Practice will open — the bank line as linked filter counts,
 * recurring mistakes and the latest saves, all read from the learner's own data. With nothing
 * saved, one sentence on what the bank does and where to start. The only review action opens
 * /practice; nothing here offers a review before it's due.
 */
export function DashboardView({
  firstName,
  home,
  now,
  unverifiedEmail,
}: {
  firstName?: string;
  /** Null when the learner's data couldn't be read. */
  home: Home | null;
  /** When `home` was read. */
  now: Date;
  /** The account email, while it is unverified. A reminder only — nothing is locked. */
  unverifiedEmail?: string;
}) {
  const reminder = unverifiedEmail ? <VerificationReminder email={unverifiedEmail} /> : null;

  if (!home) {
    return (
      <PageContainer className="space-y-10">
        <PageHeader title={firstName ? `Welcome back, ${firstName}` : "Welcome back"} />
        {reminder}
        <Callout tone="danger" title="Your Home isn’t available right now" role="alert">
          <p>Something went wrong on our side. Your saved language is safe; please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href="/home">Try again</Link>
          </Button>
        </Callout>
      </PageContainer>
    );
  }

  if (home.kind === "empty") {
    return (
      <PageContainer className="space-y-10">
        <PageHeader
          title={firstName ? `Welcome to Lexora, ${firstName}` : "Welcome to Lexora"}
          description="Save language from the Finder to start reviewing it."
          actions={<FindLanguage variant="default" />}
        />
        {reminder}
        <section
          aria-labelledby="start-bank"
          className="max-w-reading rounded-lg bg-highlight p-5 sm:p-6"
        >
          <h2 id="start-bank" className="type-heading text-highlight-foreground">
            Start your language bank
          </h2>
          <p className="mt-2 type-body text-foreground">
            Describe what you want to say in the Finder, then save the meanings worth remembering.
            Each one goes into your language bank and comes back for a short review when it’s due.
          </p>
        </section>
        {home.unfinished ? (
          <div className="max-w-reading">
            <ContinueAttempt attempt={home.unfinished} now={now} />
          </div>
        ) : null}
      </PageContainer>
    );
  }

  const { ready, bank, recent, mistakes, unfinished } = home;
  const session = ready.kind === "session" ? ready : null;
  return (
    <PageContainer className="space-y-10">
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        description={readySentence(ready)}
        actions={
          <>
            <FindLanguage />
            {session ? <StartReview /> : null}
          </>
        }
      />
      {reminder}

      <div className="max-w-reading min-w-0 space-y-10">
        <section
          aria-labelledby="ready-title"
          className="space-y-4 rounded-lg bg-highlight p-5 sm:p-6"
        >
          <div>
            <p className="type-overline text-muted-foreground">Ready to review</p>
            <h2 id="ready-title" className="mt-1.5 type-heading text-highlight-foreground">
              {session ? `${readyCount(session)} ready now` : "Nothing is due right now"}
            </h2>
            <p className="mt-1 type-body text-foreground">
              {session
                ? "A session takes up to five, one exercise each."
                : nextReviewSentence(ready.kind === "caught_up" ? ready.nextReview : null)}
            </p>
          </div>
          {session ? <SessionReasons reasons={session.reasons} /> : null}
          {session ? (
            <StartReview />
          ) : (
            <Button asChild variant="outline">
              <Link href="/bank">Open language bank</Link>
            </Button>
          )}
        </section>

        {unfinished ? <ContinueAttempt attempt={unfinished} now={now} /> : null}

        <section aria-labelledby="bank-title">
          <SectionHeading
            id="bank-title"
            title="Your language bank"
            link={{ href: "/bank", label: "Open language bank" }}
          />
          <BankLine links={bank} />
        </section>

        {mistakes.length > 0 ? (
          <section aria-labelledby="mistakes-title">
            <SectionHeading id="mistakes-title" title="Recurring mistakes" />
            <MistakeList mistakes={mistakes} />
          </section>
        ) : null}

        {recent.length > 0 ? (
          <section aria-labelledby="recent-title">
            <SectionHeading id="recent-title" title="Recently saved" />
            <div className="rounded-lg border border-border bg-card p-1">
              {recent.map((row) => (
                <LanguageRow
                  key={row.senseId}
                  href={row.href}
                  term={row.senseLabel ? `${row.term} (${row.senseLabel})` : row.term}
                  category={CATEGORY_BY_KIND[row.kind]}
                  context={row.context}
                  status={row.status}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </PageContainer>
  );
}
