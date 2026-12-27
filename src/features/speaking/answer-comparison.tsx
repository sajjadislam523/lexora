import Link from "next/link";

import { Callout } from "@/components/lexora/callout";
import { ScrollHint } from "@/components/lexora/task-one-visual/scroll-hint";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { daysAgo } from "@/learning/days-ago";
import { cn } from "@/lib/utils";
import { SPEAKING_CRITERIA, SPEAKING_CRITERION_GUIDE } from "@/speaking/self-assessment";

import { attemptHref } from "./attempt-presentation";
import type { AnswerComparison as Comparison } from "./compare-answers";
import { durationText } from "./question-library";

/** Plain words, not the table's capitals, so that seven columns fit. */
const HEAD = "px-2 tracking-normal normal-case";

const LABEL = "Your answers to this question";

/** A figure, or a dash that is read out as what is missing. */
function Figure({ value, missing }: { value: number | null; missing: string }) {
  return (
    <TableCell className="px-2 text-right type-mono tabular-nums last:pr-0">
      {value ?? (
        <>
          <span aria-hidden>–</span>
          <span className="sr-only">{missing}</span>
        </>
      )}
    </TableCell>
  );
}

/**
 * The learner's answers to one question, newest first, and what they said the time before
 * (Phase 23). Facts and their own estimates: nothing here says which answer is better. `null` means
 * they couldn't be read. With one answer there is nothing to compare, so nothing shows.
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
    <section aria-labelledby="comparison-title" className="min-w-0 space-y-3">
      <h2 id="comparison-title" className="type-heading text-foreground">
        {LABEL}
      </h2>
      {comparison ? (
        <Answers comparison={comparison} now={now} hrefOf={hrefOf} />
      ) : (
        <Callout tone="warning" title="Your other answers aren’t available right now">
          <p>This answer isn’t affected. Reload the page later to compare them.</p>
        </Callout>
      )}
    </section>
  );
}

function Answers({
  comparison: { answers, total, previous },
  now,
  hrefOf,
}: {
  comparison: Comparison;
  now: Date;
  hrefOf: (id: string) => string;
}) {
  return (
    <>
      <p className="type-caption text-muted-foreground">
        {total > answers.length ? `Showing ${answers.length} of your ${total} answers. ` : null}
        Words are counted in the saved transcript. The ratings are your own estimates, so a longer
        answer or a higher number isn’t always a better answer.
      </p>
      <ScrollHint whole="every column" />
      <Table
        aria-label={LABEL}
        containerProps={{
          tabIndex: 0,
          role: "group",
          "aria-label": `${LABEL} (scrolls sideways on a small screen)`,
          className: "rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
        }}
      >
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className={cn(HEAD, "sticky left-0 bg-background pl-0")}>
              Answer
            </TableHead>
            <TableHead scope="col" className={HEAD}>
              Recording
            </TableHead>
            <TableHead scope="col" className={cn(HEAD, "text-right")}>
              Words
            </TableHead>
            {SPEAKING_CRITERIA.map((criterion) => (
              <TableHead key={criterion} scope="col" className={cn(HEAD, "text-right last:pr-0")}>
                {SPEAKING_CRITERION_GUIDE[criterion].name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {answers.map((answer) => (
            <TableRow key={answer.id} className="hover:bg-transparent">
              <th
                scope="row"
                className="sticky left-0 bg-background py-2 pr-2 text-left type-label whitespace-nowrap"
              >
                {answer.current ? (
                  <span className="text-foreground">Answer {answer.number} (this one)</span>
                ) : (
                  <Link
                    href={hrefOf(answer.id)}
                    className="rounded-xs text-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Answer {answer.number}
                  </Link>
                )}
                <span className="block type-caption text-muted-foreground">
                  Saved {daysAgo(answer.createdAt, now)}
                </span>
              </th>
              <TableCell className="px-2 type-caption text-muted-foreground">
                {answer.durationSeconds > 0 ? durationText(answer.durationSeconds) : "None"}
              </TableCell>
              <Figure value={answer.words} missing="No transcript" />
              {SPEAKING_CRITERIA.map((criterion) => (
                <Figure key={criterion} value={answer[criterion]} missing="Not rated" />
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {previous ? (
        <details className="rounded-lg border border-border bg-card px-4 py-3 sm:px-5">
          <summary className="cursor-pointer rounded-xs type-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
            What you said in answer {previous.number}
          </summary>
          <p className="mt-3 type-reading break-words whitespace-pre-wrap text-foreground">
            {previous.transcript}
          </p>
        </details>
      ) : null}
    </>
  );
}
