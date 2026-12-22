import { ExternalLink } from "lucide-react";

import { HighlightedText } from "@/components/lexora/highlighted-text";
import { FUNCTION_LABEL } from "@/language/filter-labels";
import { RELATION_PHRASE } from "@/language/relations";
import { excerptAt } from "@/writing/analysis/excerpt";
import { LINKER_OVERUSE_FROM, type LinkerFinding } from "@/writing/analysis/linkers";
import { REPEATED_PHRASE_FROM, REPEATED_WORD_FROM } from "@/writing/analysis/repetition";
import type { Suggestion, WithSuggestions, WritingAnalysis } from "@/writing/analysis/results";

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
export function AnalysisResults({ text, analysis }: { text: string; analysis: WritingAnalysis }) {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="type-label text-foreground">Linking words</h3>
        {analysis.linkers.length === 0 ? (
          <p className="type-body text-muted-foreground">
            Lexora found no linking words in your answer.
          </p>
        ) : (
          byFunction(analysis.linkers).map(({ label, linkers }) => (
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
      <div className="space-y-3">
        <h3 className="type-label text-foreground">Repeated words and phrases</h3>
        {analysis.repeated.length === 0 ? (
          <p className="type-body text-muted-foreground">
            Apart from linking words and everyday words like “the”, no word is used{" "}
            {REPEATED_WORD_FROM} times or more, and no phrase {REPEATED_PHRASE_FROM} times or more.
          </p>
        ) : (
          <>
            <p className="type-caption text-muted-foreground">
              Repeating the words of your topic is often right: a different word can change the
              meaning.
            </p>
            <ul className="space-y-2">
              {analysis.repeated.map((finding) => (
                <li key={`${finding.kind}-${finding.label}`}>
                  <Finding text={text} term={finding.label} finding={finding} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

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
}: {
  text: string;
  term: string;
  finding: Pick<WithSuggestions<LinkerFinding>, "occurrences" | "suggestions">;
  note?: string | null;
  open?: boolean;
}) {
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
        <ul aria-label={`Where “${term}” is`} className="space-y-1">
          {occurrences.map((place) => {
            const excerpt = excerptAt(text, place);
            return (
              <li key={place.start}>
                <HighlightedText
                  text={excerpt.text}
                  spans={[excerpt]}
                  className="type-body wrap-break-word text-muted-foreground"
                />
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
