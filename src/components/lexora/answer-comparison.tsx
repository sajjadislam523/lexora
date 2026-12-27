import Link from "next/link";
import type { ReactNode } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { Callout } from "./callout";
import { ScrollHint } from "./task-one-visual/scroll-hint";

/** A figure is right-aligned; null shows a dash that is read out as `missing`. */
export type AnswerCell = { text: string } | { figure: number | null; missing: string };

export type AnswerRow = {
  id: string;
  /** 1 for the first answer the learner still has. */
  number: number;
  /** Null for the answer on this page. */
  href: string | null;
  /** "Saved 3 days ago". */
  when: string;
  /** One for each of `columns`. */
  cells: AnswerCell[];
};

export type AnswerColumn = { label: string; figures: boolean };

/** Plain words, not the table's capitals, so that seven columns fit. */
const HEAD = "px-2 tracking-normal normal-case last:pr-0";

/**
 * A learner's answers to one question or prompt, newest first, and what they answered the time
 * before (Phases 23 and 24). Both labs use it. Facts and the learner's own estimates: nothing here
 * says which answer is better. `answers` is null when they couldn't be read.
 */
export function AnswerComparison({
  title,
  titleClassName = "type-heading",
  headingId = "comparison-title",
  note,
  columns,
  answers,
}: {
  title: string;
  /** The type role of the headings around it. */
  titleClassName?: "type-heading" | "type-subheading";
  headingId?: string;
  note: string;
  columns: AnswerColumn[];
  answers: {
    rows: AnswerRow[];
    /** How many answers there are, listed or not. */
    total: number;
    /** The answer just before this page's, when it has any text. */
    previous: { summary: string; text: string } | null;
  } | null;
}) {
  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3">
      <h2 id={headingId} className={cn(titleClassName, "text-foreground")}>
        {title}
      </h2>
      {answers ? (
        <>
          <p className="type-caption text-muted-foreground">
            {answers.total > answers.rows.length
              ? `Showing ${answers.rows.length} of your ${answers.total} answers. `
              : null}
            {note}
          </p>
          <AnswerTable label={title} columns={columns} rows={answers.rows} />
          {answers.previous ? (
            <details className="rounded-lg border border-border bg-card px-4 py-3 sm:px-5">
              <summary className="cursor-pointer rounded-xs type-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {answers.previous.summary}
              </summary>
              <p className="mt-3 type-reading wrap-break-word whitespace-pre-wrap text-foreground">
                {answers.previous.text}
              </p>
            </details>
          ) : null}
        </>
      ) : (
        <Callout tone="warning" title="Your other answers aren’t available right now">
          <p>This answer isn’t affected. Reload the page later to compare them.</p>
        </Callout>
      )}
    </section>
  );
}

function AnswerTable({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: AnswerColumn[];
  rows: AnswerRow[];
}) {
  return (
    // The hint goes by the room there is, not the screen: beside a prompt, a laptop has less.
    <div className="@container">
      <ScrollHint whole="every column" className="@2xl:hidden" />
      <Table
        aria-label={label}
        className="min-w-2xl"
        containerProps={{
          tabIndex: 0,
          role: "group",
          "aria-label": `${label} (scrolls sideways when there isn’t room)`,
          className: "rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
        }}
      >
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className={cn(HEAD, "sticky left-0 bg-background pl-0")}>
              Answer
            </TableHead>
            {columns.map((column) => (
              <TableHead
                key={column.label}
                scope="col"
                className={cn(HEAD, "whitespace-normal", column.figures && "text-right")}
              >
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} className="hover:bg-transparent">
              <th
                scope="row"
                className="sticky left-0 bg-background py-2 pr-2 text-left type-label whitespace-nowrap"
              >
                {row.href ? (
                  <Link
                    href={row.href}
                    className="rounded-xs text-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Answer {row.number}
                  </Link>
                ) : (
                  <span className="text-foreground">Answer {row.number} (this one)</span>
                )}
                <span className="block type-caption text-muted-foreground">{row.when}</span>
              </th>
              {row.cells.map((cell, column) => (
                <Cell key={columns[column]!.label} cell={cell} />
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function Cell({ cell }: { cell: AnswerCell }) {
  let content: ReactNode;
  if ("text" in cell) content = cell.text;
  else if (cell.figure !== null) content = cell.figure.toLocaleString("en-GB");
  else {
    content = (
      <>
        <span aria-hidden>–</span>
        <span className="sr-only">{cell.missing}</span>
      </>
    );
  }
  return (
    <TableCell
      className={cn(
        "px-2 last:pr-0",
        "text" in cell
          ? "type-caption whitespace-normal text-muted-foreground"
          : "text-right type-mono tabular-nums",
      )}
    >
      {content}
    </TableCell>
  );
}
