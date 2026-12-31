import { describe, expect, it } from "vitest";

import type { OpenQuestionGroup } from "./questions";
import { firstOfEach, scoreByType } from "./sitting";

const statements = (type: "true_false_not_given" | "matching_information", ids: string[]) =>
  ({ type, questions: ids.map((id) => ({ id, statement: id })) }) satisfies OpenQuestionGroup;

describe("a full practice's numbers", () => {
  const groups = [statements("true_false_not_given", ["a", "b"])];
  const more = [
    statements("matching_information", ["a", "c"]),
    statements("true_false_not_given", ["b"]),
  ];

  it("numbers the questions through", () => {
    expect(firstOfEach([{ groups }, { groups: more }, { groups }])).toEqual([1, 3, 6]);
  });

  it("scores each type across the passages, also when they share question IDs", () => {
    const right = { correct: true };
    const wrong = { correct: false };
    expect(
      scoreByType([
        { groups, questions: { a: right, b: wrong } },
        { groups: more, questions: { a: wrong, b: right } },
      ]),
    ).toEqual([
      { type: "true_false_not_given", correct: 2, total: 3 },
      // "c" was added after the check, so it has no mark.
      { type: "matching_information", correct: 0, total: 1 },
    ]);
  });
});
