/**
 * Review exercises generated from authored content (Phase 5, specification §11–13). Pure and
 * deterministic: the same material always gives the same exercises, in the same order, with the
 * same IDs. Nothing is inferred — no synonyms, similarity, fuzzy matching or models. When the
 * authored content doesn't establish an exercise and its answer, the exercise isn't generated.
 *
 * Eight types, from authored structures (Phase 5, Phase 15's specification §2 and Phase 19's):
 *
 * - `term` (complete the sentence): an example with the item's own form blanked;
 * - `preposition` (type the preposition): an example linked to a preposition pattern, with the
 *   pattern's preposition blanked;
 * - `mistake` (which is correct?): an authored mistake, its wrong and right versions as options;
 * - `correction` (correct the sentence): an authored mistake's wrong version, to fix by typing;
 * - `term_choice` and `preposition_choice` (choose the word): a `term` or `preposition` blank
 *   with its answer and the authored wrong answers for it as options;
 * - `register` (which is more formal?): an authored `more_formal` relation's two headwords;
 * - `word_order` (put the words in order): the words an example names as having one natural order.
 *
 * Each exercise has a client-safe `prompt` and a server-only `key`, the authored answers that
 * `evaluateAnswer` (./answers.ts) checks against. Generating changes nothing: no card, log or
 * schedule.
 */
import type { MistakeType, PracticeBlank } from "@/language/schema/vocabulary";

import { normaliseAnswer } from "./answers";

export const EXERCISE_TYPES = [
  "term",
  "preposition",
  "mistake",
  "correction",
  "term_choice",
  "preposition_choice",
  "register",
  "word_order",
] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];
export type { PracticeBlank };

/**
 * The types a card's rotation asks, in order (Phase 15 specification §2.4): Phase 5's three, then
 * Phase 15's, then Phase 19's, so each round still starts with typed recall.
 */
export const ROTATION: readonly ExerciseType[] = EXERCISE_TYPES;

/** What a drill practises (Phase 15 §3): one kind of language, over due cards only. */
export const PRACTICE_FOCI = ["prepositions", "collocations"] as const;
export type PracticeFocus = (typeof PRACTICE_FOCI)[number];

/** Opaque option ids of a choice exercise, in the order shown. */
export const OPTION_IDS = ["a", "b", "c", "d"] as const;
export type OptionId = (typeof OPTION_IDS)[number];

/** Everything the generator reads about one sense: authored rows, as imported. */
export type PracticeMaterial = {
  senseId: string;
  /** The item's kind: preposition-pattern items get no `term` exercise (it would be trivial). */
  itemKind: string;
  /** The item's headword, for display. */
  term: string;
  /** Set when the item has more than one sense. */
  senseLabel?: string;
  definition: string;
  /** Every authored form of the item (lemma, inflections, spelling variants, contractions). */
  forms: string[];
  examples: {
    /** Global ID: `<sense id>:<local id>`. */
    id: string;
    text: string;
    /** Character spans of the authored highlights, in text order. */
    highlights: { start: number; end: number }[];
    /** Global ID of the preposition pattern the example shows, if any. */
    patternId: string | null;
    /** Global ID of the collocation the example shows, if any (the collocation drill). */
    collocationId: string | null;
    /** Authored `practice` data: also-correct answers and blanks not to generate. */
    accept: string[];
    acceptPreposition: string[];
    exclude: PracticeBlank[];
    /** Authored `practice.order`: words of the sentence that have one natural order. */
    order: string | null;
  }[];
  patterns: {
    id: string;
    base: string;
    preposition: string;
    /** Display pattern, e.g. `be responsible for + noun / -ing`. */
    pattern: string;
    note: string | null;
    mistakeId: string | null;
  }[];
  mistakes: { id: string; wrong: string; right: string; type: string; explanation: string }[];
  /**
   * Published senses an authored `more_formal` relation pairs with this one, either way round:
   * `partnerIsFormal` when the partner is the more formal choice. Sorted by partner sense id.
   */
  register: { senseId: string; term: string; partnerIsFormal: boolean; note: string | null }[];
};

/** A sentence with one blank: text before it, the blank, text after it. */
export type SentencePart = string | { gap: 0 };

/** What the learner is shown. Never contains the answer. */
export type ExercisePrompt = {
  id: string;
  type: ExerciseType;
  senseId: string;
  term: string;
  senseLabel?: string;
  /** `term`, `preposition` and the choose-the-word types: the authored example with one blank. */
  sentence?: SentencePart[];
  /** `term`: how many words the blank holds (not `term_choice`: it could point to the answer). */
  blankWords?: number;
  /**
   * The meaning (`term`, `term_choice`, `word_order`), the pattern with its preposition hidden (`preposition`,
   * `preposition_choice`), the kind of mistake (`correction`) or the question (`mistake`,
   * `register`).
   */
  cue: string;
  /** `correction`: the sentence to correct, as the field starts. */
  text?: string;
  /** Choice types: the options, in this card's order, under opaque IDs. */
  options?: { id: OptionId; text: string }[];
  /** `word_order`: the words to order, shuffled, and the sentence before and after them. */
  order?: { before: string; words: string[]; after: string };
};

/** How an answer is checked: authored values only, normalised with `normaliseAnswer`. */
export type ExerciseKey =
  | {
      kind: "typed";
      /** The answer as written in the sentence, shown in feedback. */
      expected: string;
      /** Other authored forms of the item: correct, with the sentence's form shown. */
      forms: string[];
      /** Authored `practice.accept` / `accept_preposition`: also correct. */
      accepted: string[];
      /** Authored wrong answers: a recognised mistake, with its explanation. */
      mistakes: { answer: string; mistakeId: string }[];
    }
  | {
      kind: "choice";
      expected: string;
      correctOption: OptionId;
      /** Every other option, with the authored mistake it shows (null: no mistake, `register`). */
      wrong: { option: OptionId; mistakeId: string | null }[];
    }
  | {
      kind: "order";
      /** The words, in the sentence's order. */
      expected: string;
    };

export type Exercise = {
  prompt: ExercisePrompt;
  key: ExerciseKey;
  /** The authored structure it comes from: an example or a mistake ID. */
  source: string;
  /** Authored text for feedback: the sense's best-when or the mistake's explanation is added by the caller. */
  explanation?: string;
};

type Token = { start: number; end: number; word: string };

/** The sentence's words with their character positions, normalised as answers are. */
function tokenise(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)) {
    tokens.push({
      start: match.index,
      end: match.index + match[0].length,
      word: normaliseAnswer(match[0]),
    });
  }
  return tokens;
}

const wordsOf = (phrase: string) => tokenise(phrase).map((token) => token.word);

/** Every place the words occur in a row, as token indexes. */
function occurrences(tokens: Token[], words: string[]) {
  const found: number[] = [];
  if (words.length === 0) return found;
  for (let at = 0; at + words.length <= tokens.length; at++) {
    if (words.every((word, offset) => tokens[at + offset]!.word === word)) found.push(at);
  }
  return found;
}

const inside = (span: { start: number; end: number }, start: number, end: number) =>
  span.start <= start && end <= span.end;

/** The sentence with characters `start`–`end` replaced by one blank. */
function blanked(text: string, start: number, end: number): SentencePart[] {
  const parts: SentencePart[] = [];
  if (start > 0) parts.push(text.slice(0, start));
  parts.push({ gap: 0 });
  if (end < text.length) parts.push(text.slice(end));
  return parts;
}

/**
 * The words that differ between an authored mistake and its correction: the wrong part and the
 * right part, after the words they share at the start and end.
 */
export function mistakeDifference(mistake: { wrong: string; right: string }) {
  const wrong = wordsOf(mistake.wrong);
  const right = wordsOf(mistake.right);
  let start = 0;
  while (start < wrong.length && start < right.length && wrong[start] === right[start]) start++;
  let shared = 0;
  while (
    start + shared < wrong.length &&
    start + shared < right.length &&
    wrong[wrong.length - 1 - shared] === right[right.length - 1 - shared]
  ) {
    shared++;
  }
  return {
    wrong: wrong.slice(start, wrong.length - shared).join(" "),
    right: right.slice(start, right.length - shared).join(" "),
  };
}

/** Authored mistakes whose correction is exactly `expected`, as the wrong answers that show them. */
function recognisedMistakes(material: PracticeMaterial, expected: string) {
  const answer = normaliseAnswer(expected);
  return material.mistakes.flatMap((mistake) => {
    const difference = mistakeDifference(mistake);
    return difference.right === answer && difference.wrong
      ? [{ answer: difference.wrong, mistakeId: mistake.id }]
      : [];
  });
}

const unique = (values: string[], without: string) =>
  [...new Set(values.map(normaliseAnswer))].filter((value) => value && value !== without);

/**
 * Complete the sentence (§12.1): the longest authored form of the item found, as whole words in
 * a row, inside a highlight. Skipped for preposition-pattern items, `exclude: [term]`, a form
 * split by another word ("take urgent measures"), a form that occurs twice, or a blank that
 * would be the whole sentence.
 */
function termExercise(
  material: PracticeMaterial,
  example: PracticeMaterial["examples"][number],
): Exercise | null {
  if (material.itemKind === "preposition_pattern" || example.exclude.includes("term")) return null;
  const tokens = tokenise(example.text);
  const forms = [...new Set(material.forms.map(wordsOf).map((words) => words.join(" ")))]
    .filter(Boolean)
    .map((form) => form.split(" "))
    .sort((a, b) => b.length - a.length || b.join(" ").length - a.join(" ").length);

  for (const form of forms) {
    const at = occurrences(tokens, form);
    const inHighlight = at.filter((index) =>
      example.highlights.some((span) =>
        inside(span, tokens[index]!.start, tokens[index + form.length - 1]!.end),
      ),
    );
    if (inHighlight.length === 0) continue;
    if (at.length > 1 || form.length === tokens.length) return null;
    const first = tokens[inHighlight[0]!]!;
    const last = tokens[inHighlight[0]! + form.length - 1]!;
    const expected = example.text.slice(first.start, last.end);
    const answer = normaliseAnswer(expected);
    return {
      prompt: {
        id: `term:${example.id}`,
        type: "term",
        senseId: material.senseId,
        term: material.term,
        ...(material.senseLabel && { senseLabel: material.senseLabel }),
        sentence: blanked(example.text, first.start, last.end),
        blankWords: form.length,
        cue: material.definition,
      },
      key: {
        kind: "typed",
        expected,
        forms: unique(material.forms, answer),
        accepted: unique(example.accept, answer),
        mistakes: recognisedMistakes(material, expected),
      },
      source: example.id,
    };
  }
  return null;
}

/**
 * Type the preposition (§12.2): an example linked to a pattern whose highlight ends with the
 * pattern's preposition, which becomes the blank. Skipped for `exclude: [preposition]`, a
 * highlight that doesn't end with it, or a preposition that occurs twice in the highlight.
 */
function prepositionExercise(
  material: PracticeMaterial,
  example: PracticeMaterial["examples"][number],
): Exercise | null {
  if (!example.patternId || example.exclude.includes("preposition")) return null;
  const pattern = material.patterns.find((p) => p.id === example.patternId);
  if (!pattern) return null;
  const preposition = normaliseAnswer(pattern.preposition);
  if (!preposition || preposition.includes(" ")) return null;
  const tokens = tokenise(example.text);

  for (const span of example.highlights) {
    const within = tokens.filter((token) => inside(span, token.start, token.end));
    const last = within.at(-1);
    if (!last || last.word !== preposition) continue;
    if (within.filter((token) => token.word === preposition).length > 1) return null;
    const cue = pattern.pattern.replace(
      new RegExp(
        `(^|[^\\p{L}\\p{N}])${escapeRegExp(pattern.preposition)}(?=$|[^\\p{L}\\p{N}])`,
        "giu",
      ),
      "$1___",
    );
    return {
      prompt: {
        id: `preposition:${example.id}`,
        type: "preposition",
        senseId: material.senseId,
        term: material.term,
        ...(material.senseLabel && { senseLabel: material.senseLabel }),
        sentence: blanked(example.text, last.start, last.end),
        cue,
      },
      key: {
        kind: "typed",
        expected: example.text.slice(last.start, last.end),
        forms: [],
        accepted: unique(example.acceptPreposition, preposition),
        mistakes: recognisedMistakes(material, pattern.preposition),
      },
      source: example.id,
      ...(pattern.note && { explanation: pattern.note }),
    };
  }
  return null;
}

/**
 * Which is correct? (§12.3): an authored mistake's two versions. Skipped only when they read the
 * same as written (they then can't be told apart). Option order comes from the card, so it varies
 * between reviews without randomness: `(reviews + the mistake's position) mod 2`.
 */
function mistakeExercise(
  material: PracticeMaterial,
  mistake: PracticeMaterial["mistakes"][number],
  position: number,
  reviews: number,
): Exercise | null {
  const right = mistake.right.trim();
  const wrong = mistake.wrong.trim();
  if (!right || !wrong || right === wrong) return null;
  const rightFirst = (reviews + position) % 2 === 0;
  const options: ExercisePrompt["options"] = rightFirst
    ? [
        { id: "a", text: right },
        { id: "b", text: wrong },
      ]
    : [
        { id: "a", text: wrong },
        { id: "b", text: right },
      ];
  return {
    prompt: {
      id: `mistake:${mistake.id}`,
      type: "mistake",
      senseId: material.senseId,
      term: material.term,
      ...(material.senseLabel && { senseLabel: material.senseLabel }),
      cue: "Which is correct?",
      options,
    },
    key: {
      kind: "choice",
      expected: right,
      correctOption: rightFirst ? "a" : "b",
      wrong: [{ option: rightFirst ? "b" : "a", mistakeId: mistake.id }],
    },
    source: mistake.id,
    explanation: mistake.explanation,
  };
}

/** The cue of a correction exercise: what kind of mistake the sentence has. */
export const MISTAKE_KIND: Record<MistakeType, string> = {
  preposition: "A preposition mistake",
  collocation: "A collocation mistake",
  word_form: "A word-form mistake",
  countability: "A countable–uncountable mistake",
  punctuation: "A punctuation mistake",
  register: "A register mistake",
  confusion: "Two words confused",
  grammar: "A grammar mistake",
};

/** The longest an answer may be, here and in the request schema: a correction must fit it. */
export const ANSWER_MAX_CHARS = 80;

/**
 * Correct the sentence (Phase 15 §2.2): an authored mistake's wrong version, prefilled, to fix by
 * typing. The authored correction is the answer; the unchanged sentence is that mistake. Skipped
 * when the two read the same after normalisation, or either is longer than an answer may be.
 */
function correctionExercise(
  material: PracticeMaterial,
  mistake: PracticeMaterial["mistakes"][number],
): Exercise | null {
  const right = mistake.right.trim();
  const wrong = mistake.wrong.trim();
  if (!right || !wrong || normaliseAnswer(right) === normaliseAnswer(wrong)) return null;
  if (right.length > ANSWER_MAX_CHARS || wrong.length > ANSWER_MAX_CHARS) return null;
  return {
    prompt: {
      id: `correction:${mistake.id}`,
      type: "correction",
      senseId: material.senseId,
      term: material.term,
      ...(material.senseLabel && { senseLabel: material.senseLabel }),
      cue: MISTAKE_KIND[mistake.type as MistakeType] ?? "A mistake",
      text: wrong,
    },
    key: {
      kind: "typed",
      expected: right,
      forms: [],
      accepted: [],
      mistakes: [{ answer: normaliseAnswer(wrong), mistakeId: mistake.id }],
    },
    source: mistake.id,
    explanation: mistake.explanation,
  };
}

/**
 * Choose the word (Phase 15 §2.1): a typed `term` or `preposition` blank, with its answer and up to
 * three authored wrong answers for it as options. Every option is shown normalised (lower case),
 * so the sentence's capitals can't give the answer away. Skipped for `exclude`, or when no
 * authored wrong answer is left once those that are also correct are dropped. The options start
 * at `(turn + position) mod n` (see `generateExercises` for `turn`), so the right one moves each
 * time the card comes back to this exercise, without randomness.
 */
function choiceExercise(
  material: PracticeMaterial,
  typed: Exercise,
  position: number,
  turn: number,
): Exercise | null {
  if (typed.key.kind !== "typed" || typed.prompt.type === "correction") return null;
  const type = typed.prompt.type === "term" ? "term_choice" : "preposition_choice";
  const example = material.examples.find((e) => e.id === typed.source);
  if (!example || example.exclude.includes(type)) return null;
  const expected = normaliseAnswer(typed.key.expected);
  const correct = new Set([expected, ...typed.key.forms, ...typed.key.accepted]);
  const wrong: { answer: string; mistakeId: string }[] = [];
  for (const mistake of typed.key.mistakes) {
    if (correct.has(mistake.answer) || wrong.some((w) => w.answer === mistake.answer)) continue;
    if (wrong.length < OPTION_IDS.length - 1) wrong.push(mistake);
  }
  if (wrong.length === 0) return null;
  const list = [{ text: expected, mistakeId: null as string | null }].concat(
    wrong.map((w) => ({ text: w.answer, mistakeId: w.mistakeId })),
  );
  const start = (turn + position) % list.length;
  const shown = [...list.slice(start), ...list.slice(0, start)].map((option, i) => ({
    ...option,
    id: OPTION_IDS[i]!,
  }));
  const right = shown.find((option) => option.mistakeId === null)!;
  // Not the typed prompt's `blankWords`: the right answer's word count could point to it.
  const { blankWords: _hidden, ...prompt } = typed.prompt;
  return {
    prompt: {
      ...prompt,
      id: `${type}:${example.id}`,
      type,
      options: shown.map(({ id, text }) => ({ id, text })),
    },
    key: {
      kind: "choice",
      expected: typed.key.expected,
      correctOption: right.id,
      wrong: shown
        .filter((option) => option !== right)
        .map((option) => ({ option: option.id, mistakeId: option.mistakeId })),
    },
    source: typed.source,
    ...(typed.explanation && { explanation: typed.explanation }),
  };
}

/**
 * Which is more formal? (Phase 15 §2.3): the two headwords of an authored `more_formal` relation,
 * asked on either sense's card as the same question, so it states only the authored claim. The
 * more formal one is right; the other is a wrong option that shows no authored mistake. Skipped
 * when the two headwords read the same. Order: `(turn + position) mod 2`.
 */
function registerExercise(
  material: PracticeMaterial,
  partner: PracticeMaterial["register"][number],
  position: number,
  turn: number,
): Exercise | null {
  if (normaliseAnswer(partner.term) === normaliseAnswer(material.term)) return null;
  const formal = partner.partnerIsFormal ? partner.term : material.term;
  const informal = partner.partnerIsFormal ? material.term : partner.term;
  const formalFirst = (turn + position) % 2 === 0;
  return {
    prompt: {
      id: `register:${partner.senseId}`,
      type: "register",
      senseId: material.senseId,
      term: material.term,
      ...(material.senseLabel && { senseLabel: material.senseLabel }),
      cue: "In formal writing, which is more formal?",
      options: formalFirst
        ? [
            { id: "a", text: formal },
            { id: "b", text: informal },
          ]
        : [
            { id: "a", text: informal },
            { id: "b", text: formal },
          ],
    },
    key: {
      kind: "choice",
      expected: formal,
      correctOption: formalFirst ? "a" : "b",
      wrong: [{ option: formalFirst ? "b" : "a", mistakeId: null }],
    },
    source: partner.senseId,
    ...(partner.note && { explanation: partner.note }),
  };
}

/** What `practice.order` must be; `content:check` says it when it isn't. */
export const ORDER_RULE =
  "it must be 4–8 words found once in the sentence, after its first word, with only single spaces between them";
const ORDER_WORD = "[\\p{L}\\p{N}]+(?:['’-][\\p{L}\\p{N}]+)*";
const ORDER_WORDS = new RegExp(`^${ORDER_WORD}(?: ${ORDER_WORD}){3,7}$`, "u");

/** A stable number from a string (FNV-1a, mixed), so an order can vary by example without randomness. */
function hash(value: string) {
  let h = 2166136261;
  for (const char of value) h = Math.imul(h ^ char.codePointAt(0)!, 16777619);
  // Mixed once more: without this, values that differ only at the end keep nearly the same order.
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The words in an order that depends only on them, the example and `turn`, and is never the
 * right one: sorted by a hash, then turned by one when that happens to give the right order.
 */
function shuffled(words: string[], id: string, turn: number) {
  const order = words
    .map((word, i) => ({ word, i, by: hash(`${id}|${turn}|${i}`) }))
    .sort((a, b) => a.by - b.by || a.i - b.i)
    .map(({ word }) => word);
  const own = (list: string[]) => list.every((word, i) => word === words[i]);
  while (own(order) && new Set(order).size > 1) order.push(order.shift()!);
  return order;
}

/**
 * Put the words in order (Phase 19 §2): the words an example's author named as having one natural
 * order in their place; the rest of the sentence is given. The order they are shown in plays no
 * part in checking. Skipped when they don't have the form `ORDER_RULE` describes.
 */
function orderExercise(
  material: PracticeMaterial,
  example: PracticeMaterial["examples"][number],
  turn: number,
): Exercise | null {
  const { order, text } = example;
  if (!order || !ORDER_WORDS.test(order) || order.length > ANSWER_MAX_CHARS) return null;
  const words = wordsOf(order);
  const tokens = tokenise(text);
  const at = occurrences(tokens, words);
  if (at.length !== 1 || at[0] === 0) return null;
  const start = tokens[at[0]!]!.start;
  const end = tokens[at[0]! + words.length - 1]!.end;
  if (text.slice(start, end) !== order) return null;
  return {
    prompt: {
      id: `word_order:${example.id}`,
      type: "word_order",
      senseId: material.senseId,
      term: material.term,
      ...(material.senseLabel && { senseLabel: material.senseLabel }),
      cue: material.definition,
      order: {
        before: text.slice(0, start).trimEnd(),
        words: shuffled(order.split(" "), example.id, turn),
        after: text.slice(end).trimStart(),
      },
    },
    key: { kind: "order", expected: order },
    source: example.id,
  };
}

/**
 * Every exercise of each type the sense's authored content supports, each list in authored order.
 * `reviews` sets Phase 5's `mistake` option order; `turn` sets Phase 15's choice types' order.
 */
function exerciseLists(material: PracticeMaterial, reviews: number, turn: number) {
  const term = material.examples.flatMap((example) => termExercise(material, example) ?? []);
  const preposition = material.examples.flatMap(
    (example) => prepositionExercise(material, example) ?? [],
  );
  const choices = (typed: Exercise[]) =>
    typed.flatMap((exercise, position) => choiceExercise(material, exercise, position, turn) ?? []);
  return {
    term,
    preposition,
    mistake: material.mistakes.flatMap(
      (mistake, position) => mistakeExercise(material, mistake, position, reviews) ?? [],
    ),
    correction: material.mistakes.flatMap((mistake) => correctionExercise(material, mistake) ?? []),
    term_choice: choices(term),
    preposition_choice: choices(preposition),
    register: material.register.flatMap(
      (partner, position) => registerExercise(material, partner, position, turn) ?? [],
    ),
    word_order: material.examples.flatMap(
      (example) => orderExercise(material, example, turn) ?? [],
    ),
  } satisfies Record<ExerciseType, Exercise[]>;
}

/**
 * Every exercise the sense's authored content supports, in review order (§11.3): the lists of
 * `types` (the rotation, by default) taken in turn (t1, p1, m1, c1, …, t2, …), each in authored
 * order.
 * `reviews` (the card's answers so far) only sets the option order of choice exercises. `keep`
 * (a drill's `inFocus`) filters each list first, so `n` and `turn` below are the drill's own.
 *
 * A card asks exercise `reviews mod n`, so it comes back to the same exercise every `n` reviews,
 * always with the same `reviews mod n`: an order set by `reviews` alone could then show the right
 * option in the same place every time (with two options and an even `n`). Phase 15's choice types
 * use `turn = ⌊reviews / n⌋` instead, the times round the list, which moves on each time. Phase 5's
 * `mistake` keeps `reviews`, so a session open across a deploy never sees its options reordered.
 */
export function generateExercises(
  material: PracticeMaterial,
  reviews = 0,
  types: readonly ExerciseType[] = ROTATION,
  keep?: (exercise: Exercise) => boolean,
): Exercise[] {
  // `keep` reads only an exercise's type and source, never its order, so both passes keep the same.
  const pick = (lists: Record<ExerciseType, Exercise[]>) =>
    types.map((type) => (keep ? lists[type].filter(keep) : lists[type]));
  const counted = pick(exerciseLists(material, reviews, 0));
  const n = counted.reduce((sum, list) => sum + list.length, 0);
  const turn = n === 0 ? 0 : Math.floor(reviews / n);
  const lists = turn === 0 ? counted : pick(exerciseLists(material, reviews, turn));
  const ordered: Exercise[] = [];
  for (let round = 0; lists.some((list) => round < list.length); round++) {
    for (const list of lists) if (round < list.length) ordered.push(list[round]!);
  }
  return ordered;
}

/**
 * Which of a sense's exercises a drill asks (Phase 15 §3):
 *
 * - `prepositions`: the preposition blanks, typed or chosen, and the "which is correct?" and
 *   correction of every preposition-type mistake;
 * - `collocations`: the completion blanks, typed or chosen, in examples linked to a collocation,
 *   and the "which is correct?" and correction of every collocation-type mistake.
 *
 * Decided by type and source only, so the drill's list keeps rotation order.
 */
export function inFocus(
  material: PracticeMaterial,
  focus: PracticeFocus,
): (exercise: Exercise) => boolean {
  const mistakeType = focus === "prepositions" ? "preposition" : "collocation";
  const mistakes = new Set(
    material.mistakes.filter((m) => m.type === mistakeType).map((m) => m.id),
  );
  const linked = new Set(
    material.examples.filter((e) => e.collocationId !== null).map((e) => e.id),
  );
  return ({ prompt, source }) => {
    switch (prompt.type) {
      case "mistake":
      case "correction":
        return mistakes.has(source);
      case "preposition":
      case "preposition_choice":
        return focus === "prepositions";
      case "term":
      case "term_choice":
        return focus === "collocations" && linked.has(source);
      case "register":
      case "word_order":
        return false;
    }
  };
}

/**
 * The exercise for a card that has had `reviews` answers: the next one in review order, so each
 * review moves to the next exercise and the list starts again at the end. In a drill, the next of
 * the drill's exercises (`list[reviews mod n]` over that list, §3). Null when the content
 * supports none.
 */
export function exerciseFor(
  material: PracticeMaterial,
  reviews: number,
  focus?: PracticeFocus,
): Exercise | null {
  const exercises = generateExercises(
    material,
    reviews,
    ROTATION,
    focus ? inFocus(material, focus) : undefined,
  );
  return exercises.length === 0 ? null : exercises[reviews % exercises.length]!;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
