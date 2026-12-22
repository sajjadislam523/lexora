import Link from "next/link";

import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { SpeakingQuestion } from "@/server/repositories/speaking-questions";
import type { UsefulExpressions } from "@/server/speaking/useful-expressions";

import { CueCardPoints } from "./cue-card-points";
import { UsefulExpressionsPanel } from "./expressions-panel";
import {
  entriesName,
  libraryHref,
  partLabel,
  questionFacts,
  questionHref,
  questionLength,
} from "./question-library";
import { RecorderPanel } from "./recorder-panel";
import { SpeakingTimers } from "./speaking-timers";

/** What the learner answers: the card's points, how long to speak, and what may come next. */
function QuestionBrief({ question }: { question: SpeakingQuestion }) {
  const { cueCardPoints, followUpQuestions, relatedCard } = question;
  return (
    <Card>
      <CardContent className="space-y-5">
        {cueCardPoints ? <CueCardPoints points={cueCardPoints} /> : null}
        <p className="type-label text-foreground">{questionLength(question)}</p>
        {followUpQuestions.length > 0 ? (
          <section className="space-y-2">
            <h2 className="type-subheading text-foreground">
              {followUpQuestions.length === 1 ? "Follow-up question" : "Follow-up questions"}
            </h2>
            <ul className="list-disc space-y-1 pl-5 type-body text-foreground marker:text-subtle-foreground">
              {followUpQuestions.map((followUp) => (
                <li key={followUp} className="wrap-break-word">
                  {followUp}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {relatedCard ? (
          <p className="type-body text-muted-foreground">
            Follows the Part 2 card{" "}
            <Link
              href={questionHref(relatedCard.id)}
              className="rounded-xs text-ink underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {relatedCard.question}
            </Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** One Speaking question to practise (P11.3), with published language that helps to answer it. */
export function SpeakingQuestionView({
  learnerId,
  question,
  expressions,
}: {
  learnerId: string;
  question: SpeakingQuestion;
  /** Null when they couldn't be read. A promise: the panel streams after the question. */
  expressions: Promise<UsefulExpressions | null>;
}) {
  const part = partLabel(question.part);
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={libraryHref(question.part)}>
          {part} {entriesName(question.part)}
        </BackLink>
        <PageHeader
          eyebrow={
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-overline text-subtle-foreground">Speaking {part}</p>
              {question.status === "draft" ? <DraftBadge /> : null}
            </div>
          }
          title={question.question}
          description={questionFacts(question)}
        />
      </div>
      <div className="max-w-reading min-w-0 space-y-8">
        <QuestionBrief question={question} />
        {/* Keyed: Next keeps this page's components when a link opens another question. */}
        <SpeakingTimers
          key={question.id}
          preparationSeconds={question.preparationSeconds}
          speakingSeconds={question.speakingSeconds}
        />
        <RecorderPanel
          key={`recorder-${question.id}`}
          learnerId={learnerId}
          questionId={question.id}
        />
        <UsefulExpressionsPanel topic={question.topic} expressions={expressions} />
      </div>
    </PageContainer>
  );
}

/** Shown when the question couldn't be read: an outage, not a missing question. */
export function SpeakingQuestionUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/speaking">Speaking Lab</BackLink>
        <PageHeader title="Speaking question" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This question isn’t available right now" role="alert">
          <p>Something went wrong on our side. Please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={questionHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
