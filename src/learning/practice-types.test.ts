import { describe, expect, it } from "vitest";

import { evaluateAnswer } from "./answers";
import {
  EXERCISE_TYPES,
  generateExercises,
  type Exercise,
  type ExerciseType,
  type PracticeMaterial,
  ROTATION,
} from "./exercises";

/**
 * Phase 15's exercise types on hand-written material (no database): choose the word, correct the
 * sentence and which is more formal (specification §2), and the answers each accepts.
 */
type Example = PracticeMaterial["examples"][number];
const example = (id: string, text: string, highlight: string, extra: Partial<Example> = {}) => {
  const start = text.indexOf(highlight);
  return {
    id,
    text,
    highlights: [{ start, end: start + highlight.length }],
    patternId: null,
    collocationId: null,
    accept: [],
    acceptPreposition: [],
    exclude: [],
    order: null,
    ...extra,
  } satisfies Example;
};

const base = {
  itemKind: "word",
  definition: "",
  forms: [],
  examples: [],
  patterns: [],
  mistakes: [],
  register: [],
} satisfies Partial<PracticeMaterial>;

const advice: PracticeMaterial = {
  ...base,
  senseId: "advice.suggestion",
  term: "advice",
  definition: "An opinion about what someone should do.",
  forms: ["advice"],
  examples: [
    example("advice.suggestion:ex1", "She gave me some useful advice before the exam.", "advice"),
    example("advice.suggestion:ex2", "Advice from teachers helped me most.", "Advice"),
  ],
  mistakes: [
    {
      id: "advice.suggestion:verb",
      wrong: "She gave me some useful advise.",
      right: "She gave me some useful advice.",
      type: "confusion",
      explanation: "Advice is the noun; advise is the verb.",
    },
    {
      id: "advice.suggestion:plural",
      wrong: "She gave me some useful advices.",
      right: "She gave me some useful advice.",
      type: "countability",
      explanation: "Advice is uncountable.",
    },
  ],
};

const rely: PracticeMaterial = {
  ...base,
  senseId: "rely.need",
  term: "rely",
  forms: ["rely", "relies", "relied"],
  examples: [
    example("rely.need:ex1", "Many students rely on online dictionaries.", "rely on", {
      patternId: "rely.need:p1",
    }),
  ],
  patterns: [
    {
      id: "rely.need:p1",
      base: "rely",
      preposition: "on",
      pattern: "rely on + noun",
      note: "Rely takes on.",
      mistakeId: "rely.need:of",
    },
  ],
  mistakes: [
    {
      id: "rely.need:of",
      wrong: "Many students rely of dictionaries.",
      right: "Many students rely on dictionaries.",
      type: "preposition",
      explanation: "We rely on something, not of it.",
    },
  ],
};

const also: PracticeMaterial = {
  ...base,
  senseId: "also.add",
  term: "also",
  register: [
    {
      senseId: "in-addition.addition",
      term: "in addition",
      partnerIsFormal: true,
      note: '"In addition" is the more formal way to add a point.',
    },
  ],
};

const inAddition: PracticeMaterial = {
  ...base,
  senseId: "in-addition.addition",
  term: "in addition",
  register: [{ senseId: "also.add", term: "also", partnerIsFormal: false, note: null }],
};

const all = (material: PracticeMaterial, reviews = 0) =>
  generateExercises(material, reviews, EXERCISE_TYPES);
const ofType = (material: PracticeMaterial, type: ExerciseType, reviews = 0) =>
  all(material, reviews).filter((e) => e.prompt.type === type);
const choiceKey = (exercise: Exercise) => {
  if (exercise.key.kind !== "choice") throw new Error("not a choice");
  return exercise.key;
};

describe("the rotation", () => {
  it("asks every type, Phase 5's first (§2.4)", () => {
    expect(ROTATION).toEqual([
      "term",
      "preposition",
      "mistake",
      "correction",
      "term_choice",
      "preposition_choice",
      "register",
      "word_order",
    ]);
    const types = new Set(generateExercises(advice).map((e) => e.prompt.type));
    expect([...types].sort()).toEqual(["correction", "mistake", "term", "term_choice"]);
  });

  it("orders the new lists after the old ones, so a round starts with typed recall", () => {
    expect(all(rely).map((e) => e.prompt.id)).toEqual([
      "term:rely.need:ex1",
      "preposition:rely.need:ex1",
      "mistake:rely.need:of",
      "correction:rely.need:of",
      "preposition_choice:rely.need:ex1",
    ]);
  });
});

describe("choose the word", () => {
  it("offers the blank's answer and the authored wrong answers for it, each once", () => {
    const [first] = ofType(advice, "term_choice");
    expect(first!.prompt).toMatchObject({
      id: "term_choice:advice.suggestion:ex1",
      type: "term_choice",
      cue: "An opinion about what someone should do.",
    });
    // The right answer's word count could point to it among options of other lengths.
    expect(first!.prompt.blankWords).toBeUndefined();
    expect(first!.prompt.sentence).toEqual([
      "She gave me some useful ",
      { gap: 0 },
      " before the exam.",
    ]);
    expect(first!.prompt.options!.map((o) => o.text).sort()).toEqual([
      "advice",
      "advices",
      "advise",
    ]);
    expect(first!.prompt.options!.map((o) => o.id)).toEqual(["a", "b", "c"]);
  });

  it("shows every option in lower case, so a capital can't give the answer away", () => {
    const second = ofType(advice, "term_choice")[1]!;
    expect(second.prompt.options!.map((o) => o.text)).toContain("advice");
    expect(second.key.expected).toBe("Advice");
  });

  it("moves the right option each time the card comes back to it, without randomness", () => {
    const exercises = all(advice);
    const n = exercises.length;
    const at = exercises.findIndex((e) => e.prompt.id === "term_choice:advice.suggestion:ex1");
    // A card asks exercise `reviews mod n`: this one at reviews at, at + n, at + 2n, …
    const right = (round: number) => choiceKey(all(advice, at + round * n)[at]!).correctOption;
    expect(new Set([0, 1, 2].map(right))).toEqual(new Set(["a", "b", "c"]));
    expect(all(advice, at + n)).toEqual(all(advice, at + n));
  });

  it("offers at most four options, the first three authored wrong answers", () => {
    const wrongs = ["advise", "advices", "advise's", "advisory", "advising"];
    const many = {
      ...advice,
      mistakes: wrongs.map((word, i) => ({
        id: `advice.suggestion:w${i}`,
        wrong: `She gave me some useful ${word}.`,
        right: "She gave me some useful advice.",
        type: "confusion",
        explanation: "",
      })),
    };
    const exercise = ofType(many, "term_choice")[0]!;
    expect(exercise.prompt.options!.map((o) => o.id)).toEqual(["a", "b", "c", "d"]);
    expect(exercise.prompt.options!.map((o) => o.text).sort()).toEqual(
      ["advice", "advise", "advices", "advise's"].sort(),
    );
    const key = choiceKey(exercise);
    expect(key.wrong).toHaveLength(3);
    for (const option of ["a", "b", "c", "d"]) {
      expect(evaluateAnswer(key, option)).toMatchObject({
        valid: true,
        outcome: option === key.correctOption ? "correct" : "incorrect",
      });
    }
    expect(evaluateAnswer(key, "e")).toEqual({ valid: false });
  });

  it("drops a wrong answer that is another form of the item", () => {
    const withForm = { ...advice, forms: ["advice", "advices"] };
    const exercise = ofType(withForm, "term_choice")[0]!;
    expect(exercise.prompt.options!.map((o) => o.text).sort()).toEqual(["advice", "advise"]);
  });

  it("counts a wrong option as the authored mistake it shows", () => {
    const exercise = ofType(advice, "term_choice")[0]!;
    const key = choiceKey(exercise);
    const advise = exercise.prompt.options!.find((o) => o.text === "advise")!;
    expect(evaluateAnswer(key, key.correctOption)).toMatchObject({
      outcome: "correct",
      match: "expected",
    });
    expect(evaluateAnswer(key, advise.id)).toMatchObject({
      outcome: "incorrect",
      match: "mistake",
      mistakeId: "advice.suggestion:verb",
    });
    expect(evaluateAnswer(key, "d")).toEqual({ valid: false });
    expect(evaluateAnswer(key, "advice")).toEqual({ valid: false });
  });

  it("makes a preposition choice from a preposition blank", () => {
    const [exercise] = ofType(rely, "preposition_choice");
    expect(exercise!.prompt).toMatchObject({ cue: "rely ___ + noun" });
    expect(exercise!.prompt.options!.map((o) => o.text).sort()).toEqual(["of", "on"]);
    expect(exercise!.explanation).toBe("Rely takes on.");
  });

  it("isn't made without an authored wrong answer", () => {
    expect(ofType(rely, "term_choice")).toEqual([]);
    expect(ofType({ ...advice, mistakes: [] }, "term_choice")).toEqual([]);
  });

  it("drops a wrong answer the example also accepts, and skips the blank if none is left", () => {
    const accepted = {
      ...rely,
      examples: [{ ...rely.examples[0]!, acceptPreposition: ["of"] }],
    };
    expect(ofType(accepted, "preposition_choice")).toEqual([]);
  });

  it("respects practice.exclude", () => {
    const excluded = {
      ...rely,
      examples: [{ ...rely.examples[0]!, exclude: ["preposition_choice" as const] }],
    };
    expect(ofType(excluded, "preposition_choice")).toEqual([]);
    expect(ofType(excluded, "preposition")).toHaveLength(1);
  });
});

describe("correct the sentence", () => {
  const [exercise] = ofType(rely, "correction");

  it("shows the wrong version and names the kind of mistake", () => {
    expect(exercise!.prompt).toMatchObject({
      id: "correction:rely.need:of",
      type: "correction",
      cue: "A preposition mistake",
      text: "Many students rely of dictionaries.",
    });
    expect(exercise!.prompt.options).toBeUndefined();
    expect(exercise!.explanation).toBe("We rely on something, not of it.");
  });

  it("accepts the authored correction whatever its case, end punctuation or apostrophes", () => {
    for (const answer of [
      "Many students rely on dictionaries.",
      "many students rely on dictionaries",
      "  Many   students rely on dictionaries! ",
    ]) {
      expect(evaluateAnswer(exercise!.key, answer)).toMatchObject({
        outcome: "correct",
        match: "expected",
      });
    }
  });

  it("counts the unchanged sentence as that authored mistake, and anything else as unrecognised", () => {
    expect(evaluateAnswer(exercise!.key, "Many students rely of dictionaries.")).toMatchObject({
      outcome: "incorrect",
      match: "mistake",
      mistakeId: "rely.need:of",
    });
    expect(evaluateAnswer(exercise!.key, "Many students depend on dictionaries.")).toMatchObject({
      outcome: "incorrect",
      match: "unrecognised",
      mistakeId: null,
    });
  });

  it("isn't made when the versions read the same, or one is longer than an answer may be", () => {
    const same = { ...rely.mistakes[0]!, wrong: "Many students rely on dictionaries" };
    const long = { ...rely.mistakes[0]!, wrong: `${"Very ".repeat(16)}long.` };
    expect(ofType({ ...rely, mistakes: [same] }, "correction")).toEqual([]);
    expect(ofType({ ...rely, mistakes: [long] }, "correction")).toEqual([]);
  });
});

describe("which is more formal?", () => {
  it("asks the authored claim on the less formal sense's card", () => {
    const [exercise] = ofType(also, "register");
    expect(exercise!.prompt).toMatchObject({
      id: "register:in-addition.addition",
      type: "register",
      cue: "In formal writing, which is more formal?",
    });
    expect(exercise!.key.expected).toBe("in addition");
    expect(exercise!.explanation).toBe('"In addition" is the more formal way to add a point.');
  });

  it("asks the same question on the more formal sense's card", () => {
    const [exercise] = ofType(inAddition, "register");
    expect(exercise!.prompt.options!.map((o) => o.text).sort()).toEqual(["also", "in addition"]);
    expect(exercise!.key.expected).toBe("in addition");
    expect(exercise!.explanation).toBeUndefined();
  });

  it("marks the less formal word wrong without calling it a mistake", () => {
    const key = choiceKey(ofType(also, "register")[0]!);
    expect(evaluateAnswer(key, key.correctOption)).toMatchObject({ outcome: "correct" });
    expect(evaluateAnswer(key, key.wrong[0]!.option)).toMatchObject({
      outcome: "incorrect",
      match: "option",
      mistakeId: null,
    });
  });

  it("alternates the order each time the card comes back to it", () => {
    // `also` has one exercise, so it is asked at every review.
    const right = (reviews: number) =>
      choiceKey(ofType(also, "register", reviews)[0]!).correctOption;
    expect([0, 1, 2].map(right)).toEqual(["a", "b", "a"]);
  });

  it("is made only from an authored relation", () => {
    expect(ofType(advice, "register")).toEqual([]);
    const same = { ...also, register: [{ ...also.register[0]!, term: "Also" }] };
    expect(ofType(same, "register")).toEqual([]);
  });
});
