import { FileText } from "lucide-react";
import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { DraftBadge } from "@/components/lexora/draft-badge";
import { EmptyState } from "@/components/lexora/empty-state";
import { FilterChipLink } from "@/components/lexora/filter-chip";
import { PageHeader } from "@/components/lexora/page-header";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TOPIC_LABEL } from "@/language/filter-labels";
import type { Topic } from "@/language/schema/vocabulary";
import type { WritingPromptSummary } from "@/server/repositories/writing-prompts";
import type { WritingTaskType } from "@/writing/schema/vocabulary";

import { taskLabel } from "./attempt-presentation";
import type { PromptLibrary } from "./load-prompt-library";
import {
  libraryHref,
  promptFacts,
  promptHref,
  promptLength,
  taskDescription,
  topicFilters,
} from "./prompt-library";

/** The topics as one row of links with their counts, as the bank's filters work. */
function TopicFilters({
  taskType,
  current,
  prompts,
}: {
  taskType: WritingTaskType;
  current: Topic | null;
  prompts: WritingPromptSummary[];
}) {
  return (
    <nav aria-label="Filter by topic">
      <ul className="flex flex-wrap gap-2">
        {topicFilters(prompts, current).map(({ topic, label, count }) => (
          <li key={label}>
            <FilterChipLink
              href={libraryHref(taskType, topic)}
              current={topic === current}
              count={count}
            >
              {label}
              <span className="sr-only">, </span>
            </FilterChipLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** One prompt. The whole card is one link to its page. */
function WritingPromptCard({ prompt }: { prompt: WritingPromptSummary }) {
  return (
    <Card className="relative h-full transition-[border-color,box-shadow] duration-120 ease-standard hover:border-border-strong hover:shadow-sm has-[a[data-card-link]:focus-visible]:ring-2 has-[a[data-card-link]:focus-visible]:ring-ring">
      <CardContent className="space-y-1">
        <h2 className="type-subheading wrap-break-word text-foreground">
          <Link
            href={promptHref(prompt.id)}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:rounded-lg"
          >
            {prompt.title}
          </Link>
        </h2>
        <p className="type-caption text-muted-foreground">{promptFacts(prompt)}</p>
        <p className="type-caption text-muted-foreground">{promptLength(prompt)}</p>
        {prompt.status === "draft" ? <DraftBadge className="mt-2" /> : null}
      </CardContent>
    </Card>
  );
}

function NoPrompts({ taskType }: { taskType: WritingTaskType }) {
  const label = taskLabel(taskType);
  return (
    <EmptyState
      icon={FileText}
      title={`No ${label} prompts yet`}
      description="Prompts appear here once they’ve been reviewed. Until then, you can look up language for this task."
      action={
        <Button asChild variant="outline">
          <Link href={taskType === "task_1" ? "/finder?use=writing-1" : "/finder?use=writing-2"}>
            Browse language for {label}
          </Link>
        </Button>
      }
    />
  );
}

function PromptsError({ href }: { href: string }) {
  return (
    <Callout tone="danger" title="The prompts aren’t available right now" role="alert">
      <p>Something went wrong on our side. Please try again.</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link href={href}>Try again</Link>
      </Button>
    </Callout>
  );
}

function Prompts({
  taskType,
  topic,
  prompts,
}: {
  taskType: WritingTaskType;
  topic: Topic | null;
  prompts: WritingPromptSummary[];
}) {
  if (prompts.length === 0) return <NoPrompts taskType={taskType} />;
  const shown = topic ? prompts.filter((prompt) => prompt.topic === topic) : prompts;
  return (
    <>
      <TopicFilters taskType={taskType} current={topic} prompts={prompts} />
      {topic && shown.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-4 py-6 type-body text-muted-foreground">
          No {taskLabel(taskType)} prompts about “{TOPIC_LABEL[topic]}” yet.{" "}
          <Link
            href={libraryHref(taskType)}
            className="rounded-xs text-ink underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Show all
          </Link>
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shown.map((prompt) => (
            <li key={prompt.id}>
              <WritingPromptCard prompt={prompt} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * A task's prompt library (P9.2a), shared by /writing/task-1 and /writing/task-2: the topic filter
 * and the prompts a learner may see. Published prompts only; drafts join them, labelled, in local
 * draft preview.
 */
export function PromptLibraryView({ taskType, topic, prompts }: PromptLibrary) {
  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title={`Writing ${taskLabel(taskType)}`}
        description={taskDescription(taskType)}
      />
      <div className="max-w-reading min-w-0 space-y-6">
        {prompts ? (
          <Prompts taskType={taskType} topic={topic} prompts={prompts} />
        ) : (
          <PromptsError href={libraryHref(taskType, topic)} />
        )}
      </div>
    </PageContainer>
  );
}
