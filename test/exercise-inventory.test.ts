import { beforeAll, describe, expect, it } from "vitest";

import { generateExercises, type PracticeMaterial } from "@/learning/exercises";
import { buildRows } from "@/server/content/build";
import { practiceInventory, practiceMaterialFromContent } from "@/server/content/practice";

import { loadPublishedContent } from "./published-content";

/**
 * What the published content supports as review exercises (Phase 5 Step 3), pinned.
 *
 * Maintenance: a content PR that adds, removes or edits examples, patterns, mistakes or
 * `practice` data may change these numbers. Update them in that PR and say why in its
 * description — the same rule as the ranking snapshot. `pnpm content:check --practice` lists
 * every exercise for review. A change here in a code PR means the generator changed.
 */
let materials: PracticeMaterial[];

beforeAll(async () => {
  materials = practiceMaterialFromContent(buildRows(await loadPublishedContent()));
});

describe("exercise inventory (published content)", () => {
  it("counts the exercises of each type", () => {
    const inventory = practiceInventory(materials);
    expect({
      senses: inventory.senses,
      term: inventory.term,
      preposition: inventory.preposition,
      mistake: inventory.mistake,
      correction: inventory.correction,
      term_choice: inventory.term_choice,
      preposition_choice: inventory.preposition_choice,
      register: inventory.register,
      word_order: inventory.word_order,
      total: inventory.total,
    }).toEqual({
      senses: 442,
      term: 896,
      preposition: 211,
      mistake: 276,
      correction: 276,
      term_choice: 66,
      preposition_choice: 148,
      register: 82,
      word_order: 67,
      total: 2022,
    });
  });

  it("asks every type in the rotation, on as many senses as the coverage audit found", () => {
    const counts: Record<string, number> = {};
    const senses: Record<string, Set<string>> = {};
    for (const material of materials) {
      for (const exercise of generateExercises(material)) {
        counts[exercise.prompt.type] = (counts[exercise.prompt.type] ?? 0) + 1;
        (senses[exercise.prompt.type] ??= new Set()).add(material.senseId);
      }
    }
    // The coverage audit in docs/specs/phase-15-practice-types.md §1, plus the 19 preposition
    // mistakes of Phase 27.
    expect(counts).toEqual({
      term: 896,
      preposition: 211,
      mistake: 276,
      correction: 276,
      term_choice: 66,
      preposition_choice: 148,
      register: 82,
      word_order: 67, // Phase 19: the examples marked with `practice.order`, at most one a sense
    });
    expect(
      Object.fromEntries(Object.entries(senses).map(([type, set]) => [type, set.size])),
    ).toMatchObject({ correction: 218, term_choice: 30, preposition_choice: 76, register: 65 });
  });

  it("gives every sense at least two exercises", () => {
    const inventory = practiceInventory(materials);
    expect(inventory.withoutExercises).toEqual([]);
    expect(inventory.sensesWithExercises).toEqual({ none: 0, one: 0, twoOrMore: 442 });
    // Phase 15's types (P15.7b) moved 31 senses off a single type; none has all seven.
    // Phase 19's word order then moved 23 more off one, and Phase 27's 19 mistakes three.
    expect(inventory.sensesWithTypes).toEqual({
      0: 0,
      1: 154,
      2: 60,
      3: 76,
      4: 85,
      5: 50,
      6: 17,
      7: 0,
      8: 0,
    });
  });

  it("skips exactly the examples the authored content can't make a safe blank from", () => {
    expect(practiceInventory(materials).unusedExamples).toEqual({
      // The form is split by another word, or isn't the item's form at all ("a sharp rise"), or
      // sits inside a hyphenated word the blank can't split ("energy-efficient", "low-income").
      term: [
        "efficient.no-waste:ex2",
        "income.money-received:ex2",
        "pose-a-threat.danger:ex1",
        "raise-awareness.inform:ex2",
        "remain-unchanged.same:ex2",
        "rise-sharply.increase:ex2",
        "take-measures.act:ex1",
        "three-times-as-many-as.multiple:ex1",
        "three-times-as-many-as.multiple:ex2",
        "twice-as-much-as.double:ex2",
      ],
      // The highlight goes past the preposition ("contribute to keeping", "important to me").
      preposition: ["contribute-to.help-cause:ex2", "important.main:ex2"],
    });
  });

  // The content expansion (Wave 2) authored accept lists for its new examples as well.
  it("has the accept lists authored in the content reviews", () => {
    const examples = materials.flatMap((m) => m.examples);
    expect({
      withAccept: examples.filter((e) => e.accept.length).length,
      accepted: examples.reduce((n, e) => n + e.accept.length, 0),
      withAcceptPreposition: examples.filter((e) => e.acceptPreposition.length).length,
      acceptedPrepositions: examples.reduce((n, e) => n + e.acceptPreposition.length, 0),
      withExclude: examples.filter((e) => e.exclude.length).length,
    }).toEqual({
      withAccept: 516,
      accepted: 1021,
      withAcceptPreposition: 14,
      acceptedPrepositions: 14,
      withExclude: 0,
    });
  });

  it("accepts every authored answer, and none repeats a form, the expected answer or a mistake", async () => {
    const { generateExercises } = await import("@/learning/exercises");
    const { evaluateAnswer, normaliseAnswer } = await import("@/learning/answers");
    for (const material of materials) {
      for (const { prompt, key } of generateExercises(material)) {
        if (key.kind !== "typed") continue;
        for (const accepted of key.accepted) {
          expect(evaluateAnswer(key, accepted), `${prompt.id}: ${accepted}`).toMatchObject({
            outcome: "correct",
            match: "accepted",
          });
          expect(key.forms, prompt.id).not.toContain(accepted);
          expect(accepted, prompt.id).not.toBe(normaliseAnswer(key.expected));
          expect(
            key.mistakes.map((m) => m.answer),
            prompt.id,
          ).not.toContain(accepted);
        }
      }
    }
  });

  it("blanks the authored sentence exactly, and never shows the answer elsewhere", async () => {
    const { generateExercises } = await import("@/learning/exercises");
    const { normaliseAnswer } = await import("@/learning/answers");
    const words = (text: string) =>
      ` ${(text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).map(normaliseAnswer).join(" ")} `;
    for (const material of materials) {
      for (const { prompt, key, source } of generateExercises(material)) {
        // The blanks: a correction is typed too, but has a whole sentence, not a blank.
        if (prompt.type !== "term" && prompt.type !== "preposition") continue;
        if (key.kind !== "typed") continue;
        const sentence = prompt.sentence!;
        expect(
          sentence.filter((part) => typeof part !== "string"),
          prompt.id,
        ).toHaveLength(1);
        // The answer put back in the blank gives the authored sentence, character for character.
        const authored = material.examples.find((e) => e.id === source)!.text;
        expect(
          sentence.map((part) => (typeof part === "string" ? part : key.expected)).join(""),
        ).toBe(authored);
        // A completion blank's answer appears nowhere else in what the learner sees. (A preposition
        // may: "hours on screens … effect ___ sleep" — a common word elsewhere isn't the pattern's.)
        if (prompt.type !== "term") continue;
        const shown = sentence
          .filter((part): part is string => typeof part === "string")
          .join(" ___ ");
        expect(words(shown), prompt.id).not.toContain(` ${normaliseAnswer(key.expected)} `);
      }
    }
  });
});
