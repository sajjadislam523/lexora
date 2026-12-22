import { MessagesSquare } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { EmptyState } from "@/components/lexora/empty-state";
import { PageHeader } from "@/components/lexora/page-header";
import { TopicFilters } from "@/components/lexora/topic-filters";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TOPIC_LABEL } from "@/language/filter-labels";
import type { Topic } from "@/language/schema/vocabulary";
import type { SpeakingQuestion } from "@/server/repositories/speaking-questions";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";

import { CueCardPoints } from "./cue-card-points";
import type { QuestionLibrary } from "./load-question-library";
import {
  entriesName,
  groupByCard,
  libraryHref,
  partDescription,
  partLabel,
  questionFacts,
  questionHref,
  questionLength,
} from "./question-library";

/** One question, or one cue card with its points. The whole card is one link to its page. */
function QuestionCard({
  question,
  heading: Heading,
}: {
  question: SpeakingQuestion;
  /** Part 3's questions sit under their card's heading. */
  heading: "h2" | "h3";
}) {
  return (
    <Card className="relative h-full transition-[border-color,box-shadow] duration-120 ease-standard hover:border-border-strong hover:shadow-sm has-[a[data-card-link]:focus-visible]:ring-2 has-[a[data-card-link]:focus-visible]:ring-ring">
      <CardContent className="space-y-3">
        <Heading className="type-subheading wrap-break-word text-foreground">
          <Link
            href={questionHref(question.id)}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:rounded-lg"
          >
            {question.question}
          </Link>
        </Heading>
        {question.cueCardPoints ? <CueCardPoints points={question.cueCardPoints} /> : null}
        <div className="space-y-1">
          <p className="type-caption text-muted-foreground">{questionFacts(question)}</p>
          <p className="type-caption text-muted-foreground">{questionLength(question)}</p>
        </div>
        {question.status === "draft" ? <DraftBadge /> : null}
      </CardContent>
    </Card>
  );
}

function QuestionGrid({
  questions,
  heading,
}: {
  questions: SpeakingQuestion[];
  heading: "h2" | "h3";
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {questions.map((question) => (
        <li key={question.id}>
          <QuestionCard question={question} heading={heading} />
        </li>
      ))}
    </ul>
  );
}

/** Part 3: the questions under the Part 2 card they follow (SPEC S1). */
function QuestionGroups({ questions }: { questions: SpeakingQuestion[] }) {
  return (
    <div className="space-y-8">
      {groupByCard(questions).map(({ card, questions: grouped }) => {
        const id = `group-${card?.id ?? "other"}`;
        return (
          <section key={id} aria-labelledby={id} className="space-y-3">
            <div className="space-y-1">
              {card ? (
                <p className="type-overline text-subtle-foreground">After the Part 2 card</p>
              ) : null}
              <h2 id={id} className="type-heading wrap-break-word text-foreground">
                {card?.question ?? "Other questions"}
              </h2>
            </div>
            <QuestionGrid questions={grouped} heading="h3" />
          </section>
        );
      })}
    </div>
  );
}

function NoQuestions({ part }: { part: SpeakingPart }) {
  return (
    <EmptyState
      icon={MessagesSquare}
      title={`No ${partLabel(part)} ${entriesName(part)} yet`}
      description="They appear here once they’ve been reviewed. Until then, you can look up language for this part."
      action={
        <Button asChild variant="outline">
          <Link href={`/finder?use=speaking-${part.at(-1)}`}>
            Browse language for {partLabel(part)}
          </Link>
        </Button>
      }
    />
  );
}

function QuestionsError({ part, topic }: { part: SpeakingPart; topic: Topic | null }) {
  return (
    <Callout
      tone="danger"
      title={`The ${entriesName(part)} aren’t available right now`}
      role="alert"
    >
      <p>Something went wrong on our side. Please try again.</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link href={libraryHref(part, topic)}>Try again</Link>
      </Button>
    </Callout>
  );
}

function Questions({
  part,
  topic,
  questions,
}: {
  part: SpeakingPart;
  topic: Topic | null;
  questions: SpeakingQuestion[];
}) {
  if (questions.length === 0) return <NoQuestions part={part} />;
  const shown = topic ? questions.filter((question) => question.topic === topic) : questions;
  return (
    <>
      <TopicFilters items={questions} current={topic} href={(next) => libraryHref(part, next)} />
      {topic && shown.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-4 py-6 type-body text-muted-foreground">
          No {partLabel(part)} {entriesName(part)} about “{TOPIC_LABEL[topic]}” yet.{" "}
          <Link
            href={libraryHref(part)}
            className="rounded-xs text-ink underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Show all
          </Link>
        </p>
      ) : part === "part_3" ? (
        <QuestionGroups questions={shown} />
      ) : (
        <QuestionGrid questions={shown} heading="h2" />
      )}
    </>
  );
}

/**
 * A part's question library (P11.2), shared by /speaking/part-1, part-2 and part-3: the topic
 * filter and the questions a learner may see. Published ones only; drafts join them, labelled, in
 * local draft preview.
 */
export function QuestionLibraryView({ part, topic, questions }: QuestionLibrary) {
  return (
    <PageContainer className="space-y-8">
      <PageHeader title={`Speaking ${partLabel(part)}`} description={partDescription(part)} />
      <div className="max-w-reading min-w-0 space-y-6">
        {questions ? (
          <Questions part={part} topic={topic} questions={questions} />
        ) : (
          <QuestionsError part={part} topic={topic} />
        )}
      </div>
    </PageContainer>
  );
}
