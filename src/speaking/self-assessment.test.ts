import { describe, expect, it } from "vitest";

import { checkSpeakingChoices, choicesOf, NO_SPEAKING_CHOICES } from "./self-assessment";

const ratings = { fluencyRating: 6, vocabularyRating: 7, grammarRating: 6, pronunciationRating: 5 };

describe("a Speaking self-assessment", () => {
  it("is all four ratings, or none", () => {
    expect(checkSpeakingChoices(NO_SPEAKING_CHOICES)).toEqual({
      ok: true,
      body: { ratings: null, notes: "" },
    });
    expect(checkSpeakingChoices(choicesOf({ ratings, notes: "Slower." }))).toEqual({
      ok: true,
      body: { ratings, notes: "Slower." },
    });
  });

  it("names the criteria left out, in form order", () => {
    const choices = choicesOf({ ratings, notes: null });
    expect(
      checkSpeakingChoices({
        ...choices,
        ratings: { ...choices.ratings, pronunciationRating: "", vocabularyRating: "" },
      }),
    ).toEqual({
      ok: false,
      missing: ["vocabularyRating", "pronunciationRating"],
      notesTooLong: false,
    });
  });

  it("refuses notes that are too long, with or without ratings", () => {
    const notes = "x".repeat(2_001);
    expect(checkSpeakingChoices({ ...NO_SPEAKING_CHOICES, notes })).toEqual({
      ok: false,
      missing: [],
      notesTooLong: true,
    });
  });
});
