import Link from "next/link";

import { FINISHED_ANSWER_ID, fieldText } from "@/components/analysis/show-place";
import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { ModelAnswers } from "@/components/model-answers/model-answers";
import type { ModelAnswerView } from "@/writing/model-answer-views";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { WritingAttemptWithPrompt } from "@/server/repositories/writing-attempts";
import type { SavedAssessment } from "@/writing/self-assessment";
import { countWords } from "@/writing/word-count";
import { timedText } from "@/writing/timer";

import { AnalysisPanel } from "./analysis-panel";
import { AnswerComparison } from "./answer-comparison";
import { activityText, attemptHref, taskLabel } from "./attempt-presentation";
import { AttemptStatus } from "./attempt-status";
import { FinishedAnswerHeading } from "./finished-notice";
import { PromptBrief } from "./prompt-brief";
import type { AnswerComparison as Comparison } from "./load-comparison";
import { promptFacts, promptHref } from "./prompt-library";
import { SelfAssessment } from "./self-assessment";
import { WordCountIndicator } from "./word-count-indicator";
import { WritingEditor } from "./writing-editor";

/**
 * One of the learner's attempts (P9.4): what it answers, then their answer, side by side from xl
 * (P9.5), then the Phase 10 sections: the check of the writing (P10.5a), the learner's self-
 * assessment (P10.7b), a completed attempt beside the others (Phase 24) and the model answers
 * (P10.8b). In one column they follow the answer; from xl they sit under the prompt while the
 * answer stays in view on the right. Only an attempt in progress can be edited, whatever has become
 * of its prompt. A finished one links to its prompt to start again (P10.9c), but only while the
 * prompt is visible: once it is retired, its page is a 404.
 */
export function WritingAttemptView({
  attempt,
  prompt,
  modelAnswers,
  assessments,
  comparison,
  canStartAgain,
  now,
}: WritingAttemptWithPrompt & {
  modelAnswers: ModelAnswerView[] | null;
  /** Newest first; null when they couldn't be read. */
  assessments: SavedAssessment[] | null;
  /** A completed attempt beside the learner's others; null when they couldn't be read. */
  comparison?: Comparison | null;
  /** Whether the prompt's own page is visible to the learner. */
  canStartAgain: boolean;
  now: Date;
}) {
  const facts = promptFacts({ ...prompt, visualKind: prompt.visual?.kind ?? null });
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/writing">Writing Lab</BackLink>
        <PageHeader
          eyebrow={
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-overline text-subtle-foreground">
                Writing {taskLabel(prompt.taskType)}
              </p>
              <AttemptStatus status={attempt.status} />
              {prompt.status === "draft" ? <DraftBadge /> : null}
            </div>
          }
          title={attempt.title ?? prompt.title}
          description={attempt.title ? `${prompt.title} · ${facts}` : facts}
        />
      </div>
      {/* From xl the answer spans both rows; the flexible second row takes its extra height, so the
          prompt's row never grows and the sections sit right under the prompt. */}
      <div className="grid max-w-reading gap-6 xl:max-w-none xl:grid-cols-2 xl:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          <PromptBrief prompt={prompt} />
        </div>
        {attempt.status === "draft" ? (
          // The key keeps one attempt's text out of another's editor.
          <WritingEditor
            key={attempt.id}
            attemptId={attempt.id}
            initialDraft={attempt.draft}
            initialRevision={attempt.revision}
            minimumWords={prompt.minimumWords}
            suggestedMinutes={prompt.suggestedMinutes}
            initialElapsedSeconds={attempt.elapsedSeconds}
          />
        ) : (
          <FinishedAnswer
            attempt={attempt}
            minimumWords={prompt.minimumWords}
            startAgainHref={canStartAgain ? promptHref(prompt.id) : null}
            now={now}
          />
        )}
        <div className="min-w-0 space-y-8 xl:col-start-1">
          <AnalysisPanel
            key={`analysis-${attempt.id}-${attempt.status}`}
            attemptId={attempt.id}
            finishedText={attempt.status === "draft" ? null : attempt.draft}
          />
          <SelfAssessment
            // A new attempt starts with an empty form.
            key={attempt.id}
            attemptId={attempt.id}
            taskType={prompt.taskType}
            assessments={assessments}
            now={now.toISOString()}
            canAssess={attempt.status !== "archived"}
          />
          {attempt.status === "completed" && comparison !== undefined ? (
            <AnswerComparison comparison={comparison} taskType={prompt.taskType} now={now} />
          ) : null}
          <ModelAnswers answers={modelAnswers} />
        </div>
      </div>
    </PageContainer>
  );
}

/**
 * A completed or archived attempt's text, which can't be changed, and how long it took. Its words
 * are counted from the text shown, not read from the stored count, so the two on this page always
 * agree. It is deleted from the history, never here.
 */
function FinishedAnswer({
  attempt,
  minimumWords,
  startAgainHref,
  now,
}: {
  attempt: WritingAttemptWithPrompt["attempt"];
  minimumWords: number;
  /** The prompt's page, or null while it isn't visible. */
  startAgainHref: string | null;
  now: Date;
}) {
  const { draft } = attempt;
  return (
    <Card className="min-w-0 self-start xl:col-start-2 xl:row-span-2 xl:row-start-1">
      <CardContent className="space-y-2">
        <FinishedAnswerHeading attemptId={attempt.id} />
        {draft ? <WordCountIndicator count={countWords(draft)} minimum={minimumWords} /> : null}
        <p className="type-caption text-muted-foreground">
          {activityText(attempt, now)} · {timedText(attempt.elapsedSeconds)}
        </p>
        <p className="type-caption text-muted-foreground">This attempt can’t be changed.</p>
        {draft ? (
          // Focusable from code only: the writing check selects words in it (P10.5b).
          <p
            id={FINISHED_ANSWER_ID}
            tabIndex={-1}
            className="rounded-xs type-reading wrap-break-word whitespace-pre-wrap text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {fieldText(draft)}
          </p>
        ) : (
          <p className="type-body text-foreground">You didn’t write anything in this attempt.</p>
        )}
        {startAgainHref ? (
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link href={startAgainHref}>Answer this prompt again</Link>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Shown when the attempt couldn't be read: an outage, not a missing attempt. */
export function WritingAttemptUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/writing">Writing Lab</BackLink>
        <PageHeader title="Writing attempt" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This attempt isn’t available right now" role="alert">
          <p>Something went wrong on our side. Please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={attemptHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
