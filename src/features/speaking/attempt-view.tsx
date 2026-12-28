import Link from "next/link";

import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { PageHeader } from "@/components/lexora/page-header";
import { ModelAnswers } from "@/components/model-answers/model-answers";
import type { ModelAnswerView } from "@/writing/model-answer-views";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { daysAgo } from "@/learning/days-ago";
import type { AttemptedQuestion, SpeakingAttempt } from "@/server/repositories/speaking-attempts";
import type { ExpressionsUsed } from "@/server/speaking/used-expressions";
import type { SpeakingRatings } from "@/speaking/self-assessment";

import { AnswerComparison } from "./answer-comparison";
import { attemptHref, HISTORY_HREF } from "./attempt-presentation";
import { AttemptRecording } from "./attempt-recording";
import type { AnswerComparison as Comparison } from "./compare-answers";
import { CueCardPoints } from "./cue-card-points";
import { EditAssessment } from "./edit-assessment";
import { partLabel, questionFacts, questionHref } from "./question-library";
import { UsedExpressions } from "./used-expressions";

function ratingsOf(attempt: SpeakingAttempt): SpeakingRatings | null {
  const { fluencyRating, vocabularyRating, grammarRating, pronunciationRating } = attempt;
  // The database holds all four or none.
  return fluencyRating !== null &&
    vocabularyRating !== null &&
    grammarRating !== null &&
    pronunciationRating !== null
    ? { fluencyRating, vocabularyRating, grammarRating, pronunciationRating }
    : null;
}

/** One saved answer (P11.8, SPEC S5): play it back where this browser still has it, and reassess it. */
export function SpeakingAttemptView({
  attempt,
  question,
  comparison,
  expressions,
  modelAnswers,
  canPractiseAgain,
  now,
}: {
  attempt: SpeakingAttempt;
  question: AttemptedQuestion;
  /** Beside the learner's other answers to the question; null when they couldn't be read. */
  comparison: Comparison | null;
  /** The question's useful expressions in the saved transcript; null when they couldn't be read. */
  expressions: ExpressionsUsed | null;
  /** Lexora's answers to the question; null when they couldn't be read. */
  modelAnswers: ModelAnswerView[] | null;
  /** False when the question is no longer published. */
  canPractiseAgain: boolean;
  now: Date;
}) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={HISTORY_HREF}>Attempt history</BackLink>
        <PageHeader
          eyebrow={`Your attempt · Speaking ${partLabel(question.part)}`}
          title={question.question}
          description={`${questionFacts(question)} · Saved ${daysAgo(attempt.createdAt, now)}`}
        />
      </div>
      <div className="max-w-reading min-w-0 space-y-8">
        {question.cueCardPoints ? (
          <div className="rounded-lg border border-border bg-card p-5">
            <CueCardPoints points={question.cueCardPoints} />
          </div>
        ) : null}
        <section aria-labelledby="recording-title" className="space-y-3">
          <h2 id="recording-title" className="type-heading text-foreground">
            Recording
          </h2>
          {attempt.audioStorageKey ? (
            <AttemptRecording
              key={attempt.id}
              audioKey={attempt.audioStorageKey}
              seconds={attempt.durationSeconds}
            />
          ) : (
            <p className="type-body text-muted-foreground">
              You saved this attempt without a recording.
            </p>
          )}
        </section>
        <EditAssessment
          key={attempt.id}
          attemptId={attempt.id}
          saved={{
            ratings: ratingsOf(attempt),
            notes: attempt.notes,
            transcript: attempt.transcript,
          }}
        />
        <UsedExpressions found={expressions} />
        <AnswerComparison comparison={comparison} now={now} />
        <ModelAnswers answers={modelAnswers} lab="speaking" />
        {canPractiseAgain ? (
          <Button asChild variant="outline">
            <Link href={questionHref(question.id)}>Practise this question again</Link>
          </Button>
        ) : (
          <p className="type-body text-muted-foreground">
            This question is no longer in the library, so you can’t practise it again.
          </p>
        )}
      </div>
    </PageContainer>
  );
}

/** The attempt couldn't be read. Trying again loads the same page. */
export function SpeakingAttemptUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={HISTORY_HREF}>Attempt history</BackLink>
        <PageHeader title="Speaking attempt" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This attempt isn’t available right now" role="alert">
          <p>Something went wrong on our side. Your saved answer is safe; please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={attemptHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
