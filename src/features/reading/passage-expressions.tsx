import { ExpressionLink } from "@/components/language/expression-link";
import { SaveIconButton } from "@/components/language/save-icon-button";
import { Callout } from "@/components/lexora/callout";
import { HighlightedText } from "@/components/lexora/highlighted-text";
import type { PassageLanguage } from "@/reading/passage-language";

import { ShowInPassage } from "./show-in-passage";

const EXPRESSIONS_ID = "passage-expressions";

/** From the score to the list, past the questions. */
export function PassageExpressionsLink() {
  return (
    <a
      href={`#${EXPRESSIONS_ID}`}
      className="rounded-xs type-body text-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      Useful expressions from this passage
    </a>
  );
}

/**
 * The passage's useful expressions, after checking only (Phase 32): each with its meaning, its
 * sentence and a save button. `null` means they couldn't be read.
 */
export function PassageExpressions({ expressions }: { expressions: PassageLanguage[] | null }) {
  if (expressions?.length === 0) return null;
  return (
    <section aria-labelledby={EXPRESSIONS_ID} className="space-y-3">
      <div className="space-y-1">
        <h2
          id={EXPRESSIONS_ID}
          tabIndex={-1}
          className="w-fit scroll-mt-28 rounded-xs type-heading text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring xl:scroll-mt-4"
        >
          Useful expressions from this passage
        </h2>
        <p className="type-caption text-muted-foreground">
          Save the ones you want to remember. They go to your language bank for review.
        </p>
      </div>
      {!expressions ? (
        <Callout tone="warning" title="The expressions aren’t available right now">
          Your result is safe. Reload the page later to see them.
        </Callout>
      ) : (
        <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-card px-4">
          {expressions.map(({ senseId, term, senseLabel, meaning, href, phrase, sentence }) => (
            <li key={senseId} className="space-y-2 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <ExpressionLink term={term} href={href} />
                  <p className="type-caption text-muted-foreground">{meaning}</p>
                </div>
                <SaveIconButton
                  target={{ senseId, label: senseLabel ? `${term} — ${senseLabel}` : term }}
                />
              </div>
              <HighlightedText
                text={sentence.text}
                spans={[sentence]}
                className="block type-body wrap-break-word text-foreground"
              />
              <ShowInPassage
                id={`expression-button-${senseId}`}
                text={phrase}
                label="Expression"
                name={`“${term}”`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
