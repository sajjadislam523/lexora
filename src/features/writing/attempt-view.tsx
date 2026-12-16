import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import type { WritingAttemptWithPrompt } from "@/server/repositories/writing-attempts";

import { attemptHref, taskLabel } from "./attempt-presentation";
import { AttemptStatus } from "./attempt-status";
import { BackLink, PromptBrief } from "./prompt-brief";
import { promptFacts } from "./prompt-library";

/**
 * One of the learner's attempts (P9.4): what it answers and where it stands. The editor comes with
 * P9.5, so the page says writing isn't possible yet and shows nothing that looks as if it were. It
 * doesn't link to the prompt's page, which is a 404 once the prompt is retired.
 */
export function WritingAttemptView({ attempt, prompt }: WritingAttemptWithPrompt) {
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
      <div className="max-w-reading min-w-0 space-y-4">
        <Callout title="You can’t write here yet">
          <p>The editor isn’t built yet. This attempt is saved to your Writing Lab.</p>
        </Callout>
        <PromptBrief prompt={prompt} />
      </div>
    </PageContainer>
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
