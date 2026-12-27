import "server-only";

import { isOwnForm } from "@/language/own-form";
import type { LanguageSearchRepository, SenseForm } from "@/language/search/repository";
import type { Topic } from "@/language/schema/vocabulary";
import type { SpeakingPart } from "@/speaking/schema/vocabulary";
import { excerptAt } from "@/writing/analysis/excerpt";
import { findLinkers } from "@/writing/analysis/linkers";
import { tokenise, type TextSpan } from "@/writing/analysis/tokens";

import { usefulExpressions, type ExpressionsLanguage } from "./useful-expressions";

export type UsedExpression = {
  senseId: string;
  term: string;
  meaning: string;
  href: string;
  /** How often its words are in the transcript. */
  times: number;
  /** The first place, in a line of the learner's own words. */
  excerpt: { text: string } & TextSpan;
};

export type ExpressionsUsed = {
  /** How many the question's page offers. 0 without a transcript: there is nothing to look in. */
  offered: number;
  /** In the order they were first said. */
  used: UsedExpression[];
};

/**
 * Which of a question's useful expressions are in a transcript (Phase 26). It compares whole words,
 * each expression's inflections and spellings included, so it can't tell which meaning was meant.
 * Deterministic, over the published language of today: nothing is stored or logged.
 */
export async function usedExpressions(
  transcript: string,
  question: { part: SpeakingPart; topic: Topic },
  language: ExpressionsLanguage & Pick<LanguageSearchRepository, "formsOfSenses">,
): Promise<ExpressionsUsed> {
  const tokens = tokenise(transcript);
  if (tokens.length === 0) return { offered: 0, used: [] };

  const { topic, functions } = await usefulExpressions(question, language);
  const offered = [...topic, ...functions.flatMap(({ expressions }) => expressions)];
  const forms = await language.formsOfSenses(offered.map(({ senseId }) => senseId));
  const found = findLinkers(
    transcript,
    tokens,
    offered.map(({ senseId, term }) => ({
      senseId,
      headword: term,
      forms: ownForms(
        forms.filter((form) => form.senseId === senseId),
        term,
      ),
      functions: [],
      // Anywhere: browsers rarely write the full stop before "what's more".
      positions: ["middle"],
    })),
  );
  return {
    offered: offered.length,
    used: found.map(({ senseId, occurrences }) => {
      const { term, meaning, href } = offered.find((expression) => expression.senseId === senseId)!;
      const excerpt = excerptAt(transcript, occurrences[0]!);
      return { senseId, term, meaning, href, times: occurrences.length, excerpt };
    }),
  };
}

/** The item's own words: not its related words ("commuter" under "commute"), nor their plurals. */
function ownForms(forms: readonly SenseForm[], headword: string) {
  const related = forms.filter((form) => !isOwnForm({ ...form, headword }));
  return forms
    .filter((form) => !related.some((other) => form.form.startsWith(other.form)))
    .map(({ form }) => form);
}
