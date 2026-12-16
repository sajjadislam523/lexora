import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { PageHeader } from "@/components/lexora/page-header";
import { TaskOneVisual } from "@/components/lexora/task-one-visual";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { WritingPrompt } from "@/server/repositories/writing-prompts";

import { taskLabel } from "./attempt-presentation";
import { libraryHref, promptFacts, promptHref, promptLength } from "./prompt-library";

function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    // In a block of its own, so the link's negative margin doesn't cancel the space below it.
    <div>
      <Link
        href={href}
        className="-my-1 inline-flex items-center gap-1.5 rounded-sm py-1 type-label text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {children}
      </Link>
    </div>
  );
}

/** What the learner works from: the question, how to answer it, and a Task 1 prompt's visual. */
function PromptBrief({ prompt }: { prompt: WritingPrompt }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-5">
          <section className="space-y-2">
            <h2 className="type-subheading text-foreground">Question</h2>
            <p className="type-reading wrap-break-word whitespace-pre-line text-foreground">
              {prompt.prompt}
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="type-subheading text-foreground">How to answer</h2>
            <p className="type-body wrap-break-word whitespace-pre-line text-foreground">
              {prompt.instructions}
            </p>
            <p className="type-label text-foreground">{promptLength(prompt)}</p>
          </section>
        </CardContent>
      </Card>
      {prompt.visual ? (
        <Card>
          {/* No padding of its own: the visual's tables are sized for a plain card on a phone. */}
          <CardContent>
            <TaskOneVisual visual={prompt.visual} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

/**
 * One Writing prompt (P9.3b): the question, the instructions, what it asks for and, in Task 1, its
 * chart, table or diagram. Starting an answer comes with P9.4, so the page says it can't yet.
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
        <p className="type-caption text-muted-foreground">
          The writing page isn’t built yet, so you can’t start an answer in Lexora yet.
        </p>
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
