import { describe, expect, it } from "vitest";

import {
  ANSWER_MODE,
  EXERCISE_HEADING,
  exerciseHint,
  expectedLead,
  invalidAnswerText,
} from "./exercise-text";
import { EXERCISE_TYPES } from "./exercises";

describe("exercise wording", () => {
  it("names every type, each differently", () => {
    const headings = EXERCISE_TYPES.map((type) => EXERCISE_HEADING[type]);
    expect(headings.every(Boolean)).toBe(true);
    expect(new Set(headings).size).toBe(EXERCISE_TYPES.length);
  });

  it("answers the choice types by choosing, correction by editing, the rest by typing", () => {
    expect(EXERCISE_TYPES.filter((type) => ANSWER_MODE[type] === "choice")).toEqual([
      "mistake",
      "term_choice",
      "preposition_choice",
      "register",
    ]);
    expect(EXERCISE_TYPES.filter((type) => ANSWER_MODE[type] === "sentence")).toEqual([
      "correction",
    ]);
    expect(EXERCISE_TYPES.filter((type) => ANSWER_MODE[type] === "order")).toEqual(["word_order"]);
  });

  it("gives the number keys as far as there are options", () => {
    expect(exerciseHint("mistake")).toBe("Press 1–2 to choose · Enter to continue");
    expect(exerciseHint("term_choice", 4)).toBe("Press 1–4 to choose · Enter to continue");
    expect(exerciseHint("correction")).toBe("Edit the sentence · Enter to check, then to continue");
    expect(exerciseHint("term")).toBe("Type your answer · Enter to check, then to continue");
    expect(exerciseHint("word_order", 7)).toBe(
      "Press 1–7 to place a word, Backspace to take one out · Enter to check, then to continue",
    );
  });

  it("asks for an answer of the right kind when one is refused", () => {
    expect(invalidAnswerText("mistake")).toBe("Choose one of the two.");
    expect(invalidAnswerText("register")).toBe("Choose one of the options.");
    expect(invalidAnswerText("correction")).toBe("Type the sentence to check it.");
    expect(invalidAnswerText("word_order")).toBe("Place every word to check the order.");
    expect(invalidAnswerText("preposition")).toBe("Type a word to check it.");
  });

  it("introduces the right answer after a wrong one", () => {
    expect(expectedLead("mistake")).toBe("The correct version: ");
    expect(expectedLead("register")).toBe("The more formal one: ");
    expect(expectedLead("word_order")).toBe("Lexora’s order: ");
    expect(expectedLead("term_choice")).toBe("Lexora was looking for ");
  });
});
