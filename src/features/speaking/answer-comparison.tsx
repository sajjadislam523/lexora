import { AnswerComparison as Answers } from "@/components/lexora/answer-comparison";
import { daysAgo } from "@/learning/days-ago";
import { SPEAKING_CRITERIA, SPEAKING_CRITERION_GUIDE } from "@/speaking/self-assessment";

import { attemptHref } from "./attempt-presentation";
import type { AnswerComparison as Comparison } from "./compare-answers";
import { durationText } from "./question-library";

/**
 * The learner's answers to one question, beside the one on the page (Phase 23). `null` means they
 * couldn't be read. With one answer there is nothing to compare, so nothing shows.
 */
export function AnswerComparison({
  comparison,
  now,
  hrefOf = attemptHref,
}: {
  comparison: Comparison | null;
  now: Date;
  /** Only the design system changes it: its answers aren't saved ones. */
  hrefOf?: (id: string) => string;
}) {
  if (comparison && comparison.total < 2) return null;
  return (
    <Answers
      title="Your answers to this question"
      note="Words are counted in the saved transcript. The ratings are your own estimates, so a longer answer or a higher number isn’t always a better answer."
      columns={[
        { label: "Recording", figures: false },
        { label: "Words", figures: true },
        ...SPEAKING_CRITERIA.map((criterion) => ({
          label: SPEAKING_CRITERION_GUIDE[criterion].name,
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
            when: `Saved ${daysAgo(answer.createdAt, now)}`,
            cells: [
              { text: answer.durationSeconds > 0 ? durationText(answer.durationSeconds) : "None" },
              { figure: answer.words, missing: "No transcript" },
              ...SPEAKING_CRITERIA.map((criterion) => ({
                figure: answer[criterion],
                missing: "Not rated",
              })),
            ],
          })),
          previous: comparison.previous && {
            summary: `What you said in answer ${comparison.previous.number}`,
            text: comparison.previous.transcript,
          },
        }
      }
    />
  );
}
