import { beforeAll, describe, expect, it } from "vitest";

import {
  exerciseFor,
  generateExercises,
  inFocus,
  PRACTICE_FOCI,
  ROTATION,
  type Exercise,
  type PracticeMaterial,
} from "@/learning/exercises";
import { cardExercise, mistakeFocus, type FocusEvidence } from "@/learning/focus";
import { buildRows } from "@/server/content/build";
import { practiceMaterialFromContent } from "@/server/content/practice";

import { loadPublishedContent } from "./published-content";

/**
 * Drills over the published content (Phase 15 §3, P15.9a): which exercises each focus asks, in
 * what order, and that a drill's choice options move each time round its own list.
 *
 * Maintenance: a content PR that changes examples, patterns, collocations or mistakes may change
 * the pinned counts; update them in that PR and say why.
 */
let materials: PracticeMaterial[];

beforeAll(async () => {
  materials = practiceMaterialFromContent(buildRows(await loadPublishedContent()));
});

const drill = (material: PracticeMaterial, focus: (typeof PRACTICE_FOCI)[number], reviews = 0) =>
  generateExercises(material, reviews, ROTATION, inFocus(material, focus));

function counts(focus: (typeof PRACTICE_FOCI)[number]) {
  const byType: Record<string, number> = {};
  let senses = 0;
  for (const material of materials) {
    const list = drill(material, focus);
    if (list.length > 0) senses++;
    for (const { prompt } of list) byType[prompt.type] = (byType[prompt.type] ?? 0) + 1;
  }
  return { senses, byType };
}

describe("drills (published content)", () => {
  it("asks prepositions: the blanks, typed or chosen, and the preposition mistakes", () => {
    expect(counts("prepositions")).toEqual({
      senses: 140,
      byType: { preposition: 211, preposition_choice: 148, mistake: 115, correction: 115 },
    });
    for (const material of materials) {
      for (const { prompt, source } of drill(material, "prepositions")) {
        if (prompt.type === "mistake" || prompt.type === "correction") {
          expect(material.mistakes.find((m) => m.id === source)?.type, prompt.id).toBe(
            "preposition",
          );
        } else {
          expect(["preposition", "preposition_choice"], prompt.id).toContain(prompt.type);
        }
      }
    }
  });

  it("asks collocations: blanks in collocation examples, and the collocation mistakes", () => {
    expect(counts("collocations")).toEqual({
      senses: 112,
      byType: { term: 141, term_choice: 15, mistake: 17, correction: 17 },
    });
    for (const material of materials) {
      for (const { prompt, source } of drill(material, "collocations")) {
        if (prompt.type === "mistake" || prompt.type === "correction") {
          expect(material.mistakes.find((m) => m.id === source)?.type, prompt.id).toBe(
            "collocation",
          );
        } else {
          expect(["term", "term_choice"], prompt.id).toContain(prompt.type);
          expect(
            material.examples.find((e) => e.id === source)?.collocationId,
            prompt.id,
          ).not.toBeNull();
        }
      }
    }
  });

  it("takes its types in turn, each in authored order, and never asks which is more formal", () => {
    for (const material of materials) {
      const rotation = generateExercises(material).map((e) => e.prompt.id);
      for (const focus of PRACTICE_FOCI) {
        const ids = drill(material, focus).map((e) => e.prompt.id);
        expect(ids.some((id) => id.startsWith("register:"))).toBe(false);
        for (const type of ROTATION) {
          const ofType = ids.filter((id) => id.startsWith(`${type}:`));
          const positions = ofType.map((id) => rotation.indexOf(id));
          expect(
            positions.every((p) => p >= 0),
            material.senseId,
          ).toBe(true);
          expect(positions, `${material.senseId} ${focus} ${type}`).toEqual(
            [...positions].sort((a, b) => a - b),
          );
        }
        // Round-robin: the first of each type present comes before any type's second.
        const firsts = ROTATION.map((type) =>
          ids.findIndex((id) => id.startsWith(`${type}:`)),
        ).filter((i) => i >= 0);
        expect(Math.max(-1, ...firsts), `${material.senseId} ${focus}`).toBe(firsts.length - 1);
      }
    }
  });

  it("asks the drill list's exercise at reviews mod its own length", () => {
    for (const material of materials.slice(0, 120)) {
      for (const focus of PRACTICE_FOCI) {
        for (const reviews of [0, 1, 2, 5, 9]) {
          const list = drill(material, focus, reviews);
          const asked = exerciseFor(material, reviews, focus);
          if (list.length === 0) expect(asked).toBeNull();
          else expect(asked?.prompt.id).toBe(list[reviews % list.length]!.prompt.id);
        }
      }
    }
  });

  it("moves a drill's choice options each time round the drill's own list", () => {
    const options = (exercise: Exercise | undefined) =>
      exercise?.prompt.options?.map((o) => o.text).join("|");
    let moved = 0;
    for (const material of materials) {
      const list = drill(material, "prepositions");
      const n = list.length;
      list.forEach((exercise, i) => {
        if (exercise.prompt.type !== "preposition_choice") return;
        // The same exercise, asked again one time round the drill (not round the full rotation).
        const again = drill(material, "prepositions", i + n).find(
          (e) => e.prompt.id === exercise.prompt.id,
        );
        expect(options(again), exercise.prompt.id).not.toBe(options(exercise));
        moved++;
      });
    }
    expect(moved).toBe(148);
  });
});

describe("a recurring mistake in a drill (published content)", () => {
  const card = { cardId: "card", reviews: 0 };
  const evidence = (material: PracticeMaterial, mistakeId: string | null, lastExerciseId: string) =>
    [
      { senseId: material.senseId, mistakeId, lastExerciseId, lastCardId: "card" },
    ] as FocusEvidence[];
  const ids = (list: Exercise[]) => list.map((e) => e.prompt.id);

  it("is re-asked where it was last made if that is in the drill, else in its own exercises", () => {
    let inside = 0;
    let fallback = 0;
    for (const material of materials) {
      const all = generateExercises(material, 0);
      const collocations = ids(drill(material, "collocations"));
      for (const mistake of material.mistakes.filter((m) => m.type === "collocation")) {
        // Last made in a completion blank: inside the drill only if its example is linked.
        for (const blank of all.filter((e) => e.prompt.type === "term")) {
          const id = blank.prompt.id;
          const recurring = evidence(material, mistake.id, id);
          expect(mistakeFocus(material, card, recurring)?.prompt.id).toBe(id);
          const own = [`correction:${mistake.id}`, `mistake:${mistake.id}`].find((own) =>
            collocations.includes(own),
          );
          const expected = collocations.includes(id) ? id : own;
          if (expected === id) inside++;
          else fallback++;
          expect(mistakeFocus(material, card, recurring, "collocations")?.prompt.id, id).toBe(
            expected,
          );
          // A collocation mistake is never re-asked in a prepositions drill.
          const prepositions = mistakeFocus(material, card, recurring, "prepositions");
          expect(prepositions === null || prepositions.prompt.id === id).toBe(true);
          if (prepositions) expect(ids(drill(material, "prepositions"))).toContain(id);
        }
      }
    }
    expect(inside).toBeGreaterThan(0);
    expect(fallback).toBeGreaterThan(0);
  });

  it("waits for the default session when none of its exercises is in the drill", () => {
    let checked = 0;
    for (const material of materials) {
      for (const mistake of material.mistakes.filter((m) => m.type === "grammar")) {
        const own = generateExercises(material, 0).find(
          (e) => e.prompt.id === `mistake:${mistake.id}`,
        );
        if (!own) continue;
        const recurring = evidence(material, mistake.id, own.prompt.id);
        expect(mistakeFocus(material, card, recurring)?.prompt.id).toBe(own.prompt.id);
        for (const focus of PRACTICE_FOCI) {
          expect(mistakeFocus(material, card, recurring, focus)).toBeNull();
          const next = exerciseFor(material, 0, focus);
          expect(cardExercise(material, card, recurring, focus)).toEqual(
            next ? { exercise: next, focused: false } : null,
          );
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
