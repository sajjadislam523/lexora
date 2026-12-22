import { ExternalLink } from "lucide-react";
import { Suspense } from "react";

import { SaveIconButton } from "@/components/language/save-icon-button";
import { Callout } from "@/components/lexora/callout";
import { Skeleton } from "@/components/ui/skeleton";
import { FUNCTION_LABEL, TOPIC_LABEL } from "@/language/filter-labels";
import type { Topic } from "@/language/schema/vocabulary";
import type { UsefulExpression, UsefulExpressions } from "@/server/speaking/useful-expressions";

function Expression({ expression }: { expression: UsefulExpression }) {
  const { term, senseLabel, meaning, href, senseId } = expression;
  return (
    <li className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0 space-y-0.5">
        {/* A new tab: this page may hold a recording that isn't saved yet. */}
        <a
          href={href}
          target="_blank"
          rel="noopener"
          className="inline-flex max-w-full items-center gap-1 rounded-xs type-term-sm wrap-break-word text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {term}
          <ExternalLink aria-hidden className="size-3.5 shrink-0 text-subtle-foreground" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <p className="type-caption text-muted-foreground">{meaning}</p>
      </div>
      <SaveIconButton target={{ senseId, label: senseLabel ? `${term} — ${senseLabel}` : term }} />
    </li>
  );
}

/** One group, closed or open. Native `<details>`, so it works before the page is interactive. */
function Group({
  title,
  expressions,
  open,
}: {
  title: string;
  expressions: UsefulExpression[];
  open?: boolean;
}) {
  return (
    <details open={open} className="rounded-lg border border-border bg-card px-4">
      <summary className="cursor-pointer rounded-sm py-3 type-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {title}{" "}
        <span className="type-caption text-muted-foreground">
          ({expressions.length}
          <span className="sr-only">
            {" "}
            {expressions.length === 1 ? "expression" : "expressions"}
          </span>
          )
        </span>
      </summary>
      <ul className="divide-y divide-border-subtle border-t border-border-subtle">
        {expressions.map((expression) => (
          <Expression key={expression.senseId} expression={expression} />
        ))}
      </ul>
    </details>
  );
}

/**
 * Published language for a question (P11.3, SPEC S4): its topic's vocabulary, open, then what this
 * part's answers do, by function. Each opens its language page and saves to the bank.
 */
export function UsefulExpressionsPanel({
  topic,
  expressions,
}: {
  topic: Topic;
  /** Null when they couldn't be read. A promise, so the question doesn't wait for them. */
  expressions: Promise<UsefulExpressions | null>;
}) {
  return (
    <section aria-labelledby="expressions-title" className="space-y-3">
      <div className="space-y-1">
        <h2 id="expressions-title" className="type-heading text-foreground">
          Useful expressions
        </h2>
        <p className="type-caption text-muted-foreground">
          Choose two or three to try in your answer. You don’t need them all.
        </p>
      </div>
      <Suspense fallback={<GroupsSkeleton />}>
        <Groups topic={topic} expressions={expressions} />
      </Suspense>
    </section>
  );
}

function GroupsSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading useful expressions…</span>
      <div aria-hidden className="space-y-2">
        {[0, 1, 2].map((group) => (
          <Skeleton key={group} className="h-11 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}

/** Exported for tests: React's static renderer can't wait for an async component. */
export async function Groups({
  topic,
  expressions: read,
}: {
  topic: Topic;
  expressions: Promise<UsefulExpressions | null>;
}) {
  const expressions = await read;
  return (
    <>
      {expressions === null ? (
        <Callout tone="info" title="The expressions aren’t available right now">
          You can still practise the question. Reload the page later to see them.
        </Callout>
      ) : expressions.topic.length === 0 && expressions.functions.length === 0 ? (
        <p className="type-body text-muted-foreground">
          Lexora has no expressions for this question yet.
        </p>
      ) : (
        <div className="space-y-2">
          {expressions.topic.length > 0 ? (
            <Group title={TOPIC_LABEL[topic]} expressions={expressions.topic} open />
          ) : null}
          {expressions.functions.map(({ function: fn, expressions: list }) => (
            <Group key={fn} title={FUNCTION_LABEL[fn]} expressions={list} />
          ))}
        </div>
      )}
    </>
  );
}
