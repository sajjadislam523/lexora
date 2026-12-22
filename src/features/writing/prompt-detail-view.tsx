import Link from "next/link";

import { BackLink } from "@/components/lexora/back-link";
import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import type { WritingPrompt } from "@/server/repositories/writing-prompts";

import {
  activityText,
  attemptHref,
  attemptStatusLabel,
  taskLabel,
  wordsText,
} from "./attempt-presentation";
import type { UnfinishedAttempt } from "./load-prompt-detail";
import { PromptBrief } from "./prompt-brief";
import { libraryHref, promptFacts, promptHref } from "./prompt-library";
import { StartAttemptButton } from "./start-attempt-button";

/**
 * Continue the unfinished attempt, or start one. With several unfinished, only the latest is
 * offered. The Writing Lab's page lists the five latest attempts on any prompt.
 */
function AttemptActions({
  promptId,
  unfinished,
  now,
}: {
  promptId: string;
  unfinished: UnfinishedAttempt;
  now: Date;
}) {
  const start = { promptId, returnTo: promptHref(promptId) };
  if (unfinished === null) return <StartAttemptButton {...start} />;
  if (unfinished === "unavailable") {
    return (
      <div className="space-y-3">
        <p className="type-caption text-muted-foreground">
          We couldn’t check for an attempt you’ve already started. Look in the{" "}
          <Link
            href="/writing"
            className="rounded-xs text-ink underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Writing Lab
          </Link>{" "}
          before starting another.
        </p>
        <StartAttemptButton {...start} />
      </div>
    );
  }
  const details = [
    attemptStatusLabel(unfinished.status),
    wordsText(unfinished.wordCount),
    activityText(unfinished, now),
  ];
  return (
    <div className="space-y-3">
      <p id="unfinished-attempt" className="type-caption text-muted-foreground">
        {details.join(" · ")}
      </p>
      <StartAttemptButton {...start} label="Start another attempt" variant="outline">
        <Button asChild size="lg">
          <Link href={attemptHref(unfinished.id)} aria-describedby="unfinished-attempt">
            Continue your attempt
          </Link>
        </Button>
      </StartAttemptButton>
    </div>
  );
}

/**
 * One Writing prompt (P9.3b): the question, the instructions, what it asks for and, in Task 1, its
 * chart, table or diagram. Then the learner's own attempt: continue it, or start one (P9.4, P9.4b).
 */
export function WritingPromptDetail({
  prompt,
  unfinished,
  now,
}: {
  prompt: WritingPrompt;
  unfinished: UnfinishedAttempt;
  now: Date;
}) {
  const task = taskLabel(prompt.taskType);
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href={libraryHref(prompt.taskType)}>{task} prompts</BackLink>
        <PageHeader
          eyebrow={
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-overline text-subtle-foreground">Writing {task}</p>
              {prompt.status === "draft" ? <DraftBadge /> : null}
            </div>
          }
          title={prompt.title}
          description={promptFacts({ ...prompt, visualKind: prompt.visual?.kind ?? null })}
        />
      </div>
      <div className="max-w-reading min-w-0 space-y-4">
        <PromptBrief prompt={prompt} />
        <AttemptActions promptId={prompt.id} unfinished={unfinished} now={now} />
      </div>
    </PageContainer>
  );
}

/** Shown when the prompt couldn't be read: an outage, not a missing prompt. */
export function WritingPromptUnavailable({ id }: { id: string }) {
  return (
    <PageContainer className="space-y-8">
      <div className="space-y-4">
        <BackLink href="/writing">Writing Lab</BackLink>
        <PageHeader title="Writing prompt" />
      </div>
      <div className="max-w-reading min-w-0">
        <Callout tone="danger" title="This prompt isn’t available right now" role="alert">
          <p>Something went wrong on our side. Please try again.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={promptHref(id)}>Try again</Link>
          </Button>
        </Callout>
      </div>
    </PageContainer>
  );
}
