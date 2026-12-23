import { randomUUID } from "node:crypto";

import { and, count, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { ExerciseType } from "@/learning/exercises";
import type { Outcome } from "@/learning/scheduler";
import type { PracticeReason } from "@/learning/selection";
import type { AnswerInput } from "@/server/learning/review";

/**
 * Mistake-focused practice against PostgreSQL (Phase 7.5, decision #96): a due card whose sense
 * has an unresolved recurring mistake (specification §16) re-asks it — in the exercise it was
 * last made in, else the authored mistake's own "Which is correct?" — with a neutral reason, and
 * the answer is checked against that exercise, recomputed on the server. Which senses a session
 * takes, and in what order, stays practice selection's (Phase 7.3); nothing becomes due early.
 *
 * Learners' histories are written to the log at known times with the card's own ID (or a removed
 * save's), as the review loop records them; answers go through `answerReview`. Throwaway rows
 * with unique IDs, removed afterwards. Skipped without a database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-11-02T12:00:00.000Z");
const at = (days: number) => new Date(NOW.getTime() + days * DAY);
const NEUTRAL = "A mistake you’ve made more than once.";

describe.skipIf(!hasDatabase)("mistake-focused practice (PostgreSQL)", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    review: typeof import("@/server/learning/review");
    home: typeof import("@/server/learning/home");
    bank: typeof import("@/server/learning/bank");
    selection: typeof import("@/server/learning/selection");
    reasons: typeof import("@/learning/selection");
    cards: typeof import("@/server/repositories/review-cards");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const itemId = `it-focus-${run}`;
  const sense = (key: string) => `${itemId}.${key}`;
  const BULK = ["b1", "b2", "b3", "b4", "b5"];
  const users: string[] = [];
  const user = (key: string) => {
    const id = `it-focus-${key}-${run}`;
    if (!users.includes(id)) users.push(id);
    return id;
  };

  // The main sense's exercises, in review order (Phase 15 §2.4): term, preposition, the "of"
  // mistake, its correction, choose the word, choose the preposition, the spelling mistake and its
  // correction.
  const TERM = `term:${sense("main")}:ex1`;
  const PREPOSITION = `preposition:${sense("main")}:ex1`;
  const OF = `mistake:${sense("main")}:of`;
  const CORRECT_OF = `correction:${sense("main")}:of`;
  const CHOOSE_WORD = `term_choice:${sense("main")}:ex1`;
  const SPELLING = `mistake:${sense("main")}:spelling`;
  const CORRECT_SPELLING = `correction:${sense("main")}:spelling`;
  /** Exercises the content no longer generates. */
  const GONE_TERM = `term:${sense("main")}:ex9`;
  const GONE_PREPOSITION = `preposition:${sense("main")}:ex9`;
  const ofId = `${sense("main")}:of`;
  const spellingId = `${sense("main")}:spelling`;

  type Logged = {
    at: Date;
    exercise: string;
    outcome?: Outcome;
    mistake?: string | null;
    typed?: string | null;
    /** A wrong option that is no authored mistake ("which is more formal?"). */
    option?: boolean;
    /** What the exercise was looking for, as the answer path stores it (default "rely"). */
    expected?: string;
  };
  const wrong = (
    when: Date,
    exercise: string,
    mistake: string | null,
    typed: string | null = null,
  ) => ({ at: when, exercise, outcome: "incorrect", mistake, typed }) satisfies Logged;
  const right = (when: Date, exercise: string, typed: string | null = null) =>
    ({ at: when, exercise, outcome: "correct", mistake: null, typed }) satisfies Logged;

  /**
   * A saved sense with its card (box, due time) and answers logged on that card in order, or
   * answers from before the save (`earlier`, on a removed save's card). No card: none yet.
   */
  async function seed(
    userId: string,
    key: string,
    card: { box: number; dueAt: Date } | null,
    answers: Logged[] = [],
    options: { savedAt?: Date; earlier?: Logged[] } = {},
  ) {
    const { db, schema } = mod;
    await db
      .insert(schema.savedSenses)
      .values({ userId, senseId: sense(key), savedAt: options.savedAt ?? at(-40) });
    const rows: (Logged & { cardId: string; reviewNumber: number })[] = [];
    const oldCard = randomUUID();
    for (const [i, answer] of (options.earlier ?? []).entries()) {
      rows.push({ ...answer, cardId: oldCard, reviewNumber: i + 1 });
    }
    if (card) {
      const [inserted] = await db
        .insert(schema.reviewCards)
        .values({
          userId,
          senseId: sense(key),
          box: card.box,
          reviews: answers.length,
          lapses: answers.filter((a) => a.outcome === "incorrect").length,
          dueAt: card.dueAt,
          lastReviewedAt: answers.at(-1)?.at ?? null,
        })
        .returning({ id: schema.reviewCards.id });
      for (const [i, answer] of answers.entries()) {
        rows.push({ ...answer, cardId: inserted!.id, reviewNumber: i + 1 });
      }
    }
    if (rows.length === 0) return;
    await db.insert(schema.reviewLog).values(
      rows.map((row) => {
        const outcome = row.outcome ?? "incorrect";
        return {
          userId,
          cardId: row.cardId,
          senseId: sense(key),
          reviewNumber: row.reviewNumber,
          exerciseId: row.exercise,
          exerciseType: row.exercise.split(":")[0] as ExerciseType,
          outcome,
          answerMatch:
            outcome === "correct"
              ? ("expected" as const)
              : row.mistake
                ? ("mistake" as const)
                : row.option
                  ? ("option" as const)
                  : ("unrecognised" as const),
          answer: row.typed ?? null,
          expected: row.expected ?? "rely",
          mistakeId: row.mistake ?? null,
          boxBefore: 1,
          boxAfter: outcome === "correct" ? 2 : 1,
          dueAfter: row.at,
          reviewedAt: row.at,
        };
      }),
    );
  }

  const plan = async (userId: string, now = NOW) => {
    const result = await mod.review.loadSessionPlan(userId, now);
    if (result.kind !== "session") throw new Error(`expected a session, got ${result.kind}`);
    return result.items.map((item) => ({
      senseId: item.entry.senseId,
      tier: item.tier,
      exercise: item.exercise.prompt.id,
      reason: item.reason,
    }));
  };
  const first = async (userId: string, now = NOW) => (await plan(userId, now))[0]!;
  const logs = async (userId: string) => {
    const [row] = await mod.db
      .select({ n: count() })
      .from(mod.schema.reviewLog)
      .where(eq(mod.schema.reviewLog.userId, userId));
    return row!.n;
  };
  const input = (overrides: Partial<AnswerInput>): AnswerInput => ({
    senseId: sense("main"),
    exerciseId: TERM,
    expectedReviews: 0,
    answer: "rely",
    ...overrides,
  });
  /** Practice's reasons as Home groups them. */
  function grouped(reasons: PracticeReason[]) {
    const groups: { text: string; count: number }[] = [];
    for (const reason of reasons) {
      const text = mod.reasons.practiceReasonText(reason);
      const group = groups.find((g) => g.text === text);
      if (group) group.count += 1;
      else groups.push({ text, count: 1 });
    }
    return groups;
  }

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      review: await import("@/server/learning/review"),
      home: await import("@/server/learning/home"),
      bank: await import("@/server/learning/bank"),
      selection: await import("@/server/learning/selection"),
      reasons: await import("@/learning/selection"),
      cards: await import("@/server/repositories/review-cards"),
    };
    const { db, schema } = mod;
    for (const key of [
      ...["focus", "typed", "once", "varied", "edge", "one-right", "two-right", "fallback"],
      ...["unasked", "two", "skip", "tie", "later", "retired", "again", "accept", "aged"],
      ...["resolved", "same-a", "same-b", "loop", "plain"],
      ...["correction", "unlisted", "across", "register"],
    ]) {
      user(key);
    }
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
      headword: "rely",
      normalized: "rely",
      status: "published",
      sourceId,
      authoredBy: "test",
    });
    await db.insert(schema.itemForms).values([
      { itemId, form: "rely", normalized: "rely", formType: "lemma", isDefault: true },
      { itemId, form: "relies", normalized: "relies", formType: "inflection" },
    ]);
    const base = {
      itemId,
      partOfSpeech: "verb" as const,
      cefr: "B2" as const,
      registers: ["neutral" as const],
      skills: ["writing" as const],
      ieltsRelevance: "core" as const,
      ieltsTasks: ["writing-2" as const],
      bestWhen: "Saying what something depends on.",
      hasExercise: true,
    };
    await db.insert(schema.senses).values([
      { ...base, id: sense("main"), position: 0, label: "need", definition: "To need." },
      ...BULK.map((key, i) => ({
        ...base,
        id: sense(key),
        position: 1 + i,
        label: key,
        definition: `Bulk ${key}.`,
      })),
      {
        ...base,
        id: sense("retired"),
        position: 9,
        label: "retired",
        definition: "Retired.",
        status: "retired" as const,
        hasExercise: false,
      },
    ]);
    await db.insert(schema.mistakes).values([
      {
        id: ofId,
        senseId: sense("main"),
        wrong: "Many students rely of online dictionaries.",
        wrongNormalized: "many students rely of online dictionaries",
        right: "Many students rely on online dictionaries.",
        explanation: "Rely takes on, not of.",
        type: "preposition",
        position: 0,
      },
      {
        id: spellingId,
        senseId: sense("main"),
        wrong: "We realy on data.",
        wrongNormalized: "we realy on data",
        right: "We rely on data.",
        explanation: "Rely is spelled with one l and no a.",
        type: "word_form",
        position: 1,
      },
      ...[...BULK, "retired"].map((key) => ({
        id: `${sense(key)}:m`,
        senseId: sense(key),
        wrong: `wrong ${key}`,
        wrongNormalized: `wrong ${key}`,
        right: `right ${key}`,
        explanation: "Test.",
        type: "grammar" as const,
        position: 0,
      })),
    ]);
    await db.insert(schema.prepositionPatterns).values({
      id: `${sense("main")}:p1`,
      senseId: sense("main"),
      base: "rely",
      baseNormalized: "rely",
      preposition: "on",
      pattern: "rely on + noun",
      complement: "noun",
      note: "Rely is followed by on.",
      mistakeId: ofId,
      position: 0,
    });
    await db.insert(schema.examples).values({
      id: `${sense("main")}:ex1`,
      senseId: sense("main"),
      text: "Many students rely on online dictionaries.",
      highlights: [{ start: 14, end: 21 }],
      skill: "writing",
      prepositionPatternId: `${sense("main")}:p1`,
      position: 0,
      sourceId,
    });
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    const ids = ["main", "retired", ...BULK].map(sense);
    await db.delete(schema.users).where(inArray(schema.users.id, users));
    await db.delete(schema.examples).where(inArray(schema.examples.senseId, ids));
    await db
      .delete(schema.prepositionPatterns)
      .where(inArray(schema.prepositionPatterns.senseId, ids));
    await db.delete(schema.mistakes).where(inArray(schema.mistakes.senseId, ids));
    await db.delete(schema.senses).where(eq(schema.senses.itemId, itemId));
    await db.delete(schema.itemForms).where(eq(schema.itemForms.itemId, itemId));
    await db.delete(schema.languageItems).where(eq(schema.languageItems.id, itemId));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
  });

  describe("which exercise a due card asks", () => {
    it("re-asks a recurring mistake in the exercise it was last made in, with a neutral reason", async () => {
      // The spelling mistake typed, then chosen: its latest occurrence is "Which is correct?".
      // Four answers: the rotation's next exercise would be choose the word.
      const learner = user("focus");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-10), TERM, spellingId, "realy"),
        right(at(-9), PREPOSITION, "on"),
        right(at(-6), OF),
        wrong(at(-1), SPELLING, spellingId),
      ]);
      expect(await first(learner)).toEqual({
        senseId: sense("main"),
        tier: "missed",
        exercise: SPELLING,
        reason: { code: "recurring_mistake" },
      });

      // Practice shows it with the reason, the prompt only; Home summarises the same plan.
      const practice = await mod.review.loadReviewSession(learner, NOW);
      expect(practice).toMatchObject({
        kind: "session",
        items: [
          {
            senseId: sense("main"),
            expectedReviews: 4,
            prompt: { id: SPELLING, type: "mistake" },
            reason: { code: "recurring_mistake" },
          },
        ],
      });
      expect(JSON.stringify(practice)).not.toContain('"key"');
      const home = await mod.home.loadHome(learner, NOW);
      if (home.kind !== "learner" || practice.kind !== "session") throw new Error("no session");
      expect(home.ready).toEqual({
        kind: "session",
        count: 1,
        atLeast: false,
        reasons: [{ text: NEUTRAL, count: 1 }],
      });
      expect(home.ready.kind === "session" && home.ready.reasons).toEqual(
        grouped(practice.items.map((item) => item.reason)),
      );
      // Home's own list of recurring mistakes is unchanged, and carries no exercise.
      expect(home.mistakes).toEqual([expect.objectContaining({ wrong: "We realy on data." })]);
      expect(JSON.stringify(home)).not.toContain(SPELLING);
    });

    it("re-asks a typed mistake in its completion, without the headword", async () => {
      // Latest occurrence typed in the completion; five answers, so the rotation is choose the
      // preposition.
      const learner = user("typed");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-12), SPELLING, spellingId),
        right(at(-11), PREPOSITION, "on"),
        right(at(-8), OF),
        right(at(-5), SPELLING),
        wrong(at(-1), TERM, spellingId, "realy"),
      ]);
      expect(await first(learner)).toMatchObject({
        exercise: TERM,
        reason: { code: "recurring_mistake" },
      });
      const practice = await mod.review.loadReviewSession(learner, NOW);
      expect(practice.kind === "session" && practice.items[0]!.prompt).not.toHaveProperty("term");
    });

    it("keeps the rotation when nothing recurs: one wrong answer, or different ones", async () => {
      const once = user("once");
      await seed(once, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-1), TERM, spellingId, "realy"),
      ]);
      expect(await first(once)).toMatchObject({
        exercise: PREPOSITION,
        reason: { code: "missed", times: 1 },
      });
      const varied = user("varied");
      await seed(varied, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-5), TERM, null, "trust"),
        wrong(at(-2), PREPOSITION, null, "at"),
      ]);
      expect(await first(varied)).toMatchObject({
        exercise: OF,
        reason: { code: "missed", times: 2 },
      });
    });

    it("counts only the 30 days before now", async () => {
      const learner = user("edge");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-30), TERM, spellingId, "realy"), // exactly 30 days before NOW: out
        wrong(at(-1), SPELLING, spellingId),
      ]);
      expect(await first(learner)).toMatchObject({ exercise: OF, reason: { code: "missed" } });
      // A millisecond earlier, both are inside the window.
      expect(await first(learner, new Date(NOW.getTime() - 1))).toMatchObject({
        exercise: SPELLING,
        reason: { code: "recurring_mistake" },
      });
    });

    it("re-asks it until the sense's two latest answers are correct, then rotates again", async () => {
      const history = [
        wrong(at(-12), SPELLING, spellingId),
        wrong(at(-8), TERM, spellingId, "realy"),
        right(at(-3), PREPOSITION, "on"),
      ];
      // One correct answer since: still recurring. (Rotation would be the "of" correction.)
      const oneRight = user("one-right");
      await seed(oneRight, "main", { box: 2, dueAt: at(-0.1) }, history);
      expect(await first(oneRight)).toMatchObject({
        tier: "due",
        exercise: TERM,
        reason: { code: "recurring_mistake" },
      });
      // Two: resolved. The rotation (choose the word, at four answers) and selection's reason.
      const twoRight = user("two-right");
      await seed(twoRight, "main", { box: 3, dueAt: at(-0.1) }, [...history, right(at(-2), OF)]);
      expect(await first(twoRight)).toMatchObject({
        tier: "due",
        exercise: CHOOSE_WORD,
        reason: { code: "due" },
      });
      const home = await mod.home.loadHome(twoRight, NOW);
      expect(home.kind === "learner" && home.mistakes).toEqual([]);
    });

    it("falls back to the authored mistake's correction, and else to the rotation", async () => {
      // The "of" mistake was typed in an exercise the content no longer generates.
      const fallback = user("fallback");
      await seed(fallback, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-5), GONE_PREPOSITION, ofId, "of"),
        right(at(-4), PREPOSITION, "on"),
        wrong(at(-2), GONE_PREPOSITION, ofId, "of"),
      ]);
      expect(await first(fallback)).toMatchObject({
        exercise: CORRECT_OF,
        reason: { code: "recurring_mistake" },
      });
      // An unrecognised answer has no authored exercise to fall back to: the rotation.
      const unasked = user("unasked");
      await seed(unasked, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-3), GONE_TERM, null, "lean"),
        wrong(at(-1), GONE_TERM, null, "lean"),
      ]);
      expect(await first(unasked)).toMatchObject({
        exercise: OF,
        reason: { code: "missed", times: 2 },
      });
    });

    it("takes the most recent recurring mistake, the next one when it can't be asked, ties by response", async () => {
      // Four answers each: the rotation would be choose the word.
      const two = user("two");
      await seed(two, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-6), OF, ofId),
        wrong(at(-5), SPELLING, spellingId),
        wrong(at(-2), OF, ofId),
        wrong(at(-1), SPELLING, spellingId),
      ]);
      expect(await plan(two)).toEqual([
        {
          senseId: sense("main"),
          tier: "missed",
          exercise: SPELLING,
          reason: { code: "recurring_mistake" },
        },
      ]);
      const skip = user("skip");
      await seed(skip, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-6), OF, ofId),
        wrong(at(-4), OF, ofId),
        wrong(at(-3), GONE_TERM, null, "lean"),
        wrong(at(-1), GONE_TERM, null, "lean"),
      ]);
      expect(await first(skip)).toMatchObject({ exercise: OF });
      // The same latest time: the response key decides (`…:of` before `…:spelling`).
      const tie = user("tie");
      await seed(tie, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-6), SPELLING, spellingId),
        wrong(at(-5), OF, ofId),
        wrong(at(-1), SPELLING, spellingId),
        wrong(at(-1), OF, ofId),
      ]);
      expect(await first(tie)).toMatchObject({ exercise: OF });
      expect(await first(tie)).toEqual(await first(tie));
    });

    it("never re-asks what isn't due, or a retired meaning", async () => {
      const later = user("later");
      await seed(later, "main", { box: 1, dueAt: at(1) }, [
        wrong(at(-3), SPELLING, spellingId),
        wrong(at(-1), SPELLING, spellingId),
      ]);
      expect(await mod.review.loadSessionPlan(later, NOW)).toEqual({
        kind: "caught_up",
        nextReview: { due: false, days: 1 },
      });
      // Home still names the mistake; it offers no review of it.
      const home = await mod.home.loadHome(later, NOW);
      expect(home).toMatchObject({ kind: "learner", ready: { kind: "caught_up" } });
      expect(home.kind === "learner" && home.mistakes).toHaveLength(1);

      const retired = user("retired");
      const retiredMistake = `${sense("retired")}:m`;
      await seed(retired, "retired", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-3), `mistake:${retiredMistake}`, retiredMistake),
        wrong(at(-1), `mistake:${retiredMistake}`, retiredMistake),
      ]);
      expect((await mod.review.loadSessionPlan(retired, NOW)).kind).toBe("caught_up");
    });

    it("starts a saved-again meaning over, and re-asks a mistake once it is made again and due", async () => {
      // Made twice before the save was removed; saved again yesterday, so no card yet.
      const learner = user("again");
      await seed(learner, "main", null, [], {
        savedAt: at(-1),
        earlier: [wrong(at(-10), SPELLING, spellingId), wrong(at(-8), SPELLING, spellingId)],
      });
      expect(await first(learner)).toEqual({
        senseId: sense("main"),
        tier: "new",
        exercise: TERM,
        reason: { code: "saved_again" },
      });

      // Made again on the new save: it recurs (the history counts), and the card is back tomorrow.
      const result = await mod.review.answerReview(learner, input({ answer: "realy" }), NOW);
      expect(result).toMatchObject({
        status: "recorded",
        feedback: { outcome: "incorrect", evidence: { times: 3 } },
      });
      expect(await mod.review.loadSessionPlan(learner, new Date(NOW.getTime() + 60_000))).toEqual({
        kind: "caught_up",
        nextReview: { due: false, days: 1 },
      });
      // Due: re-asked where it was last made (the completion), not the rotation's preposition.
      expect(await first(learner, at(1.1))).toMatchObject({
        tier: "missed",
        exercise: TERM,
        reason: { code: "recurring_mistake" },
      });
    });
  });

  describe("answering a re-asked mistake", () => {
    const history = [
      wrong(at(-10), TERM, spellingId, "realy"),
      right(at(-9), PREPOSITION, "on"),
      right(at(-6), OF),
      wrong(at(-1), SPELLING, spellingId),
    ];

    it("accepts the re-asked exercise through the scheduler, and refuses the rotation's", async () => {
      const learner = user("accept");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, history);
      // Reviews = 4: the rotation's choose the word, refused while the mistake is re-asked.
      const rotation = input({ exerciseId: CHOOSE_WORD, expectedReviews: 4, answer: "a" });
      expect(await mod.review.answerReview(learner, rotation, NOW)).toEqual({
        status: "exercise_changed",
      });
      expect(await logs(learner)).toBe(4);

      // Reviews = 4 and the spelling mistake at position 1: its right version is `b`.
      const answer = input({ exerciseId: SPELLING, expectedReviews: 4, answer: "b" });
      const result = await mod.review.answerReview(learner, answer, NOW);
      expect(result).toMatchObject({
        status: "recorded",
        feedback: {
          outcome: "correct",
          expected: "We rely on data.",
          explanation: "Rely is spelled with one l and no a.",
          nextReview: { due: false, days: 3 },
        },
      });
      const [row] = await mod.db
        .select()
        .from(mod.schema.reviewLog)
        .where(
          and(eq(mod.schema.reviewLog.userId, learner), eq(mod.schema.reviewLog.reviewNumber, 5)),
        );
      expect(row).toMatchObject({ exerciseId: SPELLING, outcome: "correct", boxBefore: 1 });
      // A retry is the same answer, with the same feedback.
      const retry = await mod.review.answerReview(learner, answer, NOW);
      expect(retry).toMatchObject({
        status: "duplicate",
        feedback: { explanation: "Rely is spelled with one l and no a." },
      });
      expect(await logs(learner)).toBe(5);
    });

    it("refuses a re-asked mistake that has aged out since, and takes the rotation instead", async () => {
      const learner = user("aged");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-29.9), TERM, spellingId, "realy"),
        wrong(at(-1), SPELLING, spellingId),
      ]);
      expect(await first(learner)).toMatchObject({ exercise: SPELLING });
      // Answered after the first occurrence left the 30 days: stale, nothing recorded.
      const later = at(0.2);
      const focused = input({ exerciseId: SPELLING, expectedReviews: 2, answer: "a" });
      expect(await mod.review.answerReview(learner, focused, later)).toEqual({
        status: "exercise_changed",
      });
      expect(await logs(learner)).toBe(2);
      // Reviews = 2: the rotation's "of" mistake, right version `a`.
      const rotation = input({ exerciseId: OF, expectedReviews: 2, answer: "a" });
      expect((await mod.review.answerReview(learner, rotation, later)).status).toBe("recorded");
    });

    it("recomputes from the log when the answer arrives: a mistake resolved since is refused", async () => {
      const learner = user("resolved");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, history);
      expect(await first(learner)).toMatchObject({ exercise: SPELLING });
      // Two correct answers on the sense after the occurrence (recorded on another card).
      await mod.db.insert(mod.schema.reviewLog).values(
        [at(-0.4), at(-0.3)].map((when, i) => ({
          userId: learner,
          cardId: "00000000-0000-4000-8000-0000000000ee",
          senseId: sense("main"),
          reviewNumber: 100 + i,
          exerciseId: TERM,
          exerciseType: "term" as const,
          outcome: "correct" as const,
          answerMatch: "expected" as const,
          answer: "rely",
          expected: "rely",
          boxBefore: 1,
          boxAfter: 2,
          dueAfter: when,
          reviewedAt: when,
        })),
      );
      const focused = input({ exerciseId: SPELLING, expectedReviews: 4, answer: "b" });
      expect(await mod.review.answerReview(learner, focused, NOW)).toEqual({
        status: "exercise_changed",
      });
      // Reviews = 4: the rotation's choose the word, whose right option is `a` on its first turn.
      const rotation = input({ exerciseId: CHOOSE_WORD, expectedReviews: 4, answer: "a" });
      expect((await mod.review.answerReview(learner, rotation, NOW)).status).toBe("recorded");
    });
  });

  describe("selection is unchanged", () => {
    it("orders a session the same with or without recurring mistakes, one learner's to that learner", async () => {
      // Two learners with the same saves, cards and outcomes. Only Alice's wrong answers repeat
      // the same response (on "main" and "b1"); Bob's are different ones each time.
      const [alice, bob] = [user("same-a"), user("same-b")];
      const keys = ["main", ...BULK];
      for (const learner of [alice, bob]) {
        const repeats = learner === alice;
        for (const [i, key] of keys.entries()) {
          const m = key === "main" ? spellingId : `${sense(key)}:m`;
          const ex = key === "main" ? SPELLING : `mistake:${m}`;
          const missedTwice = key === "main" || key === "b1";
          const answers = missedTwice
            ? [
                wrong(at(-6), ex, m),
                repeats ? wrong(at(-1 - i / 10), ex, m) : wrong(at(-1 - i / 10), TERM, null, "x"),
              ]
            : i % 2 === 0
              ? [right(at(-4), ex)]
              : [];
          await seed(learner, key, { box: 1, dueAt: at(-0.5 + i / 100) }, answers);
        }
      }
      const [withMistakes, without] = [await plan(alice), await plan(bob)];
      // Same senses, same order, same tiers; only the re-asked items' exercise and reason differ.
      expect(withMistakes.map((i) => [i.senseId, i.tier])).toEqual(
        without.map((i) => [i.senseId, i.tier]),
      );
      const selected = await mod.selection.selectPracticeCandidates(alice, NOW, 5);
      expect(withMistakes.map((i) => i.senseId)).toEqual(selected.map((c) => c.state.senseId));
      expect(withMistakes.filter((i) => i.reason.code === "recurring_mistake")).toEqual([
        expect.objectContaining({ senseId: sense("main"), exercise: SPELLING }),
        expect.objectContaining({ senseId: sense("b1") }),
      ]);
      expect(without.some((i) => i.reason.code === "recurring_mistake")).toBe(false);
      // Five at most, each sense once, and "more" as before.
      const [a, b] = [
        await mod.review.loadSessionPlan(alice, NOW),
        await mod.review.loadSessionPlan(bob, NOW),
      ];
      expect([a.kind === "session" && a.more, b.kind === "session" && b.more]).toEqual([
        true,
        true,
      ]);
      expect(new Set(withMistakes.map((i) => i.senseId)).size).toBe(withMistakes.length);

      // Bob's card on "main" asks its rotation; Alice's re-asked exercise is refused for him.
      const alices = withMistakes.find((i) => i.senseId === sense("main"))!;
      expect(without.find((i) => i.senseId === sense("main"))!.exercise).not.toBe(alices.exercise);
      expect(
        await mod.review.answerReview(
          bob,
          input({ exerciseId: SPELLING, expectedReviews: 2, answer: "a" }),
          NOW,
        ),
      ).toEqual({ status: "exercise_changed" });
    });
  });

  describe("reads", () => {
    const client = () =>
      mod.db.$client as unknown as {
        options: { debug?: (connection: number, query: string) => void };
      };
    async function counted(fn: () => Promise<unknown>) {
      const statements: string[] = [];
      client().options.debug = (_connection, query) => statements.push(query);
      try {
        await fn();
        return statements;
      } finally {
        delete client().options.debug;
      }
    }
    const evidenceReads = (statements: string[]) =>
      statements.filter((q) => q.includes("with wrong as")).length;

    it("reads the evidence once, and only when a selected card can have a recurring mistake", async () => {
      // Selection (2) and the material (4); the evidence only when something can recur.
      const plain = user("plain");
      await seed(plain, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-1), TERM, spellingId, "realy"),
      ]);
      const none = await counted(() => mod.review.loadReviewSession(plain, NOW));
      expect([none.length, evidenceReads(none)]).toEqual([6, 0]);
      const some = await counted(() => mod.review.loadReviewSession(user("same-a"), NOW));
      expect([some.length, evidenceReads(some)]).toEqual([7, 1]);

      // Answering reads it once more for the sense, alongside the content.
      const answered = await counted(() =>
        mod.review.answerReview(
          plain,
          input({ exerciseId: PREPOSITION, expectedReviews: 1, answer: "on" }),
          NOW,
        ),
      );
      expect(evidenceReads(answered)).toBe(1);
    });

    it("lets Home re-ask from its own read: the same plan as Practice's, and no extra statement", async () => {
      const alice = user("same-a");
      const shared = await mod.review.loadSessionPlan(alice, NOW, {
        recurring: mod.cards.recurringMistakes(mod.db, alice, null, NOW),
      });
      expect(shared).toEqual(await mod.review.loadSessionPlan(alice, NOW));
      expect(
        shared.kind === "session" &&
          shared.items.filter((i) => i.reason.code === "recurring_mistake"),
      ).toHaveLength(2);
      // Home: counts, saves and mistakes (3), the plan without an evidence read of its own (2 + 4),
      // then what names the mistakes (1): Phase 7.4's count. One evidence read in all.
      const home = await counted(() => mod.home.loadHome(alice, NOW));
      expect([home.length, evidenceReads(home)]).toEqual([12, 1]);
    });
  });

  describe("Phase 15's types", () => {
    const SPELLING_FIXED = "We rely on data.";

    it("re-asks a mistake made twice in a correction there, and resolves it after two right answers", async () => {
      const learner = user("correction");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-6), CORRECT_SPELLING, spellingId, "we realy on data"),
        right(at(-5), TERM, "rely"),
        wrong(at(-1), CORRECT_SPELLING, spellingId, "we realy on data"),
      ]);
      expect(await first(learner)).toMatchObject({
        exercise: CORRECT_SPELLING,
        reason: { code: "recurring_mistake" },
      });
      const home = await mod.home.loadHome(learner, NOW);
      expect(home.kind === "learner" && home.mistakes).toEqual([
        expect.objectContaining({ wrong: "We realy on data.", times: 2 }),
      ]);

      const fix = (expectedReviews: number) =>
        input({ exerciseId: CORRECT_SPELLING, expectedReviews, answer: SPELLING_FIXED });
      expect(await mod.review.answerReview(learner, fix(3), NOW)).toMatchObject({
        status: "recorded",
        feedback: {
          outcome: "correct",
          expected: SPELLING_FIXED,
          explanation: "Rely is spelled with one l and no a.",
        },
      });
      // One right answer: still recurring, so asked again when due (box 2: three days).
      expect(await first(learner, at(3))).toMatchObject({ exercise: CORRECT_SPELLING });
      expect((await mod.review.answerReview(learner, fix(4), at(3))).status).toBe("recorded");
      const after = await mod.home.loadHome(learner, at(3));
      expect(after.kind === "learner" && after.mistakes).toEqual([]);
    });

    it("counts an unlisted correction typed twice as what was typed, and re-asks it there", async () => {
      const learner = user("unlisted");
      const typed = "many students rely in online dictionaries";
      const fixed = "Many students rely on online dictionaries.";
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        { ...wrong(at(-4), CORRECT_OF, null, typed), expected: fixed },
        { ...wrong(at(-1), CORRECT_OF, null, typed), expected: fixed },
      ]);
      expect(await first(learner)).toMatchObject({
        exercise: CORRECT_OF,
        reason: { code: "recurring_mistake" },
      });
      const home = await mod.home.loadHome(learner, NOW);
      expect(home.kind === "learner" && home.mistakes).toEqual([
        expect.objectContaining({ kind: "typed", wrong: typed, right: fixed, times: 2 }),
      ]);
    });

    it("counts one authored mistake across its exercise types, and re-asks it where last made", async () => {
      const learner = user("across");
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        wrong(at(-6), CORRECT_SPELLING, spellingId, "we realy on data"),
        wrong(at(-3), SPELLING, spellingId),
        wrong(at(-1), CHOOSE_WORD, spellingId),
      ]);
      expect(await first(learner)).toMatchObject({
        exercise: CHOOSE_WORD,
        reason: { code: "recurring_mistake" },
      });
      const home = await mod.home.loadHome(learner, NOW);
      expect(home.kind === "learner" && home.mistakes).toEqual([
        expect.objectContaining({ kind: "authored", wrong: "We realy on data.", times: 3 }),
      ]);
    });

    it("never counts a wrong which-is-more-formal: it names no mistake and types nothing", async () => {
      const learner = user("register");
      const register = `register:${sense("b1")}`;
      const chose = (when: Date) => ({ ...wrong(when, register, null), option: true });
      await seed(learner, "main", { box: 1, dueAt: at(-0.5) }, [
        chose(at(-4)),
        chose(at(-3)),
        chose(at(-1)),
      ]);
      expect(await mod.cards.recurringMistakes(mod.db, learner, null, NOW)).toEqual([]);
      // Reviews = 3: the rotation's "of" correction, for the plain reason.
      expect(await first(learner)).toMatchObject({
        exercise: CORRECT_OF,
        reason: { code: "missed", times: 3 },
      });
    });
  });

  describe("the loop", () => {
    it("two identical mistakes → due → re-asked → right once (still) → right again (resolved) → rotation", async () => {
      const learner = user("loop");
      await seed(learner, "main", null, [], { savedAt: at(-1) });
      const answer = (overrides: Partial<AnswerInput>, now: Date) =>
        mod.review.answerReview(learner, input(overrides), now);
      const reasons = async (now: Date) => {
        const home = await mod.home.loadHome(learner, now);
        return home.kind === "learner" && home.ready.kind === "session" ? home.ready.reasons : [];
      };
      const homeMistakes = async (now: Date) => {
        const home = await mod.home.loadHome(learner, now);
        return home.kind === "learner" ? home.mistakes : [];
      };

      // The spelling mistake typed, three right answers, then the same mistake chosen. (Choose the
      // word's options on its first turn: `a` "rely", `b` "realy".)
      expect((await answer({ answer: "realy" }, NOW)).status).toBe("recorded");
      await answer({ exerciseId: PREPOSITION, expectedReviews: 1, answer: "on" }, at(1));
      await answer({ exerciseId: OF, expectedReviews: 2, answer: "a" }, at(4));
      const fixed = "Many students rely on online dictionaries.";
      await answer({ exerciseId: CORRECT_OF, expectedReviews: 3, answer: fixed }, at(11));
      const made = await answer(
        { exerciseId: CHOOSE_WORD, expectedReviews: 4, answer: "b" },
        at(25),
      );
      expect(made).toMatchObject({ feedback: { outcome: "incorrect", evidence: { times: 2 } } });

      // Not due until tomorrow; then re-asked where it was last made, in Practice and Home's words.
      expect((await mod.review.loadSessionPlan(learner, at(25.5))).kind).toBe("caught_up");
      expect(await first(learner, at(26))).toMatchObject({
        exercise: CHOOSE_WORD,
        reason: { code: "recurring_mistake" },
      });
      expect(await reasons(at(26))).toEqual([{ text: NEUTRAL, count: 1 }]);
      expect(await homeMistakes(at(26))).toHaveLength(1);

      // Right once: still unresolved, so re-asked when next due (box 2: three days).
      const once = await answer(
        { exerciseId: CHOOSE_WORD, expectedReviews: 5, answer: "a" },
        at(26),
      );
      expect(once).toMatchObject({ feedback: { outcome: "correct", evidence: null } });
      expect(await homeMistakes(at(29))).toHaveLength(1);
      expect(await first(learner, at(29))).toMatchObject({
        tier: "due",
        exercise: CHOOSE_WORD,
        reason: { code: "recurring_mistake" },
      });

      // Right again: resolved. Off Home's list and the bank's at once, while both occurrences are
      // still inside the 30 days, and back on the rotation when next due.
      await answer({ exerciseId: CHOOSE_WORD, expectedReviews: 6, answer: "a" }, at(29));
      expect(await homeMistakes(at(29))).toEqual([]);
      const { rows } = await mod.bank.loadBankPage(learner, 1, at(29));
      expect(rows.find((r) => r.senseId === sense("main"))!.mistakes).toEqual([]);
      expect(await first(learner, at(36))).toMatchObject({
        tier: "due",
        exercise: CORRECT_SPELLING,
        reason: { code: "due" },
      });
      expect(await reasons(at(36))).toEqual([{ text: "Due for review.", count: 1 }]);
    });
  });
});
