import type { RelationType } from "@/language/schema/vocabulary";

import type { CheckedMistakeHit } from "@/language/search/repository";

import type { LinkerFinding, Occurrence } from "./linkers";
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

/** A published common mistake found in the draft, with what its author says about it (Phase 21). */
export type MistakeFinding = Pick<CheckedMistakeHit, "id" | "wrong" | "right" | "explanation"> & {
  /** The word it belongs to, and that word's page. */
  headword: string;
  href: string;
  /** For a wrong preposition, how the word is used: "depend on + noun" (Phase 27). */
  usage?: string;
  occurrences: Occurrence[];
};

export type WritingAnalysis = {
  mistakes: MistakeFinding[];
  linkers: WithSuggestions<LinkerFinding>[];
  repeated: WithSuggestions<RepetitionFinding>[];
};

/** The server's own answer, or null for any other: a Wi-Fi sign-in page, for example. */
export function readAnalysis(answer: unknown): WritingAnalysis | null {
  const { mistakes, linkers, repeated } = (answer ?? {}) as Partial<
    Record<keyof WritingAnalysis, unknown>
  >;
  return isPlaced(mistakes) && isFindings(linkers) && isFindings(repeated)
    ? (answer as WritingAnalysis)
    : null;
}

const isPlaced = (list: unknown): list is { suggestions?: unknown }[] =>
  Array.isArray(list) &&
  list.every((finding: { occurrences?: unknown } | null) => Array.isArray(finding?.occurrences));

const isFindings = (list: unknown) =>
  isPlaced(list) && list.every((finding) => Array.isArray(finding.suggestions));

/**
 * Names a finding across checks, so that a dismissed one stays dismissed (P10.5b). Repeated words
 * have a name for each form used, because the form that labels them can change from check to check.
 */
export function findingKeys(finding: MistakeFinding | LinkerFinding | RepetitionFinding): string[] {
  if ("explanation" in finding) return [`mistake:${finding.id}`];
  if ("senseId" in finding) return [`linker:${finding.senseId}`];
  return finding.forms.map((form) => `${finding.kind}:${form}`);
}

/** The findings the learner hasn't dismissed, and how many they have. */
export function withoutDismissed(analysis: WritingAnalysis, dismissed: ReadonlySet<string>) {
  const kept = (finding: MistakeFinding | LinkerFinding | RepetitionFinding) =>
    !findingKeys(finding).some((key) => dismissed.has(key));
  const count = ({ mistakes, linkers, repeated }: WritingAnalysis) =>
    mistakes.length + linkers.length + repeated.length;
  const mistakes = analysis.mistakes.filter(kept);
  const linkers = analysis.linkers.filter(kept);
  const repeated = analysis.repeated.filter(kept);
  const left = { mistakes, linkers, repeated };
  return { ...left, hidden: count(analysis) - count(left) };
}
