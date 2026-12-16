import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import type { WritingPrompt } from "@/server/repositories/writing-prompts";

import { taskLabel } from "./attempt-presentation";
import { BackLink, PromptBrief } from "./prompt-brief";
import { libraryHref, promptFacts, promptHref } from "./prompt-library";
import { StartAttemptButton } from "./start-attempt-button";

/**
 * One Writing prompt (P9.3b): the question, the instructions, what it asks for and, in Task 1, its
 * chart, table or diagram. Then the button that starts the learner's own attempt (P9.4).
 */
export function WritingPromptDetail({ prompt }: { prompt: WritingPrompt }) {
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
        <StartAttemptButton promptId={prompt.id} returnTo={promptHref(prompt.id)} />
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
