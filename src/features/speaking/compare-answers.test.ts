import { describe, expect, it } from "vitest";

import { compareAnswers } from "./compare-answers";

const answer = (number: number, transcript: string | null) => ({
  id: `answer-${number}`,
  number,
  transcript,
  durationSeconds: 30,
  createdAt: new Date("2026-01-01"),
  fluencyRating: null,
  vocabularyRating: null,
  grammarRating: null,
  pronunciationRating: null,
});

describe("compareAnswers", () => {
  const answers = [answer(5, "five words are said here"), answer(4, " \n"), answer(2, "two")];

  it("counts the words, tells no transcript from no words, and keeps the text out", () => {
    const { answers: rows } = compareAnswers(answers, 5, "answer-5");
    expect(rows.map(({ words, current }) => [words, current])).toEqual([
      [5, true],
      [null, false],
      [1, false],
    ]);
    for (const row of rows) expect(row).not.toHaveProperty("transcript");
  });

  it("quotes only the answer just before, when it has a transcript", () => {
    const three = [answer(3, "three"), answer(2, "two"), answer(1, null)];
    expect(compareAnswers(three, 3, "answer-3").previous).toEqual({ number: 2, transcript: "two" });
    expect(compareAnswers(three, 3, "answer-2").previous).toBeNull();
    expect(compareAnswers(three, 3, "answer-1").previous).toBeNull();
    // Answer 4 has only spaces.
    expect(compareAnswers(answers, 5, "answer-5").previous).toBeNull();
  });
});
