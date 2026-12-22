import { ExternalLink } from "lucide-react";
import type { MouseEvent } from "react";

import { HighlightedText } from "@/components/lexora/highlighted-text";
import { Button } from "@/components/ui/button";
import { FUNCTION_LABEL } from "@/language/filter-labels";
import { RELATION_PHRASE } from "@/language/relations";
import { excerptAt } from "@/writing/analysis/excerpt";
import {
  LINKER_OVERUSE_FROM,
  type LinkerFinding,
  type Occurrence,
} from "@/writing/analysis/linkers";
import { REPEATED_PHRASE_FROM, REPEATED_WORD_FROM } from "@/writing/analysis/repetition";
import {
  findingKeys,
  withoutDismissed,
  type Suggestion,
  type WithSuggestions,
  type WritingAnalysis,
} from "@/writing/analysis/results";

/** What the learner can do with a finding (P10.5b). The design system shows them without. */
type Actions = {
  /** Selects a place in the answer; left out while the answer has changed since the check. */
  onShow?: (place: Occurrence) => void;
  showLabel?: string;
  onDismiss?: (keys: string[]) => void;
};

const NONE: ReadonlySet<string> = new Set();
const HEADING =
  "w-fit rounded-xs type-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The control pressed is about to go, so its list's heading (or the first one) takes the focus. */
function focusHeading({ currentTarget }: MouseEvent, within: string) {
  currentTarget.closest(within)?.querySelector("h3")?.focus();
}

/** "once", "twice", "3 times". */
export function timesText(count: number) {
  return count === 1 ? "once" : count === 2 ? "twice" : `${count} times`;
}

/** What a check found, in one line. */
export function foundText({ linkers, repeated }: WritingAnalysis) {
  const linking = `${linkers.length || "no"} linking word${linkers.length === 1 ? "" : "s"}`;
  const words = `${repeated.length || "no"} repeated word${repeated.length === 1 ? "" : "s"} or phrase${repeated.length === 1 ? "" : "s"}`;
  return `Checked: ${linking} and ${words}.`;
}

/**
 * What the check found (P10.5a): the linkers by what they do, then repeated words and phrases. Each
 * finding opens to show where it is and what Lexora suggests; a linker used often is open at first.
 * It states counts, never mistakes: whether to change anything is the learner's choice.
 */
export function AnalysisResults({
  text,
  analysis,
  dismissed = NONE,
  onRestore,
  ...actions
}: {
  text: string;
  analysis: WritingAnalysis;
  /** Keys (`findingKeys`) of the findings not to show. */
  dismissed?: ReadonlySet<string>;
  onRestore?: () => void;
} & Actions) {
  const { linkers, repeated, hidden } = withoutDismissed(analysis, dismissed);
  return (
    <div data-results className="space-y-6">
      <div data-findings className="space-y-3">
        <h3 tabIndex={-1} className={HEADING}>
          Linking words
        </h3>
        {analysis.linkers.length === 0 ? (
          <p className="type-body text-muted-foreground">
            Lexora found no linking words in your answer.
          </p>
        ) : linkers.length === 0 ? (
          <AllDismissed />
        ) : (
          byFunction(linkers).map(({ label, linkers }) => (
            <div key={label} className="space-y-2">
              <h4 className="type-caption text-muted-foreground">{label}</h4>
              <ul className="space-y-2">
                {linkers.map((finding) => (
                  <li key={finding.senseId}>
                    <Finding
                      text={text}
                      term={finding.headword}
                      finding={finding}
                      open={finding.overused}
                      {...actions}
                      note={
                        finding.overused
                          ? `Used ${LINKER_OVERUSE_FROM} times or more: another linking word may read better in places.`
                          : null
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
      <div data-findings className="space-y-3">
        <h3 tabIndex={-1} className={HEADING}>
          Repeated words and phrases
        </h3>
        {analysis.repeated.length === 0 ? (
          <p className="type-body text-muted-foreground">
            Apart from linking words and everyday words like “the”, no word is used{" "}
            {REPEATED_WORD_FROM} times or more, and no phrase {REPEATED_PHRASE_FROM} times or more.
          </p>
        ) : repeated.length === 0 ? (
          <AllDismissed />
        ) : (
          <>
            <p className="type-caption text-muted-foreground">
              Repeating the words of your topic is often right: a different word can change the
              meaning.
            </p>
            <ul className="space-y-2">
              {repeated.map((finding) => (
                <li key={`${finding.kind}:${finding.label}`}>
                  <Finding text={text} term={finding.label} finding={finding} {...actions} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {hidden > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="type-caption text-muted-foreground">{hidden} dismissed for this visit</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(event) => {
              focusHeading(event, "[data-results]");
              onRestore?.();
            }}
          >
            Show dismissed
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const AllDismissed = () => (
  <p className="type-body text-muted-foreground">You’ve dismissed everything found here.</p>
);

/** The groups in the order their first linker appears; those without a function come last. */
function byFunction(linkers: WithSuggestions<LinkerFinding>[]) {
  const groups = new Map<string, WithSuggestions<LinkerFinding>[]>();
  for (const finding of [...linkers].sort((a, b) => +!a.function - +!b.function)) {
    const label = finding.function ? FUNCTION_LABEL[finding.function] : "Other linking words";
    groups.set(label, [...(groups.get(label) ?? []), finding]);
  }
  return [...groups].map(([label, group]) => ({ label, linkers: group }));
}

function Finding({
  text,
  term,
  finding,
  note = null,
  open = false,
  onShow,
  showLabel = "Show in draft",
  onDismiss,
}: {
  text: string;
  term: string;
  finding: WritingAnalysis["linkers"][number] | WritingAnalysis["repeated"][number];
  note?: string | null;
  open?: boolean;
} & Actions) {
  const { occurrences, suggestions } = finding;
  return (
    <details open={open} className="rounded-lg border border-border bg-card px-4 py-3">
      <summary className="cursor-pointer rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="type-label text-foreground">{term}</span>{" "}
        <span className="type-caption text-muted-foreground">
          · used {timesText(occurrences.length)}
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        {note ? <p className="type-body text-foreground">{note}</p> : null}
        <ul aria-label={`Where “${term}” is`} className="space-y-2">
          {occurrences.map((place, index) => {
            const excerpt = excerptAt(text, place);
            return (
              <li key={place.start} className="flex items-start justify-between gap-3">
                <HighlightedText
                  text={excerpt.text}
                  spans={[excerpt]}
                  className="min-w-0 type-body wrap-break-word text-muted-foreground"
                />
                {onShow ? (
                  <Button type="button" variant="ghost" size="xs" onClick={() => onShow(place)}>
                    {showLabel}
                    <span className="sr-only">
                      {" "}
                      “{term}”, {index + 1} of {occurrences.length}
                    </span>
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
        {suggestions.length === 0 ? (
          <p className="type-caption text-muted-foreground">
            Lexora has no alternative for this one yet.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="type-label text-foreground">You could also use</p>
            <ul className="space-y-2">
              {suggestions.map((suggestion) => (
                <SuggestionItem key={suggestion.senseId} suggestion={suggestion} term={term} />
              ))}
            </ul>
          </div>
        )}
        {onDismiss ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={(event) => {
              focusHeading(event, "[data-findings]");
              onDismiss(findingKeys(finding));
            }}
          >
            Dismiss<span className="sr-only"> “{term}”</span>
          </Button>
        ) : null}
      </div>
    </details>
  );
}

function SuggestionItem({ suggestion, term }: { suggestion: Suggestion; term: string }) {
  const { relation, note, meaning } = suggestion;
  return (
    <li className="space-y-0.5 border-l-2 border-border-subtle pl-3">
      {/* A new tab: the draft on this page may hold unsaved text. */}
      <a
        href={suggestion.href}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-1 rounded-xs type-label text-ink-strong underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {suggestion.term}
        <ExternalLink aria-hidden className="size-3.5" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <p className="type-caption text-muted-foreground">
        {relation === "same_function"
          ? `Does the same job as “${term}”`
          : `${RELATION_PHRASE[relation]} “${term}”`}
        {meaning ? `, in the meaning “${meaning}”` : ""}
      </p>
      {note ? <p className="type-body text-muted-foreground">{note}</p> : null}
    </li>
  );
}
