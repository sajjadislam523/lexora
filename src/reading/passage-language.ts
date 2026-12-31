import { languageHref } from "@/language/links";
import type { SenseSummary } from "@/language/model";

import type { PassageExpression } from "./schema/content";

/** A useful expression of a passage as a checked attempt shows it (Phase 32). */
export type PassageLanguage = {
  senseId: string;
  term: string;
  /** Marks one meaning of an item that has several. */
  senseLabel?: string;
  meaning: string;
  href: string;
  /** Its words in the passage, found there once. */
  phrase: string;
  /** The sentence they are in, and where. */
  sentence: { text: string; start: number; end: number };
};

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

/** The sentence around the phrase, without the space after it. Null when the phrase isn't there. */
function sentenceWith(paragraph: string, phrase: string): PassageLanguage["sentence"] | null {
  const at = paragraph.indexOf(phrase);
  if (at === -1) return null;
  const { segment, index } = sentences.segment(paragraph).containing(at)!;
  const start = at - index;
  const end = start + phrase.length;
  // A phrase never crosses a sentence; if one did, the paragraph is still right.
  if (end > segment.length) return { text: paragraph, start: at, end: at + phrase.length };
  return { text: segment.trimEnd(), start, end };
}

/**
 * The passage's expressions in the order they are read, with their published meanings. One whose
 * meaning was retired since is left out.
 */
export function passageLanguage(
  paragraphs: readonly string[],
  expressions: readonly PassageExpression[],
  senses: readonly Pick<
    SenseSummary,
    "senseId" | "slug" | "headword" | "senseLabel" | "definition"
  >[],
): PassageLanguage[] {
  const bySense = new Map(senses.map((sense) => [sense.senseId, sense]));
  return expressions
    .flatMap(({ phrase, sense: senseId }) => {
      const sense = bySense.get(senseId);
      const paragraph = paragraphs.findIndex((text) => text.includes(phrase));
      const sentence = paragraph === -1 ? null : sentenceWith(paragraphs[paragraph]!, phrase);
      if (!sense || !sentence) return [];
      const language: PassageLanguage = {
        senseId,
        term: sense.headword,
        senseLabel: sense.senseLabel,
        meaning: sense.definition,
        href: languageHref(sense.slug, { id: senseId, label: sense.senseLabel }),
        phrase,
        sentence,
      };
      return { language, paragraph, at: paragraphs[paragraph]!.indexOf(phrase) };
    })
    .sort((a, b) => a.paragraph - b.paragraph || a.at - b.at)
    .map(({ language }) => language);
}
