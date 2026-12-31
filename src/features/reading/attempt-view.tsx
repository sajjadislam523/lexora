import Link from "next/link";

import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import type { PassageLanguage } from "@/reading/passage-language";
import { hasLetters } from "@/reading/questions";
import type { ReadingAttemptWithPassage } from "@/server/repositories/reading-attempts";

import { AnswerSheet } from "./answer-sheet";
import { attemptHref, sittingHref } from "./attempt-presentation";
import { AttemptWorkspace } from "./attempt-workspace";
import { passageFacts, passageHref, passageLength, READING_HREF } from "./passage-presentation";
import { PassageText } from "./passage-text";
import { ReadingTimer } from "./reading-timer";
import { ResultSheet } from "./result-sheet";

/**
 * One of the learner's attempts (P31.3): the passage beside the questions, or beside the result once
 * the answers are checked (P31.4).
 */
export function ReadingAttemptView({
  attempt,
  passage,
  result,
  expressions,
  sitting = null,
  canStartAgain,
  now,
}: Omit<ReadingAttemptWithPassage, "sittingId"> & {
  /** A checked attempt's useful expressions (P32.3). Null when they couldn't be read. */
  expressions: PassageLanguage[] | null;
  /** The full practice it was part of (P35.3): handed in, or the page wouldn't show it. */
  sitting?: { id: string; position: number; firstNumber: number } | null;
  /** Whether the learner may still attempt the passage: false once it is retired. */
  canStartAgain: boolean;
  now: Date;
}) {
  return (
    <PageContainer className="space-y-6">
      <div className="space-y-4">
        {sitting ? (
          <BackLink href={sittingHref(sitting.id)}>Your full practice</BackLink>
        ) : (
          <BackLink href={passageHref(passage.id)}>About this passage</BackLink>
        )}
        <PageHeader
          eyebrow={
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-overline text-subtle-foreground">
                {sitting ? `Full practice, passage ${sitting.position}` : "Your attempt"}
              </p>
              {passage.status === "draft" ? <DraftBadge /> : null}
            </div>
          }
          title={passage.title}
          description={`${passageFacts(passage)} · ${passageLength(passage)}`}
        />
      </div>
      <AttemptWorkspace
        passage={
          <PassageText paragraphs={passage.paragraphs} lettered={hasLetters(passage.groups)} />
        }
        timer={
          result ? null : (
            <ReadingTimer
              key={attempt.id}
              attemptId={attempt.id}
              suggestedMinutes={passage.suggestedMinutes}
              initialElapsedSeconds={attempt.elapsedSeconds}
            />
          )
        }
        // A checked attempt opens on its score.
        initialView={result ? "questions" : "passage"}
        questions={
          result ? (
            <ResultSheet
              attemptId={attempt.id}
              passageId={passage.id}
              groups={passage.groups}
              result={result}
              elapsedSeconds={sitting ? null : attempt.elapsedSeconds}
              firstNumber={sitting?.firstNumber}
              expressions={expressions}
              canStartAgain={canStartAgain}
              now={now}
            />
          ) : (
            <AnswerSheet
              key={attempt.id}
              attemptId={attempt.id}
              groups={passage.groups}
              paragraphCount={passage.paragraphs.length}
              initialAnswers={attempt.answers}
              initialRevision={attempt.revision}
              suggestedMinutes={passage.suggestedMinutes}
              initialElapsedSeconds={attempt.elapsedSeconds}
            />
          )
        }
      />
    </PageContainer>
  );
}

/** Shown when the attempt couldn't be read: an outage, not a missing attempt. */
export function ReadingAttemptUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={READING_HREF}>Reading Lab</BackLink>
        <PageHeader title="Reading attempt" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This attempt isn’t available right now" role="alert">
          <p>Something went wrong on our side. Your saved answers are safe; please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={attemptHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
