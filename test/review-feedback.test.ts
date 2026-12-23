import { beforeAll, describe, expect, it } from "vitest";

import { evaluateAnswer, normaliseAnswer } from "@/learning/answers";
import {
  EXERCISE_TYPES,
  generateExercises,
  type Exercise,
  type ExerciseType,
  type PracticeMaterial,
} from "@/learning/exercises";
import { buildRows } from "@/server/content/build";
import { practiceMaterialFromContent } from "@/server/content/practice";
import { answerDetails, browserPrompt } from "@/server/learning/review";

import { loadPublishedContent } from "./published-content";

/**
 * The answer path for every exercise type (Phase 15 P15.7a), over the published content: what the
 * browser is shown before answering, and what the feedback adds from authored content after.
 */
let materials: PracticeMaterial[];

beforeAll(async () => {
  materials = practiceMaterialFromContent(buildRows(await loadPublishedContent()));
});

/** Every published exercise of one type, as a card first shows it, with its sense's material. */
function published(type: ExerciseType) {
  const found = materials.flatMap((material) =>
    generateExercises(material, 0, EXERCISE_TYPES)
      .filter((exercise) => exercise.prompt.type === type)
      .map((exercise) => ({ material, exercise })),
  );
  expect(found.length, type).toBeGreaterThan(0);
  return found;
}

/** An answer as recorded: review number 1, so the exercise was shown at `reviews` 0. */
function answered(exercise: Exercise, given: string, reviewNumber = 1) {
  const checked = evaluateAnswer(exercise.key, given);
  if (!checked.valid) throw new Error(`${exercise.prompt.id}: "${given}" isn't an answer`);
  return {
    reviewNumber,
    exerciseId: exercise.prompt.id,
    exerciseType: exercise.prompt.type,
    outcome: checked.outcome,
    match: checked.match,
    mistakeId: checked.mistakeId,
  };
}

const right = (exercise: Exercise) =>
  exercise.key.kind === "choice" ? exercise.key.correctOption : exercise.key.expected;

const explanationOf = (material: PracticeMaterial, mistakeId: string | null) =>
  material.mistakes.find((mistake) => mistake.id === mistakeId)?.explanation;

describe("the prompt the browser gets", () => {
  it("never carries the key, and names the headword only for a which-is-correct", () => {
    for (const type of EXERCISE_TYPES) {
      for (const { exercise } of published(type)) {
        const prompt = browserPrompt(exercise.prompt);
        const json = JSON.stringify(prompt);
        for (const secret of ["correctOption", "mistakeId", "expected", "accepted", "forms"]) {
          expect(json, `${prompt.id} ${secret}`).not.toContain(`"${secret}":`);
        }
        expect("term" in prompt, prompt.id).toBe(type === "mistake");
        for (const option of prompt.options ?? []) {
          expect(Object.keys(option).sort(), prompt.id).toEqual(["id", "text"]);
        }
      }
    }
  });

  it("gives no word count with a choice, and the wrong version to correct", () => {
    for (const type of ["term_choice", "preposition_choice"] as const) {
      for (const { exercise } of published(type)) {
        expect(browserPrompt(exercise.prompt).blankWords, exercise.prompt.id).toBeUndefined();
      }
    }
    for (const { material, exercise } of published("correction")) {
      const mistake = material.mistakes.find((m) => m.id === exercise.source)!;
      expect(exercise.prompt.text).toBe(mistake.wrong.trim());
      expect(normaliseAnswer(exercise.prompt.text!)).not.toBe(
        normaliseAnswer(exercise.key.expected),
      );
    }
  });
});

describe("the feedback's authored details", () => {
  it("explains a correction with its mistake, right, wrong or unrecognised", () => {
    for (const { material, exercise } of published("correction")) {
      const why = explanationOf(material, exercise.source);
      for (const given of [right(exercise), exercise.prompt.text!, "zzz"]) {
        const details = answerDetails(material, answered(exercise, given), null);
        expect(details, exercise.prompt.id).toEqual({
          accepted: [],
          explanation: why,
          pattern: null,
        });
      }
      const unchanged = answered(exercise, exercise.prompt.text!);
      expect([unchanged.outcome, unchanged.match, unchanged.mistakeId]).toEqual([
        "incorrect",
        "mistake",
        exercise.source,
      ]);
      expect(answered(exercise, "zzz").match).toBe("unrecognised");
    }
  });

  it("explains a wrong word chosen with its mistake, and says nothing more when right", () => {
    for (const { material, exercise } of published("term_choice")) {
      if (exercise.key.kind !== "choice") throw new Error("not a choice");
      expect(
        answerDetails(material, answered(exercise, right(exercise)), "best").explanation,
      ).toBeNull();
      for (const wrong of exercise.key.wrong) {
        const answer = answered(exercise, wrong.option);
        expect([answer.outcome, answer.match, answer.mistakeId]).toEqual([
          "incorrect",
          "mistake",
          wrong.mistakeId,
        ]);
        expect(answerDetails(material, answer, "best").explanation, exercise.prompt.id).toBe(
          explanationOf(material, wrong.mistakeId),
        );
      }
    }
  });

  it("gives a chosen preposition's full pattern, and its mistake when wrong", () => {
    for (const { material, exercise } of published("preposition_choice")) {
      if (exercise.key.kind !== "choice") throw new Error("not a choice");
      const example = material.examples.find((e) => e.id === exercise.source)!;
      const pattern = material.patterns.find((p) => p.id === example.patternId)!;
      const details = answerDetails(material, answered(exercise, right(exercise)), null);
      expect(details.pattern, exercise.prompt.id).toBe(pattern.pattern);
      expect(details.explanation).toBe(exercise.explanation ?? null);
      const wrong = exercise.key.wrong[0]!;
      expect(answerDetails(material, answered(exercise, wrong.option), null).explanation).toBe(
        explanationOf(material, wrong.mistakeId),
      );
    }
  });

  it("gives a register relation's note, right or wrong, with no authored mistake", () => {
    const all = published("register");
    expect(all.some(({ exercise }) => exercise.explanation)).toBe(true);
    for (const { material, exercise } of all) {
      if (exercise.key.kind !== "choice") throw new Error("not a choice");
      const partner = material.register.find((p) => p.senseId === exercise.source)!;
      const wrong = answered(exercise, exercise.key.wrong[0]!.option);
      expect([wrong.outcome, wrong.match, wrong.mistakeId]).toEqual(["incorrect", "option", null]);
      for (const answer of [answered(exercise, right(exercise)), wrong]) {
        expect(answerDetails(material, answer, "best"), exercise.prompt.id).toEqual({
          accepted: [],
          explanation: partner.note ?? null,
          pattern: null,
        });
      }
    }
  });

  it("keeps Phase 5's details for the typed and which-is-correct types", () => {
    for (const { material, exercise } of published("term").slice(0, 50)) {
      if (exercise.key.kind !== "typed") throw new Error("not typed");
      const details = answerDetails(material, answered(exercise, right(exercise)), "best");
      expect(details).toEqual({
        accepted: exercise.key.accepted,
        explanation: null,
        pattern: null,
      });
      expect(answerDetails(material, answered(exercise, "zzz"), "best").explanation).toBe("best");
    }
    for (const { material, exercise } of published("preposition").slice(0, 50)) {
      const example = material.examples.find((e) => e.id === exercise.source)!;
      const details = answerDetails(material, answered(exercise, right(exercise)), null);
      expect(details.pattern).toBe(
        material.patterns.find((p) => p.id === example.patternId)!.pattern,
      );
    }
    for (const { material, exercise } of published("mistake").slice(0, 50)) {
      expect(answerDetails(material, answered(exercise, right(exercise)), null).explanation).toBe(
        exercise.explanation ?? null,
      );
    }
  });

  it("doesn't depend on the order the options were shown in", () => {
    for (const type of ["term_choice", "register"] as const) {
      for (const { material, exercise } of published(type).slice(0, 20)) {
        const first = answerDetails(material, answered(exercise, right(exercise)), "best");
        // Later reviews move the options; the details are read by id, not by option.
        for (const reviewNumber of [2, 5, 13, 40]) {
          expect(
            answerDetails(material, answered(exercise, right(exercise), reviewNumber), "best"),
            `${exercise.prompt.id} at ${reviewNumber}`,
          ).toEqual(first);
        }
      }
    }
  });

  it("adds nothing once the content no longer has the exercise", () => {
    const { exercise } = published("register")[0]!;
    expect(answerDetails(undefined, answered(exercise, right(exercise)), "best")).toEqual({
      accepted: [],
      explanation: null,
      pattern: null,
    });
  });
});
