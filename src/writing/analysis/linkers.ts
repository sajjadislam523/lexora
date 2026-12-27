import type { DiscourseFunction, LinkerPosition } from "@/language/schema/vocabulary";

import type { TextSpan, Token } from "./tokens";

/**
 * The linking words in a draft (P10.2, .devloop/SPEC.md → W4), found by matching the published
 * linkers' forms against whole words. Pure and deterministic: the caller reads the linkers.
 */

/** From this many uses, one linker is worth varying. A first guess, checked on the model answers. */
export const LINKER_OVERUSE_FROM = 3;

/** A published linker, as the analysis needs it. */
export type LinkerEntry = {
  senseId: string;
  headword: string;
  /** Normalised, inflections and spelling variants included ("though", "whilst"). */
  forms: readonly string[];
  /** In authored order: the first is its group. */
  functions: readonly DiscourseFunction[];
  positions: readonly LinkerPosition[];
};

export type Occurrence = TextSpan & {
  /** The text itself, as the learner wrote it. */
  text: string;
};

export type LinkerFinding = {
  senseId: string;
  headword: string;
  /** Null for the linkers that sum up or restate, which have no authored function. */
  function: DiscourseFunction | null;
  occurrences: Occurrence[];
  overused: boolean;
};

type Form = { words: string[]; entry: LinkerEntry };

/**
 * Every linker used, in the order each first appears. At one place the longest form wins, so "in
 * addition to" is never also "in addition", and no word belongs to two linkers.
 */
export function findLinkers(
  text: string,
  tokens: readonly Token[],
  linkers: readonly LinkerEntry[],
): LinkerFinding[] {
  const byFirstWord = new Map<string, Form[]>();
  for (const entry of linkers) {
    for (const form of entry.forms) {
      const words = form.split(" ");
      const first = words[0]!;
      byFirstWord.set(first, [...(byFirstWord.get(first) ?? []), { words, entry }]);
    }
  }
  for (const forms of byFirstWord.values()) {
    // Equal lengths keep a fixed order, whatever order the linkers came in.
    forms.sort(
      (a, b) => b.words.length - a.words.length || (a.entry.senseId < b.entry.senseId ? -1 : 1),
    );
  }

  const found = new Map<string, LinkerFinding>();
  for (let at = 0; at < tokens.length; at++) {
    const form = byFirstWord.get(tokens[at]!.normalised)?.find((form) => matches(form, tokens, at));
    if (!form) continue;
    const { entry, words } = form;
    const finding = found.get(entry.senseId) ?? {
      senseId: entry.senseId,
      headword: entry.headword,
      function: entry.functions[0] ?? null,
      occurrences: [],
      overused: false,
    };
    const start = tokens[at]!.start;
    const end = tokens[at + words.length - 1]!.end;
    finding.occurrences.push({ start, end, text: text.slice(start, end) });
    finding.overused = finding.occurrences.length >= LINKER_OVERUSE_FROM;
    found.set(entry.senseId, finding);
    at += words.length - 1;
  }
  return [...found.values()];
}

function matches({ words, entry }: Form, tokens: readonly Token[], at: number) {
  const inPlace = words.every((word, index) => {
    const token = tokens[at + index];
    // Punctuation inside it means these words aren't one phrase.
    return token?.normalised === word && (index === 0 || !token.startsClause);
  });
  if (!inPlace) return false;
  // "The overall trend" and "is firstly a duty" aren't linking words.
  const startOnly = entry.positions.every((position) => position === "start");
  if (startOnly && !tokens[at]!.startsClause) return false;
  return !hasOtherMeaning(words, tokens, at);
}

const NUMBER = /^\p{N}/u;
const TIME_AFTER_SINCE = new Set(
  "then last january february march april may june july august september october november december".split(
    " ",
  ),
);

/** Linkers whose word is often something else: "since 1990", "for a while" and "because of". */
function hasOtherMeaning(words: readonly string[], tokens: readonly Token[], at: number) {
  if (words.join(" ") === "because of") return tokens[at + 2]?.normalised === "course";
  if (words.length > 1) return false;
  if (words[0] === "because") {
    const [of, noun] = [tokens[at + 1], tokens[at + 2]];
    // "Because, of course, it is quick" still gives a reason.
    return of?.normalised === "of" && !of.startsClause && noun?.normalised !== "course";
  }
  if (words[0] === "while") {
    const before = tokens[at - 1]?.normalised;
    return !tokens[at]!.startsClause && (before === "a" || before === "worth");
  }
  if (words[0] !== "since") return false;
  const [next, afterNext] = [tokens[at + 1], tokens[at + 2]].map(
    (token) => token?.normalised ?? "",
  );
  const time = next === "the" ? afterNext! : next!;
  return NUMBER.test(time) || (next !== "the" && TIME_AFTER_SINCE.has(time));
}
