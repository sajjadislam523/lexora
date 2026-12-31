import { describe, expect, it } from "vitest";

import { isTooLong, markAnswers, resultsOf } from "./marking";
import { gapSentence, withoutAnswers } from "./questions";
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

describe("the types of Phase 34", () => {
  const newer: QuestionGroup[] = [
    {
      type: "yes_no_not_given",
      questions: [{ ...shared, id: "view", statement: "It helps.", answer: "no" }],
    },
    {
      type: "summary_completion",
      max_words: 2,
      title: "The town",
      text: "A ___ town by the ___.",
      questions: [
        { ...shared, id: "first", accept: ["grey", "gray"] },
        { ...shared, id: "second", accept: ["sea"] },
      ],
    },
  ];

  it("are marked like the types they resemble", () => {
    const answers = { view: "no", first: " GRAY. ", second: "the deep sea" };
    const results = resultsOf(newer, markAnswers(newer, answers));
    expect(results).toMatchObject({
      view: { correct: true, tooLong: false, right: ["no"] },
      first: { correct: true, right: ["grey", "gray"] },
      second: { correct: false, tooLong: true, right: ["sea"] },
    });
    expect(markAnswers(newer, { view: "false" })[0]).toMatchObject({ correct: false });
  });

  it("reach the page without their answers", () => {
    const open = JSON.stringify(withoutAnswers(newer));
    for (const key of ["answer", "accept", "reason", "evidence", "gray", "Because"]) {
      expect(open).not.toContain(key);
    }
    expect(open).toContain("A ___ town by the ___.");
  });
});

it("marks headings and paragraphs, and keeps their key off the page", () => {
  const matching: QuestionGroup[] = [
    {
      type: "matching_headings",
      headings: ["Money", "War", "Fish", "Rain"],
      questions: [
        { ...shared, id: "one", paragraph: "a", answer: "ii" },
        { ...shared, id: "two", paragraph: "b", answer: "i" },
      ],
    },
    {
      type: "matching_information",
      questions: [{ ...shared, id: "three", statement: "a price", answer: "i" }],
    },
  ];
  const marks = markAnswers(matching, { one: "ii", two: "iii", three: "i" });
  expect(marks.map(({ correct }) => correct)).toEqual([true, false, true]);
  expect(withoutAnswers(matching)).toEqual([
    {
      type: "matching_headings",
      headings: ["Money", "War", "Fish", "Rain"],
      questions: [
        { id: "one", paragraph: "a" },
        { id: "two", paragraph: "b" },
      ],
    },
    { type: "matching_information", questions: [{ id: "three", statement: "a price" }] },
  ]);
});

describe("a gap's own sentence", () => {
  const text = "Coins came first. The ___ was made of ___, not gold! Then paper ___ followed.";

  it("shows the other gaps by their question's number", () => {
    expect([0, 1, 2].map((i) => gapSentence(text, i, 7))).toEqual([
      "The ___ was made of (8), not gold!",
      "The (7) was made of ___, not gold!",
      "Then paper ___ followed.",
    ]);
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
