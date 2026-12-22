import { normaliseTerm } from "@/language/normalise";

import { BREAK, LETTER_OR_DIGIT } from "../word-count";

/**
 * The words of a draft, for the analysis (P10.1): exactly the words `countWords` counts, each with
 * its place in the text. Pure and deterministic.
 */

/** A part of the text, `[start, end)`, in UTF-16 units: what `slice` and a text field's selection use. */
export type TextSpan = { start: number; end: number };

export type Token = TextSpan & {
  /** The word as written, without the punctuation around it: `text.slice(start, end)`. */
  text: string;
  /** As stored language is normalised, so a word and an authored form compare on equal terms. */
  normalised: string;
  /** First word of a paragraph, a sentence or a clause. Each includes the ones before it. */
  startsParagraph: boolean;
  startsSentence: boolean;
  startsClause: boolean;
};

/**
 * Up to the last character a word may end with; anything after it is punctuation. Greedy from the
 * start, so a long run of punctuation takes linear time.
 */
const TO_LAST_CHARACTER = /^.*[\p{L}\p{N}\p{M}]/su;
const LINE_BREAK = /[\n\r\u2028\u2029]/;
const SENTENCE_END = /[.!?…]/;
const CLAUSE_END = /[,;:()[\]—–]|\s-+\s|--/;
/** Words whose full stop doesn't end a sentence. */
const ABBREVIATIONS = new Set([
  "e.g",
  "i.e",
  "mr",
  "mrs",
  "ms",
  "dr",
  "prof",
  "vs",
  "approx",
]);
/** Usually in the middle of a sentence too, so what follows decides. */
const MAYBE_LAST = new Set(["etc", "a.m", "p.m", "u.s", "u.k"]);
const DIGIT = /^\p{N}/u;
const UPPER_CASE = /^\p{Lu}/u;

export function tokenise(text: string): Token[] {
  const tokens: Token[] = [];
  let previous: Token | undefined;

  const add = (from: number, to: number) => {
    const piece = text.slice(from, to);
    const first = piece.search(LETTER_OR_DIGIT);
    if (first < 0) return;
    const start = from + first;
    const word = TO_LAST_CHARACTER.exec(piece.slice(first))![0];
    const gap = text.slice(previous?.end ?? 0, start);
    const startsParagraph = !previous || LINE_BREAK.test(gap);
    const startsSentence = startsParagraph || endsSentence(previous!, gap, word);
    previous = {
      text: word,
      start,
      end: start + word.length,
      normalised: normaliseTerm(word),
      startsParagraph,
      startsSentence,
      startsClause: startsSentence || CLAUSE_END.test(gap),
    };
    tokens.push(previous);
  };

  let from = 0;
  for (const gap of text.matchAll(new RegExp(BREAK, "gu"))) {
    add(from, gap.index);
    from = gap.index + gap[0].length;
  }
  add(from, text.length);
  return tokens;
}

function endsSentence(previous: Token, gap: string, next: string) {
  if (!SENTENCE_END.test(gap)) return false;
  if (!gap.startsWith(".")) return true;
  const word = previous.text.toLowerCase();
  if (ABBREVIATIONS.has(word)) return false;
  // "No. 5" is a number; "The answer is no. Overall, …" ends there.
  if (word === "no") return !DIGIT.test(next);
  return !MAYBE_LAST.has(word) || UPPER_CASE.test(next);
}
