import type { Occurrence } from "./linkers";
import type { TextSpan, Token } from "./tokens";

/**
 * Vocabulary repeated in a draft (P10.3, .devloop/SPEC.md → W5): content words, and phrases of two
 * or three words. Pure and deterministic, and every count can be explained by the places listed.
 */

/** From how many uses a word or a phrase is reported. First guesses, checked on the model answers. */
export const REPEATED_WORD_FROM = 4;
export const REPEATED_PHRASE_FROM = 3;
const PHRASE_LENGTHS = [3, 2] as const;

export type RepetitionFinding = {
  kind: "word" | "phrase";
  /** The form used most, normalised ("increase"); the first one used on a tie. */
  label: string;
  /** Every different form used, normalised, in order of first use. */
  forms: string[];
  occurrences: Occurrence[];
};

/**
 * Words that carry grammar rather than meaning, and everyday ones no learner should be told to
 * replace. This list is the analysis' own: search has others for its own purpose.
 */
export const STOP_WORDS: ReadonlySet<string> = new Set(
  `a an the this that these those there here
   i me my mine myself we us our ours ourselves you your yours yourself yourselves
   he him his himself she her hers herself it its itself they them their theirs themselves
   one ones someone somebody something anyone anybody anything everyone everybody everything
   nobody nothing none who whom whose which what when where why how whoever whatever whether
   am is are was were be been being have has had having do does did doing done
   can could may might must shall should will would ought need cannot
   and but or nor so yet if then than as because although though while whereas since unless until
   of in on at by for from to into onto with without within about above across after against along
   among around before behind below beneath beside besides between beyond down during except inside
   like near off out outside over past per through throughout toward towards under up upon via
   not no yes all any both each either neither every few fewer less least little many more most much
   several some such other others another same own only just even also too very quite rather
   enough almost again ever never always often sometimes usually still already now once twice
   soon later however therefore thus hence perhaps maybe well else instead away back
   first second third last next two three four five six seven eight nine ten hundred thousand million
   billion half percent cent
   get gets got getting go goes going gone went make makes made making take takes took taken taking
   let lets put puts say says said come comes came coming give gives gave given giving
   i'm i've i'd i'll we're we've we'd we'll you're you've you'd you'll he's he'd he'll she's she'd
   she'll it's it'd it'll they're they've they'd they'll that's there's what's who's here's let's
   isn't aren't wasn't weren't don't doesn't didn't haven't hasn't hadn't can't couldn't won't
   wouldn't shouldn't mustn't needn't mightn't`.split(/\s+/),
);

const HAS_LETTER = /\p{L}/u;
const VOWEL = /[aeiouy]/;
/** Plurals no ending rule finds, and words the rules would take for a form of another word. */
const IRREGULAR: ReadonlyMap<string, string> = new Map([
  ["children", "child"],
  ["men", "man"],
  ["women", "woman"],
  ["lives", "life"],
  ["feet", "foot"],
  ["buses", "bus"],
  ["gases", "gas"],
  ...["news", "humane", "morale", "locale", "suite", "paste", "bathe", "clothes"].map(
    (word) => [word, word] as const,
  ),
]);

/**
 * The words and phrases used often enough to notice, most used first.
 *
 * `baseForms` maps an authored form to its item's base form ("rose" → "rise"), so Lexora's own
 * words group by what the content says; other words group by their endings. Words inside `ignored`
 * (the linkers already reported) count for nothing.
 */
export function findRepetition(
  text: string,
  tokens: readonly Token[],
  baseForms: ReadonlyMap<string, string>,
  ignored: readonly TextSpan[] = [],
): RepetitionFinding[] {
  const skipped = new Set(ignored.flatMap((span) => tokensIn(tokens, span)));
  const keys = tokens.map((token, at) => (skipped.has(at) ? null : wordKey(token, baseForms)));
  const collect = (length: number, from: number) => {
    const groups = new Map<string, number[]>();
    for (let at = 0; at + length <= tokens.length; at++) {
      const key = keyAt(tokens, keys, skipped, at, length);
      if (key === null) continue;
      const places = groups.get(key) ?? [];
      // "Big big big" holds one phrase of two words, not two that share a word.
      if (places.length > 0 && at < places.at(-1)! + length) continue;
      groups.set(key, [...places, at]);
    }
    return [...groups.values()].filter((places) => places.length >= from);
  };

  const findings: RepetitionFinding[] = [];
  /** The words inside a longer phrase already reported. */
  const covered = new Set<number>();
  for (const length of [...PHRASE_LENGTHS, 1]) {
    const isWord = length === 1;
    const reported: number[] = [];
    for (const places of collect(length, isWord ? REPEATED_WORD_FROM : REPEATED_PHRASE_FROM)) {
      // Used only inside a phrase already reported: saying it again would tell the learner nothing.
      if (places.every((at) => range(at, length).every((index) => covered.has(index)))) continue;
      reported.push(...places.flatMap((at) => range(at, length)));
      const occurrences = places.map((at) => {
        const start = tokens[at]!.start;
        const end = tokens[at + length - 1]!.end;
        return { start, end, text: text.slice(start, end) };
      });
      const forms = places.map((at) =>
        range(at, length)
          .map((index) => tokens[index]!.normalised)
          .join(" "),
      );
      findings.push({
        kind: isWord ? "word" : "phrase",
        label: mostUsed(forms),
        forms: [...new Set(forms)],
        occurrences,
      });
    }
    for (const index of reported) covered.add(index);
  }
  return findings.sort(
    (a, b) =>
      b.occurrences.length - a.occurrences.length ||
      a.occurrences[0]!.start - b.occurrences[0]!.start ||
      b.occurrences[0]!.end - a.occurrences[0]!.end,
  );
}

const range = (from: number, length: number) =>
  Array.from({ length }, (_, offset) => from + offset);

function tokensIn(tokens: readonly Token[], { start, end }: TextSpan) {
  return tokens.flatMap((token, at) => (token.start < end && token.end > start ? [at] : []));
}

/** What a word counts as, or null for one that is never reported. */
function wordKey({ normalised }: Token, baseForms: ReadonlyMap<string, string>) {
  if (STOP_WORDS.has(normalised) || !HAS_LETTER.test(normalised)) return null;
  const word = normalised.replace(/'s?$/, "");
  if (word.length < 2 || STOP_WORDS.has(word)) return null;
  return stem(baseForms.get(word) ?? word);
}

/**
 * The phrase starting at a word, or null when there is none to report. It starts and ends with a
 * content word ("number of people" is one, "of the people" isn't), and never runs over punctuation
 * or a linker.
 */
function keyAt(
  tokens: readonly Token[],
  keys: readonly (string | null)[],
  skipped: ReadonlySet<number>,
  at: number,
  length: number,
) {
  if (keys[at] === null || keys[at + length - 1] === null) return null;
  const parts: string[] = [];
  for (const index of range(at, length)) {
    if (skipped.has(index) || (index > at && tokens[index]!.startsClause)) return null;
    parts.push(keys[index] ?? tokens[index]!.normalised);
  }
  return parts.join(" ");
}

function mostUsed(forms: readonly string[]) {
  const counts = new Map<string, number>();
  for (const form of forms) counts.set(form, (counts.get(form) ?? 0) + 1);
  // The first form wins a tie, because a Map keeps the order forms were added in.
  return [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

/**
 * A word without its regular ending, so "city" and "cities", or "work", "worked" and "working", count
 * together. The result is a key to compare, never shown. Simple on purpose: when unsure it leaves a
 * word alone, because a group split in two is better than two words counted as one.
 */
export function stem(word: string) {
  return IRREGULAR.get(word) ?? withoutFinalE(withoutEnding(word));
}

/**
 * One short vowel and one consonant ("car", "plan", "sit"). Here a final "e" makes another word
 * ("care", "plane", "site"), and a verb doubles its consonant ("planned"), so "caring" is "care".
 */
const SHORT = /^[^aeiouy]*[aeiouy][^aeiouywx]$/;

function withoutEnding(word: string) {
  if (word.length <= 3) return word;
  if (/(ies|ied)$/.test(word)) return word.length > 4 ? `${word.slice(0, -3)}y` : word;
  if (/(ss|zz|x|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (/[^sui]s$/.test(word)) return word.slice(0, -1);
  const verb = /^(.*?)(?:ing|ed)$/.exec(word)?.[1];
  // "Need", "speed", "spring" and "thing" have no ending to take off.
  if (!verb || word.endsWith("eed") || !VOWEL.test(verb)) return word;
  if (SHORT.test(verb)) return `${verb}e`;
  if (verb.length < 3) return word;
  return verb.length > 3 && /([^aeioulsz])\1$/.test(verb) ? verb.slice(0, -1) : verb;
}

/** "House" and "housing" meet without the "e"; a short word keeps it. */
function withoutFinalE(word: string) {
  const rest = word.slice(0, -1);
  return word.length > 3 && word.endsWith("e") && !SHORT.test(rest) ? rest : word;
}
