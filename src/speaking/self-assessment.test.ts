import { describe, expect, it } from "vitest";

import {
  addToTranscript,
  checkSpeakingChoices,
  choicesOf,
  NO_SPEAKING_CHOICES,
} from "./self-assessment";

const ratings = { fluencyRating: 6, vocabularyRating: 7, grammarRating: 6, pronunciationRating: 5 };

describe("a Speaking self-assessment", () => {
  it("is all four ratings, or none", () => {
    expect(checkSpeakingChoices(NO_SPEAKING_CHOICES)).toEqual({
      ok: true,
      body: { ratings: null, notes: "", transcript: "" },
    });
    expect(
      checkSpeakingChoices(choicesOf({ ratings, notes: "Slower.", transcript: "I went." })),
    ).toEqual({
      ok: true,
      body: { ratings, notes: "Slower.", transcript: "I went." },
    });
  });

  it("names the criteria left out, in form order", () => {
    const choices = choicesOf({ ratings, notes: null, transcript: null });
    expect(
      checkSpeakingChoices({
        ...choices,
        ratings: { ...choices.ratings, pronunciationRating: "", vocabularyRating: "" },
      }),
    ).toEqual({
      ok: false,
      missing: ["vocabularyRating", "pronunciationRating"],
      notesTooLong: false,
      transcriptTooLong: false,
    });
  });

  it("refuses notes that are too long, with or without ratings", () => {
    const notes = "x".repeat(2_001);
    expect(checkSpeakingChoices({ ...NO_SPEAKING_CHOICES, notes })).toEqual({
      ok: false,
      missing: [],
      notesTooLong: true,
      transcriptTooLong: false,
    });
  });
});

describe("a transcript", () => {
  it("grows phrase by phrase, and stops at its limit", () => {
    expect(addToTranscript("", "I live in a town")).toBe("I live in a town");
    expect(addToTranscript("I live in a town \n", "near the sea")).toBe(
      "I live in a town near the sea",
    );
    const full = "x".repeat(4_999);
    expect(addToTranscript(full, "more")).toBeNull();
  });
});
