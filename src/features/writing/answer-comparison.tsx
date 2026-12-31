import { AnswerComparison as Answers } from "@/components/lexora/answer-comparison";
import { daysAgo } from "@/learning/days-ago";
import { CRITERIA, criterionGuide } from "@/writing/criteria";
import type { WritingTaskType } from "@/writing/schema/vocabulary";

import { timedText } from "@/writing/timer";

import { attemptHref } from "./attempt-presentation";
import type { AnswerComparison as Comparison } from "./load-comparison";

/**
 * The learner's finished answers to one prompt, beside the one on the page (Phase 24). `null` means
 * they couldn't be read. With one answer there is nothing to compare, so nothing shows.
 */
export function AnswerComparison({
  comparison,
  taskType,
  now,
  hrefOf = attemptHref,
}: {
  comparison: Comparison | null;
  taskType: WritingTaskType;
  now: Date;
  /** Only the design system changes it: its answers aren't saved ones. */
  hrefOf?: (id: string) => string;
}) {
  if (comparison && comparison.total < 2) return null;
  return (
    <Answers
      title="Your answers to this prompt"
      titleClassName="type-subheading"
      headingId="answers-title"
      note="Finished answers only. The ratings are your own latest estimates, so a longer answer or a higher number isn’t always a better answer."
      columns={[
        { label: "Time", figures: false },
        { label: "Words", figures: true },
        ...CRITERIA.map((criterion) => ({
          label: criterionGuide(criterion, taskType).name,
          figures: true,
        })),
      ]}
      answers={
        comparison && {
          total: comparison.total,
          rows: comparison.answers.map((answer) => ({
            id: answer.id,
            number: answer.number,
            href: answer.current ? null : hrefOf(answer.id),
            when: `Completed ${daysAgo(answer.completedAt, now)}`,
            cells: [
              { text: timedText(answer.elapsedSeconds).replace(/^Timed for /, "") },
              { figure: answer.wordCount, missing: "" },
              ...CRITERIA.map((criterion) => ({
                figure: answer.ratings?.[criterion] ?? null,
                missing: "Not rated",
              })),
            ],
          })),
          previous: comparison.previous && {
            summary: `What you wrote in answer ${comparison.previous.number}`,
            text: comparison.previous.draft,
          },
        }
      }
    />
  );
}
