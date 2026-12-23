import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AnswerInput } from "@/server/learning/review";

/**
 * Drills against PostgreSQL (Phase 15 §3, P15.9a): a session with a focus offers only due senses
 * with an exercise of that focus, in the default session's order, each asking its next drill
 * exercise; the answer carries the focus, and an answer whose focus doesn't match the exercise is
 * `exercise_changed`. Throwaway rows with unique IDs, removed afterwards. Skipped without a
 * database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-11-02T12:00:00.000Z");
const at = (days: number) => new Date(NOW.getTime() + days * DAY);

describe.skipIf(!hasDatabase)("drills (PostgreSQL)", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    review: typeof import("@/server/learning/review");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const itemId = `it-drill-${run}`;
  const sense = (key: string) => `${itemId}.${key}`;
  const users: string[] = [];
  const user = (key: string) => {
    const id = `it-drill-${key}-${run}`;
    if (!users.includes(id)) users.push(id);
    return id;
  };
  const KEYS = ["prep", "coll", "plain"];

  const PREPOSITION = `preposition:${sense("prep")}:ex1`;
  const COLLOCATION = `term:${sense("coll")}:ex1`;

  async function save(userId: string, key: string, savedAt: Date) {
    await mod.db.insert(mod.schema.savedSenses).values({ userId, senseId: sense(key), savedAt });
  }
  const ids = async (userId: string, focus?: "prepositions" | "collocations") => {
    const session = await mod.review.loadReviewSession(userId, NOW, focus);
    return session.kind === "session" ? session.items.map((item) => item.prompt.id) : session;
  };
  const input = (userId: string, overrides: Partial<AnswerInput>) =>
    mod.review.answerReview(
      userId,
      {
        senseId: sense("prep"),
        exerciseId: PREPOSITION,
        expectedReviews: 0,
        answer: "on",
        ...overrides,
      },
      NOW,
    );

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      review: await import("@/server/learning/review"),
    };
    const { db, schema } = mod;
    for (const key of ["all", "upcoming", "answer", "nothing"]) user(key);
    await db
      .insert(schema.users)
      .values(users.map((id) => ({ id, name: "Learner", email: `${id}@lexora.test` })));
    await db.insert(schema.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    await db.insert(schema.languageItems).values({
      id: itemId,
      slug: itemId,
      kind: "word",
      headword: "depend",
      normalized: "depend",
      status: "published",
      sourceId,
      authoredBy: "test",
    });
    await db.insert(schema.itemForms).values([
      { itemId, form: "depend", normalized: "depend", formType: "lemma", isDefault: true },
      { itemId, form: "depends", normalized: "depends", formType: "inflection" },
    ]);
    const base = {
      itemId,
      partOfSpeech: "verb" as const,
      cefr: "B2" as const,
      registers: ["neutral" as const],
      skills: ["writing" as const],
      ieltsRelevance: "core" as const,
      ieltsTasks: ["writing-2" as const],
      bestWhen: "Saying what something needs.",
      hasExercise: true,
    };
    await db.insert(schema.senses).values(
      KEYS.map((key, i) => ({
        ...base,
        id: sense(key),
        position: i,
        label: key,
        definition: `To need (${key}).`,
      })),
    );
    await db.insert(schema.collocations).values({
      id: `${sense("coll")}:c1`,
      senseId: sense("coll"),
      phrase: "depend heavily on",
      normalized: "depend heavily on",
      position: 0,
    });
    await db.insert(schema.mistakes).values([
      {
        id: `${sense("prep")}:of`,
        senseId: sense("prep"),
        wrong: "Many students depend of loans.",
        wrongNormalized: "many students depend of loans",
        right: "Many students depend on loans.",
        explanation: "Depend takes on.",
        type: "preposition",
        position: 0,
      },
      {
        id: `${sense("coll")}:strongly`,
        senseId: sense("coll"),
        wrong: "Small farms depend strongly on rain.",
        wrongNormalized: "small farms depend strongly on rain",
        right: "Small farms depend heavily on rain.",
        explanation: "We say depend heavily on.",
        type: "collocation",
        position: 0,
      },
      {
        id: `${sense("plain")}:tense`,
        senseId: sense("plain"),
        wrong: "We depended on it now.",
        wrongNormalized: "we depended on it now",
        right: "We depend on it now.",
        explanation: "Now needs the present.",
        type: "grammar",
        position: 0,
      },
    ]);
    await db.insert(schema.prepositionPatterns).values({
      id: `${sense("prep")}:p1`,
      senseId: sense("prep"),
      base: "depend",
      baseNormalized: "depend",
      preposition: "on",
      pattern: "depend on + noun",
      complement: "noun",
      note: "Depend is followed by on.",
      mistakeId: `${sense("prep")}:of`,
      position: 0,
    });
    await db.insert(schema.examples).values([
      {
        id: `${sense("prep")}:ex1`,
        senseId: sense("prep"),
        text: "Many students depend on loans.",
        highlights: [{ start: 14, end: 23 }],
        skill: "writing",
        prepositionPatternId: `${sense("prep")}:p1`,
        position: 0,
        sourceId,
      },
      {
        id: `${sense("coll")}:ex1`,
        senseId: sense("coll"),
        text: "Small farms depend heavily on rain.",
        highlights: [{ start: 12, end: 29 }],
        skill: "writing",
        collocationId: `${sense("coll")}:c1`,
        position: 0,
        sourceId,
      },
      {
        id: `${sense("plain")}:ex1`,
        senseId: sense("plain"),
        text: "We depend on it now.",
        highlights: [{ start: 3, end: 9 }],
        skill: "writing",
        position: 0,
        sourceId,
      },
    ]);
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    const senseIds = KEYS.map(sense);
    await db.delete(schema.users).where(inArray(schema.users.id, users));
    await db.delete(schema.examples).where(inArray(schema.examples.senseId, senseIds));
    await db
      .delete(schema.prepositionPatterns)
      .where(inArray(schema.prepositionPatterns.senseId, senseIds));
    await db.delete(schema.mistakes).where(inArray(schema.mistakes.senseId, senseIds));
    await db.delete(schema.collocations).where(inArray(schema.collocations.senseId, senseIds));
    await db.delete(schema.senses).where(eq(schema.senses.itemId, itemId));
    await db.delete(schema.itemForms).where(eq(schema.itemForms.itemId, itemId));
    await db.delete(schema.languageItems).where(eq(schema.languageItems.id, itemId));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
  });

  it("offers only due senses with an exercise of the focus, in the default session's order", async () => {
    const learner = user("all");
    await save(learner, "coll", at(-3));
    await save(learner, "plain", at(-2));
    await save(learner, "prep", at(-1));
    // The default session: all three, saved earliest first, each starting its rotation.
    expect(await ids(learner)).toEqual([
      COLLOCATION,
      `term:${sense("plain")}:ex1`,
      `term:${sense("prep")}:ex1`,
    ]);
    // A drill: only the sense it can practise, with the drill's first exercise.
    expect(await ids(learner, "prepositions")).toEqual([PREPOSITION]);
    expect(await ids(learner, "collocations")).toEqual([COLLOCATION]);
  });

  it("never makes a card due: with nothing of the focus due, it names the focus's next review", async () => {
    const learner = user("upcoming");
    await save(learner, "plain", at(-2));
    await save(learner, "prep", at(-5));
    await mod.db.insert(mod.schema.reviewCards).values({
      userId: learner,
      senseId: sense("prep"),
      box: 2,
      reviews: 1,
      lapses: 0,
      dueAt: at(3),
    });
    expect(await ids(learner)).toEqual([`term:${sense("plain")}:ex1`]);
    expect(await ids(learner, "prepositions")).toMatchObject({
      kind: "caught_up",
      nextReview: { due: false, days: 3 },
    });
    // Nothing of this focus saved at all: caught up, with no next review to name.
    expect(await ids(learner, "collocations")).toEqual({ kind: "caught_up", nextReview: null });
  });

  it("accepts an answer only with the focus it was shown in", async () => {
    const learner = user("answer");
    await save(learner, "prep", at(-1));
    // Without the focus, card 0 asks the completion, so the drill's exercise is refused.
    expect(await input(learner, {})).toEqual({ status: "exercise_changed" });
    expect(await input(learner, { focus: "collocations" })).toEqual({
      status: "exercise_changed",
    });
    expect(await input(learner, { focus: "prepositions" })).toMatchObject({
      status: "recorded",
      feedback: { outcome: "correct", pattern: "depend on + noun" },
    });
    // Box 1 now: back tomorrow. Then the drill moves on in its own list, not the rotation:
    // the preposition mistake's "which is correct?" (the rotation's second would be the blank).
    expect(await ids(learner, "prepositions")).toEqual({
      kind: "caught_up",
      nextReview: { due: false, days: 1 },
    });
    await mod.db
      .update(mod.schema.reviewCards)
      .set({ dueAt: at(-0.1) })
      .where(eq(mod.schema.reviewCards.userId, learner));
    expect(await ids(learner, "prepositions")).toEqual([`mistake:${sense("prep")}:of`]);
    expect(await ids(learner)).toEqual([PREPOSITION]);
  });

  it("is empty with nothing saved", async () => {
    expect(await ids(user("nothing"), "prepositions")).toEqual({ kind: "empty" });
  });
});
