import { describe, expect, it } from "vitest";

import { evaluateAnswer } from "./answers";
import { EXERCISE_TYPES, generateExercises, inFocus, type PracticeMaterial } from "./exercises";

/** Put the words in order (Phase 19 specification §1 and §2). */
const material = (text: string, order: string | null): PracticeMaterial => ({
  senseId: "pupil.child",
  itemKind: "word",
  term: "pupil",
  definition: "a child at school",
  forms: ["pupil"],
  examples: [
    {
      id: "pupil.child:ex1",
      text,
      highlights: [],
      patternId: "pupil.child:p1",
      collocationId: "pupil.child:c1",
      accept: [],
      acceptPreposition: [],
      exclude: [],
      order,
    },
  ],
  patterns: [],
  mistakes: [],
  register: [],
});
const SENTENCE = "Many primary school pupils walk to school.";
const WORDS = "school pupils walk to";
const only = (reviews = 0, text = SENTENCE, order: string | null = WORDS) =>
  generateExercises(material(text, order), reviews).find((e) => e.prompt.type === "word_order");

describe("the words to put in order", () => {
  it("shows them shuffled, with the rest of the sentence in place", () => {
    const { prompt, key, source } = only()!;
    expect(prompt).toMatchObject({
      id: "word_order:pupil.child:ex1",
      type: "word_order",
      cue: "a child at school",
      order: { before: "Many primary", after: "school." },
    });
    expect([...prompt.order!.words].sort()).toEqual(["pupils", "school", "to", "walk"]);
    expect(key).toEqual({ kind: "order", expected: WORDS });
    expect(source).toBe("pupil.child:ex1");
  });

  it("shuffles the same way for the same review, and never into the right order", () => {
    const orders = new Set<string>();
    for (let reviews = 0; reviews < 200; reviews++) {
      const { words } = only(reviews)!.prompt.order!;
      expect(only(reviews)!.prompt.order!.words).toEqual(words);
      expect(words.join(" ")).not.toBe(WORDS);
      orders.add(words.join(" "));
    }
    expect(orders.size).toBeGreaterThan(10);
  });

  it("is asked only when the author names the words", () => {
    expect(only(0, SENTENCE, null)).toBeUndefined();
  });

  it.each([
    ["three words", "pupils walk to"],
    ["nine words", "one two three four five six seven eight nine"],
    ["words that aren't in the sentence", "school children walk to"],
    ["another case", "School pupils walk to"],
    ["the first word", "Many primary school pupils"],
    ["two spaces", "school  pupils walk to"],
    ["part of a word", "school pupils walk t"],
  ])("skips %s", (_, order) => {
    expect(only(0, SENTENCE, order)).toBeUndefined();
  });

  it("skips words with punctuation between them, or found twice", () => {
    expect(only(0, "Most pupils walk, ride or run.", "pupils walk ride or")).toBeUndefined();
    expect(only(0, "So we go to school as we go to school.", "we go to school")).toBeUndefined();
  });

  it("allows apostrophes and hyphens inside words, and ends with the sentence", () => {
    const { order } = only(
      0,
      "Do children’s well-known schools close?",
      "children’s well-known schools close",
    )!.prompt;
    expect(order).toMatchObject({ before: "Do", after: "?" });
  });

  it("comes last in the rotation, and in neither drill", () => {
    expect(EXERCISE_TYPES.at(-1)).toBe("word_order");
    for (const focus of ["prepositions", "collocations"] as const) {
      expect(inFocus(material(SENTENCE, WORDS), focus)(only()!)).toBe(false);
    }
  });
});

describe("checking an order", () => {
  const { key } = only()!;

  it("accepts the sentence's order", () => {
    expect(evaluateAnswer(key, WORDS)).toEqual({
      valid: true,
      outcome: "correct",
      match: "expected",
      mistakeId: null,
      answer: WORDS,
    });
  });

  it("marks any other order of the same words wrong, and keeps it", () => {
    expect(evaluateAnswer(key, "pupils school walk to")).toEqual({
      valid: true,
      outcome: "incorrect",
      match: "unrecognised",
      mistakeId: null,
      answer: "pupils school walk to",
    });
  });

  it("refuses anything that isn't exactly these words", () => {
    for (const given of [
      "school pupils walk",
      `${WORDS} to`,
      "school children walk to",
      "a",
      " ",
    ]) {
      expect(evaluateAnswer(key, given), given).toEqual({ valid: false });
    }
  });
});
