import { beforeAll, describe, expect, it } from "vitest";

import {
  ANSWER_MAX_CHARS,
  EXERCISE_TYPES,
  generateExercises,
  type PracticeMaterial,
} from "@/learning/exercises";
import { buildRows } from "@/server/content/build";
import { practiceMaterialFromContent } from "@/server/content/practice";
import { answerRequestSchema } from "@/server/learning/review";

import { loadPublishedContent } from "./published-content";

/**
 * The review endpoint's body (Phase 5 specification §20): strict, and wide enough for every
 * exercise the published content generates, so no real answer is refused as malformed.
 */
let materials: PracticeMaterial[];

beforeAll(async () => {
  materials = practiceMaterialFromContent(buildRows(await loadPublishedContent()));
});

const body = (overrides: Record<string, unknown> = {}) => ({
  senseId: "significant.notable",
  exerciseId: "term:significant.notable:ex1",
  expectedReviews: 0,
  answer: "significant",
  ...overrides,
});

describe("review answer request", () => {
  it("accepts every published exercise of every type, with a typed answer or an option", () => {
    const exercises = materials.flatMap((material) => generateExercises(material));
    expect(exercises).toHaveLength(1956);
    expect(new Set(exercises.map((e) => e.prompt.type))).toEqual(new Set(EXERCISE_TYPES));
    for (const { prompt } of exercises) {
      // A choice's last option id, a correction's whole sentence, the words in the order shown, or
      // a typed word.
      const answer =
        prompt.options?.at(-1)?.id ?? prompt.text ?? prompt.order?.words.join(" ") ?? "x";
      const parsed = answerRequestSchema.safeParse(
        body({ senseId: prompt.senseId, exerciseId: prompt.id, answer }),
      );
      expect(parsed.success, prompt.id).toBe(true);
    }
  });

  it("builds its id prefixes from type names that can't widen the pattern", () => {
    for (const type of EXERCISE_TYPES) expect(type).toMatch(/^[a-z_]+$/);
  });

  it("takes a drill's focus, and only a known one", () => {
    for (const focus of ["prepositions", "collocations"]) {
      expect(answerRequestSchema.parse(body({ focus })).focus).toBe(focus);
    }
    expect(answerRequestSchema.parse(body()).focus).toBeUndefined();
    for (const focus of ["grammar", "Prepositions", "", null, 1]) {
      expect(answerRequestSchema.safeParse(body({ focus })).success, String(focus)).toBe(false);
    }
  });

  it("trims the answer and keeps it short", () => {
    expect(answerRequestSchema.parse(body({ answer: "  rely  " })).answer).toBe("rely");
    expect(
      answerRequestSchema.safeParse(body({ answer: "x".repeat(ANSWER_MAX_CHARS) })).success,
    ).toBe(true);
    for (const answer of ["", "   ", "x".repeat(ANSWER_MAX_CHARS + 1), 3, null]) {
      expect(answerRequestSchema.safeParse(body({ answer })).success, String(answer)).toBe(false);
    }
  });

  it("refuses anything the server decides, and malformed ids", () => {
    for (const extra of [
      { userId: "someone" },
      { correct: true },
      { nextBox: 5 },
      { cardId: "x" },
      // Which exercise a card asks is the server's too (Phase 7.5): no focus, mistake or reason.
      { mistakeId: "significant.notable:significance" },
      { focused: true },
      { reason: "recurring_mistake" },
      { expectedExerciseId: "mistake:significant.notable:significance" },
    ]) {
      expect(answerRequestSchema.safeParse(body(extra)).success, Object.keys(extra)[0]).toBe(false);
    }
    for (const [key, value] of [
      ["senseId", "Significant.Notable"],
      ["senseId", "significant"],
      ["exerciseId", "hint:significant.notable:ex1"],
      ["exerciseId", "choice:significant.notable:ex1"],
      ["exerciseId", "term_choices:significant.notable:ex1"],
      ["exerciseId", "register:"],
      ["exerciseId", "term:SIGNIFICANT"],
      ["expectedReviews", -1],
      ["expectedReviews", 1.5],
      ["expectedReviews", "0"],
      ["expectedReviews", 100_001],
    ] as const) {
      expect(answerRequestSchema.safeParse(body({ [key]: value })).success, `${key}=${value}`).toBe(
        false,
      );
    }
  });
});
