import "server-only";

import { languageHref } from "@/language/links";
import { normaliseTerm } from "@/language/normalise";
import { isOwnForm } from "@/language/own-form";
import type {
  CheckedMistakeHit,
  LanguageSearchRepository,
  LinkerHit,
  PatternHit,
  RelationHit,
  SenseRef,
} from "@/language/search/repository";
import { findLinkers } from "@/writing/analysis/linkers";
import { findMistakes } from "@/writing/analysis/mistakes";
import { findRepetition, STOP_WORDS } from "@/writing/analysis/repetition";
import {
  SUGGESTION_RELATIONS,
  SUGGESTIONS_PER_FINDING,
  type Suggestion,
  type WritingAnalysis,
} from "@/writing/analysis/results";
import { tokenise } from "@/writing/analysis/tokens";

/** The reads the analysis makes of published language. */
export type AnalysisLanguage = Pick<
  LanguageSearchRepository,
  | "listLinkers"
  | "listCheckedMistakes"
  | "patternsOf"
  | "formsOfSenses"
  | "findFormsIn"
  | "sensesOfItems"
  | "relationsFrom"
  | "getSenseSummaries"
>;

/** A sense worth suggesting, before its page is known. */
type Candidate = Pick<Suggestion, "senseId" | "relation" | "note" | "meaning">;

/**
 * Ordering words are authored under "addition", the closest function there is, but "furthermore"
 * can't stand in for "firstly", or the other way round.
 */
const ORDERING: ReadonlySet<string> = new Set(["firstly.sequence"]);

/**
 * Checks a draft for common mistakes Lexora publishes (Phase 21), linking words and repeated
 * vocabulary, with alternatives from Lexora's published language (P10.4a, .devloop/SPEC.md → W4, W5). Deterministic: the same text and content
 * always give the same answer. It stores and logs nothing, and never rewrites the text.
 *
 * The language is read in a fixed number of batches, however long the draft is.
 */
export async function analyzeWriting(
  text: string,
  language: AnalysisLanguage,
): Promise<WritingAnalysis> {
  const tokens = tokenise(text);
  const words = [...new Set(tokens.map((token) => token.normalised))].filter(
    (word) => word && !STOP_WORDS.has(word),
  );
  const [checkedMistakes, linkerHits, wordForms] = await Promise.all([
    language.listCheckedMistakes(),
    language.listLinkers(),
    language.findFormsIn(words),
  ]);
  const wordHits = wordForms.filter(isOwnForm);
  const linkerForms = await language.formsOfSenses(linkerHits.map((hit) => hit.senseId));

  const mistakes = findMistakes(text, tokens, checkedMistakes).map(({ id, occurrences }) => ({
    ...checkedMistakes.find((mistake) => mistake.id === id)!,
    occurrences,
  }));
  const patterns = await language.patternsOf(
    mistakes.flatMap(({ type, senseId }) => (type === "preposition" ? [senseId] : [])),
  );
  const linkers = findLinkers(
    text,
    tokens,
    linkerHits.map((hit) => ({
      ...hit,
      forms: linkerForms.flatMap(({ senseId, form }) => (senseId === hit.senseId ? [form] : [])),
    })),
  );
  const baseForms = new Map<string, string>();
  for (const { form, headword } of wordHits) {
    if (!baseForms.has(form)) baseForms.set(form, normaliseTerm(headword));
  }
  const repeated = findRepetition(
    text,
    tokens,
    baseForms,
    linkers.flatMap((finding) => finding.occurrences),
  );

  // A repeated phrase can be an item of its own ("climate change").
  const phraseForms = await language.findFormsIn(
    repeated.flatMap((finding) => (finding.kind === "phrase" ? finding.forms : [])),
  );
  const phraseHits = phraseForms.filter(isOwnForm);
  const itemsByForm = new Map<string, string[]>();
  for (const { form, itemId } of [...wordHits, ...phraseHits]) {
    const items = itemsByForm.get(form) ?? [];
    if (!items.includes(itemId)) itemsByForm.set(form, [...items, itemId]);
  }
  const itemsOf = (forms: readonly string[]) => [
    ...new Set(forms.flatMap((form) => itemsByForm.get(form) ?? [])),
  ];
  const senses = await language.sensesOfItems(itemsOf(repeated.flatMap(({ forms }) => forms)));
  const sensesOf = (forms: readonly string[]) =>
    itemsOf(forms).flatMap((itemId) => senses.filter((sense) => sense.itemId === itemId));

  const relations = await language.relationsFrom(
    [...linkers.map((finding) => finding.senseId), ...senses.map((sense) => sense.id)],
    SUGGESTION_RELATIONS,
  );
  // Never offered instead of something else: the learner already uses them too often.
  const overused = new Set(linkers.flatMap((found) => (found.overused ? [found.senseId] : [])));
  const usable = (candidates: Candidate[], own: readonly string[]) => {
    const seen = new Set<string>([...own, ...overused]);
    return candidates.filter(({ senseId }) => !seen.has(senseId) && seen.add(senseId));
  };

  const linkerCandidates = linkers.map(({ senseId }) => {
    const related = usable(fromRelations(relations, { id: senseId }), [senseId]);
    return related.length > 0 ? related : usable(sameFunction(senseId, linkerHits), [senseId]);
  });
  const repeatedCandidates = repeated.map(({ forms }) => {
    const own = sensesOf(forms);
    return usable(
      own.flatMap((sense) => fromRelations(relations, sense)),
      own.map((sense) => sense.id),
    );
  });

  const summaries = new Map(
    (
      await language.getSenseSummaries([
        ...new Set(
          [...mistakes, ...linkerCandidates.flat(), ...repeatedCandidates.flat()].map(
            ({ senseId }) => senseId,
          ),
        ),
      ])
    ).map((summary) => [summary.senseId, summary]),
  );
  const suggestions = (candidates: Candidate[]): Suggestion[] =>
    candidates
      .flatMap((candidate) => {
        const summary = summaries.get(candidate.senseId);
        // An essay is no place for language published only for speaking.
        if (!summary?.skills.includes("writing")) return [];
        return [
          {
            ...candidate,
            term: summary.headword,
            href: languageHref(summary.slug, { id: summary.senseId, label: summary.senseLabel }),
          },
        ];
      })
      // Two meanings of one word are one thing to try.
      .filter(({ term }, at, all) => all.findIndex((other) => other.term === term) === at)
      .slice(0, SUGGESTIONS_PER_FINDING);

  return {
    mistakes: mistakes.flatMap((mistake) => {
      const { id, senseId, wrong, right, explanation, occurrences } = mistake;
      const summary = summaries.get(senseId);
      if (!summary) return [];
      const usage = usageFor(mistake, patterns);
      const { headword, slug, senseLabel } = summary;
      const href = languageHref(slug, { id: senseId, label: senseLabel });
      return [
        { id, wrong, right, explanation, headword, href, ...(usage && { usage }), occurrences },
      ];
    }),
    linkers: linkers.map((finding, at) => ({
      ...finding,
      suggestions: suggestions(linkerCandidates[at]!),
    })),
    repeated: repeated.map((finding, at) => ({
      ...finding,
      suggestions: suggestions(repeatedCandidates[at]!),
    })),
  };
}

/**
 * How the word is used, for a wrong preposition (Phase 27): the pattern its author linked to the
 * mistake, or the only one whose preposition the correction adds. None for "discuss about", where
 * the correction has no preposition.
 */
export function usageFor(
  mistake: Pick<CheckedMistakeHit, "id" | "senseId" | "type" | "wrong" | "right">,
  patterns: readonly PatternHit[],
): string | undefined {
  if (mistake.type !== "preposition") return undefined;
  const own = patterns.filter(({ senseId }) => senseId === mistake.senseId);
  const linked = own.find(({ mistakeId }) => mistakeId === mistake.id);
  if (linked) return linked.pattern;
  const [right, wrong] = [mistake.right, mistake.wrong].map((text) =>
    normaliseTerm(text).split(" "),
  );
  const added = own.filter(
    ({ preposition }) => right!.includes(preposition) && !wrong!.includes(preposition),
  );
  return added.length === 1 ? added[0]!.pattern : undefined;
}

/** One sense's alternatives, strongest relation first, as the repository orders them. */
function fromRelations(
  relations: readonly RelationHit[],
  sense: Pick<SenseRef, "id" | "label">,
): Candidate[] {
  return relations
    .filter((relation) => relation.fromSenseId === sense.id)
    .map(({ toSenseId, type, note, contextNote }) => {
      const explained = note ?? contextNote;
      return {
        senseId: toSenseId,
        relation: type as Suggestion["relation"],
        ...(explained && { note: explained }),
        ...(sense.label && { meaning: sense.label }),
      };
    });
}

/**
 * Linkers that share the first function and join the same things, so "because" is never offered
 * another part of speech. None for a linker without a function: those that sum up or restate.
 */
function sameFunction(senseId: string, linkers: readonly LinkerHit[]): Candidate[] {
  const own = linkers.find((linker) => linker.senseId === senseId);
  const group = own?.functions[0];
  if (!own || !group || ORDERING.has(senseId)) return [];
  return linkers
    .filter(
      (linker) =>
        linker.functions[0] === group &&
        linker.connects === own.connects &&
        !ORDERING.has(linker.senseId),
    )
    .map((linker) => ({ senseId: linker.senseId, relation: "same_function" as const }));
}
