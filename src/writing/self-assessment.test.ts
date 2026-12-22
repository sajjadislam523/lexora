import { describe, expect, it } from "vitest";

import {
  BAND_CHOICES,
  checkChoices,
  mergeAssessments,
  NO_CHOICES,
  readSavedAssessment,
  type AssessmentChoices,
  type SavedAssessment,
} from "./self-assessment";

const chosen = (ratings: Partial<AssessmentChoices["ratings"]>, notes = ""): AssessmentChoices => ({
  ratings: { ...NO_CHOICES.ratings, ...ratings },
  notes,
});
const ALL = {
  taskAchievementResponse: "6",
  coherenceCohesion: "7",
  lexicalResource: "5",
  grammarAccuracy: "9",
};
const saved = (id: string, createdAt: string): SavedAssessment => ({
  id,
  ratings: {
    taskAchievementResponse: 6,
    coherenceCohesion: 7,
    lexicalResource: 5,
    grammarAccuracy: 6,
  },
  notes: null,
  createdAt,
});

describe("the bands on offer", () => {
  it("are the whole bands, highest first", () => {
    expect(BAND_CHOICES).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });
});

describe("checking the form", () => {
  it("builds the body from four ratings, with the notes as typed", () => {
    expect(checkChoices(chosen(ALL, "  Work on linking.  "))).toEqual({
      ok: true,
      body: {
        taskAchievementResponse: 6,
        coherenceCohesion: 7,
        lexicalResource: 5,
        grammarAccuracy: 9,
        notes: "  Work on linking.  ",
      },
    });
  });

  it("lists every criterion without a rating, in form order", () => {
    expect(checkChoices(NO_CHOICES)).toEqual({
      ok: false,
      missing: [
        "taskAchievementResponse",
        "coherenceCohesion",
        "lexicalResource",
        "grammarAccuracy",
      ],
      notesTooLong: false,
    });
    expect(checkChoices(chosen({ ...ALL, lexicalResource: "" }))).toMatchObject({
      ok: false,
      missing: ["lexicalResource"],
    });
  });

  it.each(["0", "10", "6.5", "six", " "])("treats %j as no rating", (value) => {
    expect(checkChoices(chosen({ ...ALL, grammarAccuracy: value }))).toMatchObject({
      ok: false,
      missing: ["grammarAccuracy"],
    });
  });

  it("refuses notes over the limit", () => {
    expect(checkChoices(chosen(ALL, "x".repeat(2_000)))).toMatchObject({ ok: true });
    expect(checkChoices(chosen(ALL, "x".repeat(2_001)))).toEqual({
      ok: false,
      missing: [],
      notesTooLong: true,
    });
  });
});

describe("reading the server's answer", () => {
  const answer = {
    id: "a1",
    attemptId: "0f8fad5b-d9cb-469f-a165-70867728950e",
    taskAchievementResponse: 6,
    coherenceCohesion: 7,
    lexicalResource: 5,
    grammarAccuracy: 6,
    notes: null,
    createdAt: "2026-12-20T09:00:00.000Z",
  };

  it("keeps the ratings, notes and date, and nothing else", () => {
    expect(readSavedAssessment(answer)).toEqual(saved("a1", "2026-12-20T09:00:00.000Z"));
    expect(readSavedAssessment({ ...answer, notes: "Better." })?.notes).toBe("Better.");
  });

  it.each([
    ["nothing", null],
    ["text", "<html>Sign in to the Wi-Fi</html>"],
    ["no ID", { ...answer, id: undefined }],
    ["a missing rating", { ...answer, grammarAccuracy: undefined }],
    ["a rating out of range", { ...answer, lexicalResource: 10 }],
    ["a half band", { ...answer, lexicalResource: 6.5 }],
    ["notes that aren't text", { ...answer, notes: 4 }],
    ["no date", { ...answer, createdAt: undefined }],
    ["a date that isn't one", { ...answer, createdAt: "yesterday" }],
  ])("refuses %s", (_, body) => {
    expect(readSavedAssessment(body)).toBeNull();
  });
});

describe("the list to show", () => {
  it("adds the ones saved since the page was read, newest first, each once", () => {
    const old = saved("old", "2026-12-17T09:00:00.000Z");
    const page = [saved("mid", "2026-12-19T09:00:00.000Z"), old];
    const added = saved("new", "2026-12-20T09:00:00.000Z");
    expect(mergeAssessments(page, [added]).map(({ id }) => id)).toEqual(["new", "mid", "old"]);
    // The refreshed page brings the new one back.
    expect(mergeAssessments([added, ...page], [added]).map(({ id }) => id)).toEqual([
      "new",
      "mid",
      "old",
    ]);
  });

  it("orders two saved at the same moment as the database does, by ID descending", () => {
    const same = "2026-12-20T09:00:00.000Z";
    expect(mergeAssessments([saved("a", same)], [saved("b", same)]).map(({ id }) => id)).toEqual([
      "b",
      "a",
    ]);
  });
});
