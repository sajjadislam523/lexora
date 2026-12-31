import { timesText } from "@/components/analysis/analysis-results";
import { Callout } from "@/components/lexora/callout";
import { HighlightedText } from "@/components/lexora/highlighted-text";
import type { ExpressionsUsed } from "@/server/speaking/used-expressions";

import { ExpressionLink } from "@/components/language/expression-link";

/**
 * The question's useful expressions that are in the saved transcript (Phase 26). `null` means they
 * couldn't be read. Without a transcript there is nothing to look in, so nothing shows.
 */
export function UsedExpressions({ found }: { found: ExpressionsUsed | null }) {
  if (found?.offered === 0) return null;
  return (
    <section aria-labelledby="used-expressions-title" className="space-y-3">
      <div className="space-y-1">
        <h2 id="used-expressions-title" className="type-heading text-foreground">
          Expressions you used
        </h2>
        <p className="type-caption text-muted-foreground">
          From this question’s useful expressions, in your saved transcript. Lexora matches the
          words only, so check that each one means what you wanted to say.
        </p>
      </div>
      {!found ? (
        <Callout tone="warning" title="The expressions aren’t available right now">
          Your answer is safe. Reload the page later to see them.
        </Callout>
      ) : found.used.length === 0 ? (
        <p className="type-body text-muted-foreground">
          None this time. An answer can be good without them, but two or three are worth trying next
          time.
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-card px-4">
          {found.used.map(({ senseId, term, meaning, href, times, excerpt }) => (
            <li key={senseId} className="space-y-1 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <ExpressionLink term={term} href={href} />
                <span className="type-caption text-muted-foreground">{timesText(times)}</span>
              </div>
              <p className="type-caption text-muted-foreground">{meaning}</p>
              <HighlightedText
                text={excerpt.text}
                spans={[excerpt]}
                className="block type-body wrap-break-word text-foreground"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
