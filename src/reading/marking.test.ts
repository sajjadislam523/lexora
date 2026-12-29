import { describe, expect, it } from "vitest";

import { isTooLong, markAnswers, resultsOf } from "./marking";
import type { QuestionGroup } from "./schema/content";

const shared = { reason: "Because.", evidence: "The proof." };
const groups: QuestionGroup[] = [
  {
    type: "true_false_not_given",
    questions: [
      { ...shared, id: "one", statement: "One.", answer: "true" },
      { ...shared, id: "two", statement: "Two.", answer: "not_given" },
    ],
  },
  {
    type: "multiple_choice",
    questions: [
      {
        ...shared,
        id: "three",
        question: "Three?",
        options: { a: "first", b: "second", c: "third", d: "fourth" },
        answer: "b",
      },
    ],
  },
  {
    type: "sentence_completion",
    max_words: 2,
    questions: [
      { ...shared, id: "four", sentence: "___ here.", accept: ["grey stone", "gray stone"] },
      { ...shared, id: "five", sentence: "The ___.", accept: ["sailor's hat"] },
    ],
  },
];
const mark = (answers: Record<string, string>) =>
  Object.fromEntries(markAnswers(groups, answers).map((m) => [m.question, m.correct]));

describe("marking", () => {
  it("gives one mark for each right choice, whatever the type", () => {
    expect(mark({ one: "true", two: "not_given", three: "b" })).toMatchObject({
      one: true,
      two: true,
      three: true,
    });
    expect(mark({ one: "false", two: "true", three: "a" })).toMatchObject({
      one: false,
      two: false,
      three: false,
    });
  });

  it("marks every question in order, an empty one as wrong", () => {
    expect(markAnswers(groups, { three: "b", other: "x" })).toEqual([
      { question: "one", answer: "", correct: false },
      { question: "two", answer: "", correct: false },
      { question: "three", answer: "b", correct: true },
      { question: "four", answer: "", correct: false },
      { question: "five", answer: "", correct: false },
    ]);
  });

  it.each(["grey stone", "Gray Stone", "  GREY   stone ", "grey stone.", "grey stone ."])(
    "accepts %j",
    (four) => expect(mark({ four }).four).toBe(true),
  );

  it.each([
    "grey stones",
    "gery stone",
    "stone",
    "grey-stone",
    "the grey stone",
    "grey stone..",
    ".",
  ])("refuses %j", (four) => expect(mark({ four }).four).toBe(false));

  it("doesn't mind which apostrophe a keyboard types", () => {
    expect(mark({ five: "sailor’s hat" }).five).toBe(true);
    expect(mark({ five: "sailors hat" }).five).toBe(false);
  });

  it("isn't fooled by names every object has", () => {
    expect(markAnswers(groups, {}).every((m) => m.answer === "")).toBe(true);
    expect(mark({ three: "toString" }).three).toBe(false);
  });

  it("counts the words of an answer", () => {
    expect(isTooLong("the grey stone", 2)).toBe(true);
    expect(isTooLong("  grey   stone ", 2)).toBe(false);
  });
});

describe("results", () => {
  it("say what was given, what is right and why, and when the limit was the reason", () => {
    const results = resultsOf(groups, markAnswers(groups, { four: "the grey stone", three: "b" }));
    expect(results.four).toEqual({
      ...shared,
      answer: "the grey stone",
      correct: false,
      tooLong: true,
      right: ["grey stone", "gray stone"],
    });
    expect(results.three).toMatchObject({ correct: true, tooLong: false, right: ["b"] });
    expect(results.one).toMatchObject({ answer: "", correct: false, right: ["true"] });
  });

  it("keep the mark as it was given, and leave out a question added since", () => {
    const results = resultsOf(groups, [{ question: "one", answer: "false", correct: true }]);
    expect(results.one).toMatchObject({ answer: "false", correct: true, right: ["true"] });
    expect(Object.keys(results)).toEqual(["one"]);
  });
});
