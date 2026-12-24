import { describe, expect, it } from "vitest";

import { exerciseFor, generateExercises, type PracticeMaterial } from "./exercises";
import { cardExercise, mistakeFocus, type FocusEvidence } from "./focus";
import { practiceReasonText, rankPracticeCandidates } from "./selection";
import { evidenceFrom, learningState } from "./state";
import { newCard } from "./scheduler";

/**
 * Mistake-focused practice (Phase 7.5, decision #96) on hand-written material: which exercise a
 * card re-asks for a recurring mistake, the fallbacks, and that ranking never reads it.
 */
const material: PracticeMaterial = {
  senseId: "rely.need",
  itemKind: "word",
  term: "rely",
  definition: "To need something in order to work or succeed.",
  forms: ["rely", "relies", "relied"],
  examples: [
    {
      id: "rely.need:ex1",
      text: "Many students rely on online dictionaries.",
      highlights: [{ start: 14, end: 21 }],
      patternId: "rely.need:p1",
      collocationId: null,
      accept: [],
      acceptPreposition: [],
      exclude: [],
      order: null,
    },
  ],
  patterns: [
    {
      id: "rely.need:p1",
      base: "rely",
      preposition: "on",
      pattern: "rely on + noun",
      note: null,
      mistakeId: "rely.need:of",
    },
  ],
  mistakes: [
    {
      id: "rely.need:of",
      wrong: "Many students rely of online dictionaries.",
      right: "Many students rely on online dictionaries.",
      type: "preposition",
      explanation: "Rely takes on.",
    },
    {
      id: "rely.need:spelling",
      wrong: "We realy on data.",
      right: "We rely on data.",
      type: "word_form",
      explanation: "One l, no a.",
    },
  ],
  register: [],
};

// Phase 5's exercises, in review order: term, preposition, then the two mistakes. (Phase 15's
// come between them in the rotation: see the first mistakeFocus test.)
const TERM = "term:rely.need:ex1";
const PREPOSITION = "preposition:rely.need:ex1";
const OF = "mistake:rely.need:of";
const SPELLING = "mistake:rely.need:spelling";
const CARD = "00000000-0000-4000-8000-00000000000a";
const OLD_CARD = "00000000-0000-4000-8000-00000000000b";

const mistake = (overrides: Partial<FocusEvidence> = {}): FocusEvidence => ({
  senseId: "rely.need",
  mistakeId: "rely.need:of",
  lastExerciseId: PREPOSITION,
  lastCardId: CARD,
  ...overrides,
});
const card = (reviews: number, cardId: string | null = CARD) => ({ cardId, reviews });
const id = (exercise: { prompt: { id: string } } | null) => exercise?.prompt.id ?? null;

describe("mistakeFocus", () => {
  it("re-asks the exercise the mistake was last made in, whatever the rotation would ask", () => {
    expect(generateExercises(material).map((e) => e.prompt.id)).toEqual([
      TERM,
      PREPOSITION,
      OF,
      "correction:rely.need:of",
      "term_choice:rely.need:ex1",
      "preposition_choice:rely.need:ex1",
      SPELLING,
      "correction:rely.need:spelling",
    ]);
    // Review 5's rotation is choose the preposition; the mistake was last made in the completion.
    expect(id(exerciseFor(material, 5))).toBe("preposition_choice:rely.need:ex1");
    const typed = mistake({ mistakeId: "rely.need:spelling", lastExerciseId: TERM });
    expect(id(mistakeFocus(material, card(5), [typed]))).toBe(TERM);
    // An unrecognised typed answer is re-asked in its own exercise too.
    const unrecognised = mistake({ mistakeId: null, lastExerciseId: PREPOSITION });
    expect(id(mistakeFocus(material, card(4), [unrecognised]))).toBe(PREPOSITION);
  });

  it("falls back to the authored mistake's correction when that exercise is gone", () => {
    const gone = mistake({ lastExerciseId: "term:rely.need:ex9" });
    expect(id(mistakeFocus(material, card(1), [gone]))).toBe("correction:rely.need:of");
  });

  it("falls back to its which-is-correct when there is no correction either", () => {
    // Over 80 characters: too long to retype as an answer, so no correction is made.
    const long =
      "Many students and teachers rely of online dictionaries for nearly everything they write.";
    const longer: PracticeMaterial = {
      ...material,
      mistakes: material.mistakes.map((m) =>
        m.id === "rely.need:of" ? { ...m, wrong: long, right: long.replace(" of ", " on ") } : m,
      ),
    };
    const ids = generateExercises(longer).map((e) => e.prompt.id);
    expect(ids).toContain(OF);
    expect(ids).not.toContain("correction:rely.need:of");
    const gone = mistake({ lastExerciseId: "term:rely.need:ex9" });
    expect(id(mistakeFocus(longer, card(1), [gone]))).toBe(OF);
  });

  it("is null when neither exists: an unrecognised answer, or a mistake no longer authored", () => {
    const unrecognised = mistake({ mistakeId: null, lastExerciseId: "term:rely.need:ex9" });
    const unauthored = mistake({ mistakeId: "rely.need:gone", lastExerciseId: "mistake:x:gone" });
    expect(mistakeFocus(material, card(1), [unrecognised, unauthored])).toBeNull();
  });

  it("takes the first mistake that can be asked, in the order given (most recent first)", () => {
    const recent = mistake({ mistakeId: "rely.need:spelling", lastExerciseId: SPELLING });
    const older = mistake({ mistakeId: "rely.need:of", lastExerciseId: OF });
    expect(id(mistakeFocus(material, card(0), [recent, older]))).toBe(SPELLING);
    expect(id(mistakeFocus(material, card(0), [older, recent]))).toBe(OF);
    // The most recent can't be asked any more: the next one is.
    const unaskable = mistake({ mistakeId: null, lastExerciseId: "term:rely.need:ex9" });
    expect(id(mistakeFocus(material, card(0), [unaskable, older]))).toBe(OF);
  });

  it("only re-asks a mistake made on this card: never one from before a save, never before an answer", () => {
    const before = mistake({ lastCardId: OLD_CARD });
    expect(mistakeFocus(material, card(1), [before])).toBeNull();
    expect(mistakeFocus(material, card(0, null), [mistake()])).toBeNull();
    // Another sense's evidence is never applied, whatever card it names.
    expect(mistakeFocus(material, card(1), [mistake({ senseId: "rely.other" })])).toBeNull();
  });

  it("orders a choice's options by the card's review count, as the rotation does", () => {
    for (const reviews of [2, 3]) {
      const focused = mistakeFocus(material, card(reviews), [mistake({ lastExerciseId: OF })]);
      const rotation = generateExercises(material, reviews).find((e) => e.prompt.id === OF);
      expect(focused).toEqual(rotation);
    }
  });

  it("gives the same exercise every time for the same card and evidence", () => {
    const evidence = [mistake({ lastExerciseId: TERM, mistakeId: "rely.need:spelling" })];
    expect(mistakeFocus(material, card(7), evidence)).toEqual(
      mistakeFocus(material, card(7), evidence),
    );
  });
});

describe("cardExercise", () => {
  it("is the focus when there is one, else the rotation, and says which", () => {
    expect(cardExercise(material, card(5), [mistake({ lastExerciseId: TERM })])).toMatchObject({
      focused: true,
      exercise: { prompt: { id: TERM } },
    });
    expect(cardExercise(material, card(5), [])).toEqual({
      focused: false,
      exercise: exerciseFor(material, 5),
    });
    const none = { ...material, examples: [], patterns: [], mistakes: [] };
    expect(cardExercise(none, card(1), [mistake()])).toBeNull();
  });
});

describe("the reason", () => {
  it("is neutral: never the mistake, its correction or the answer", () => {
    const text = practiceReasonText({ code: "recurring_mistake" });
    expect(text).toBe("A mistake you’ve made more than once.");
    for (const { wrong, right } of material.mistakes) {
      expect(text).not.toContain(wrong);
      expect(text).not.toContain(right);
    }
    expect(text).not.toMatch(/[“”"]|rely|of|on\b/);
  });

  it("is never given by practice selection, which ranks without reading mistakes", () => {
    const at = new Date("2026-11-02T12:00:00Z");
    const answers = [
      { outcome: "incorrect" as const, reviewedAt: new Date(at.getTime() - 2e8), reviewNumber: 1 },
      { outcome: "incorrect" as const, reviewedAt: new Date(at.getTime() - 1e8), reviewNumber: 2 },
    ];
    const state = learningState(
      {
        senseId: "rely.need",
        savedAt: new Date(at.getTime() - 3e8),
        card: { ...newCard(new Date(at.getTime() - 3e8)), box: 1, reviews: 2, lapses: 2 },
        retired: false,
        evidence: evidenceFrom(answers),
      },
      at,
    );
    expect(rankPracticeCandidates([{ state }]).map((c) => c.reason)).toEqual([
      { code: "missed", times: 2 },
    ]);
  });
});
