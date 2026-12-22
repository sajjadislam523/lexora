import type { RelationType } from "@/language/schema/vocabulary";

import type { LinkerFinding } from "./linkers";
import type { RepetitionFinding } from "./repetition";

/** What a check of a draft returns (P10.4): the findings, each with what Lexora suggests instead. */

/** The published relations that can offer something to use instead. */
export const SUGGESTION_RELATIONS = [
  "synonym",
  "alternative",
  "more_formal",
  "more_natural",
] as const satisfies readonly RelationType[];

/** At most this many for each finding: a choice, not a list to work through. */
export const SUGGESTIONS_PER_FINDING = 3;

export type Suggestion = {
  senseId: string;
  term: string;
  /** Its page in Lexora. */
  href: string;
  /** `same_function`: another linker that does the same job, where no relation is published. */
  relation: (typeof SUGGESTION_RELATIONS)[number] | "same_function";
  /** The authored note on how the two differ. */
  note?: string;
  /** Which meaning of the learner's word it replaces, when the word has several. */
  meaning?: string;
};

export type WithSuggestions<Finding> = Finding & { suggestions: Suggestion[] };

export type WritingAnalysis = {
  linkers: WithSuggestions<LinkerFinding>[];
  repeated: WithSuggestions<RepetitionFinding>[];
};

/** The server's own answer, or null for any other: a Wi-Fi sign-in page, for example. */
export function readAnalysis(answer: unknown): WritingAnalysis | null {
  const { linkers, repeated } = (answer ?? {}) as Partial<Record<keyof WritingAnalysis, unknown>>;
  return isFindings(linkers) && isFindings(repeated) ? (answer as WritingAnalysis) : null;
}

const isFindings = (list: unknown) =>
  Array.isArray(list) &&
  list.every(
    (finding: Partial<WithSuggestions<LinkerFinding>> | null) =>
      Array.isArray(finding?.occurrences) && Array.isArray(finding.suggestions),
  );

/**
 * Names a finding across checks, so that a dismissed one stays dismissed (P10.5b). Repeated words
 * have a name for each form used, because the form that labels them can change from check to check.
 */
export function findingKeys(finding: LinkerFinding | RepetitionFinding): string[] {
  if ("senseId" in finding) return [`linker:${finding.senseId}`];
  return finding.forms.map((form) => `${finding.kind}:${form}`);
}

/** The findings the learner hasn't dismissed, and how many they have. */
export function withoutDismissed(analysis: WritingAnalysis, dismissed: ReadonlySet<string>) {
  const kept = (finding: LinkerFinding | RepetitionFinding) =>
    !findingKeys(finding).some((key) => dismissed.has(key));
  const linkers = analysis.linkers.filter(kept);
  const repeated = analysis.repeated.filter(kept);
  return {
    linkers,
    repeated,
    hidden: analysis.linkers.length + analysis.repeated.length - linkers.length - repeated.length,
  };
}
