import { normaliseTerm } from "@/language/normalise";

import type { Occurrence } from "./linkers";
import type { TextSpan, Token } from "./tokens";

/**
 * The published common mistakes in a draft (Phase 21, docs/specs/phase-21-common-mistakes.md).
 * Only a mistake whose author wrote patterns for it is looked for, because words that are wrong in
 * one sentence are often right in another. Pure and deterministic: the caller reads the mistakes.
 */

/** Matches any word that starts with a digit: "decreased of #" finds "decreased of 5%". */
const NUMBER = "#";
/**
 * Before the words: only at the start of a sentence. After them: only when a comma follows. Between
 * two words a comma may stand there or not.
 */
const SENTENCE_START = "^";
const COMMA = ",";
const STARTS_WITH_DIGIT = /^\p{N}/u;

/** A published mistake, as the analysis needs it. */
export type CheckedMistake = {
  id: string;
  /**
   * As authored: words separated by spaces, choices for one word by "/" ("depend/depends of"),
   * "#" for a number, and "^" first or "," last to say where it must stand ("^ in contrary ,").
   * A "," between words allows a comma there: "nowadays , people is" finds "Nowadays, people is" too.
   */
  patterns: readonly string[];
};

type Pattern = Omit<ParsedPattern, "words"> & { id: string; words: ReadonlySet<string>[] };

export type MistakePlaces = { id: string; occurrences: Occurrence[] };

/** `words` holds the choices for each word; `commaBefore` the places in it a comma may precede. */
type ParsedPattern = {
  words: string[][];
  commaBefore: number[];
  startsSentence: boolean;
  beforeComma: boolean;
};

/** What a pattern looks for, or null when it isn't written as one. */
export function parsePattern(pattern: string): ParsedPattern | null {
  const parts = pattern.split(" ");
  const startsSentence = parts[0] === SENTENCE_START;
  const beforeComma = parts.at(-1) === COMMA;
  const words: string[][] = [];
  const commaBefore: number[] = [];
  for (const part of parts.slice(startsSentence ? 1 : 0, beforeComma ? -1 : undefined)) {
    if (part !== COMMA) words.push(part.split("/"));
    else if (words.length === 0 || commaBefore.at(-1) === words.length) return null;
    else commaBefore.push(words.length);
  }
  // Two commas at the end.
  if (commaBefore.at(-1) === words.length) return null;
  const valid = words
    .flat()
    .every((word) => word === NUMBER || (word && normaliseTerm(word) === word));
  return valid && words.length > 0 ? { words, commaBefore, startsSentence, beforeComma } : null;
}

/**
 * Where each mistake is, in the order each first appears. At one place the longest match wins, and
 * no word belongs to two mistakes. A match never runs over punctuation, except a comma its pattern
 * allows, and quoted words are left alone: they may be someone else's.
 */
export function findMistakes(
  text: string,
  tokens: readonly Token[],
  mistakes: readonly CheckedMistake[],
): MistakePlaces[] {
  const byFirstWord = new Map<string, Pattern[]>();
  for (const { id, patterns } of mistakes) {
    for (const parsed of patterns.map(parsePattern)) {
      if (!parsed) continue;
      const pattern = { ...parsed, id, words: parsed.words.map((words) => new Set(words)) };
      for (const first of pattern.words[0]!) {
        byFirstWord.set(first, [...(byFirstWord.get(first) ?? []), pattern]);
      }
    }
  }
  for (const patterns of byFirstWord.values()) {
    // Equal lengths keep a fixed order, whatever order the mistakes came in.
    patterns.sort((a, b) => b.words.length - a.words.length || (a.id < b.id ? -1 : 1));
  }

  const quoted = quotations(text);
  const found = new Map<string, MistakePlaces>();
  for (let at = 0; at < tokens.length; at++) {
    const first = tokens[at]!.normalised;
    const candidates = byFirstWord.get(STARTS_WITH_DIGIT.test(first) ? NUMBER : first);
    const pattern = candidates?.find((candidate) => matches(candidate, text, tokens, at));
    if (!pattern) continue;
    const { start } = tokens[at]!;
    const { end } = tokens[at + pattern.words.length - 1]!;
    if (quoted.some((span) => start < span.end && end > span.start)) continue;
    const places = found.get(pattern.id) ?? { id: pattern.id, occurrences: [] };
    places.occurrences.push({ start, end, text: text.slice(start, end) });
    found.set(pattern.id, places);
    at += pattern.words.length - 1;
  }
  return [...found.values()];
}

/**
 * Phrases that can stand between a word and what it needs: "it depends of course on income",
 * "it decreased on average". Their first word isn't the learner's preposition.
 */
const ADVERBIAL =
  /^(of (course|late)|on average|on (my|our|your|their|its|his|her) own|for the most part|about \p{N}.*|to (some|any|a|an|the|what|such an?)( \S+){0,2} (extent|degree)|with regard)( |$)/u;

function matches(
  { words, commaBefore, startsSentence, beforeComma }: Pattern,
  text: string,
  tokens: readonly Token[],
  at: number,
) {
  const last = at + words.length - 1;
  if (startsSentence && !tokens[at]!.startsSentence) return false;
  if (beforeComma && text[tokens[last]?.end ?? 0] !== ",") return false;
  const following = tokens.slice(last, last + 5).map((token) => token.normalised);
  if (ADVERBIAL.test(following.join(" "))) return false;
  return words.every((choices, index) => {
    const token = tokens[at + index];
    if (!token) return false;
    if (index > 0 && token.startsClause) {
      const gap = text.slice(tokens[at + index - 1]!.end, token.start);
      if (!commaBefore.includes(index) || !/^, *$/.test(gap)) return false;
    }
    // "Schools' lack of money" isn't "schools lack of money", but its token is just "schools".
    if (/['’]/.test(text[token.end] ?? "")) return false;
    return (
      choices.has(token.normalised) ||
      (choices.has(NUMBER) && STARTS_WITH_DIGIT.test(token.normalised))
    );
  });
}

/** Text between double quotation marks that close in the same paragraph. Takes linear time. */
function quotations(text: string): TextSpan[] {
  return [...text.matchAll(/“[^“”\n\r]*”|"[^"\n\r]*"/g)].map(({ index, 0: quote }) => ({
    start: index,
    end: index + quote.length,
  }));
}
