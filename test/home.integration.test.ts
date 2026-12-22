import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Home against PostgreSQL (Phase 5 Step 7; specification §18, D15; Phase 7.4, decision #94):
 * every number and row is the learner's own — the session Practice will open and why, bank counts
 * that are the bank's own filter counts, the next review, the latest saves with their real status,
 * and only recurring mistakes the learner actually made. Throwaway rows with unique IDs, removed
 * afterwards. Skipped without a database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-11-02T12:00:00.000Z");
const at = (days: number) => new Date(NOW.getTime() + days * DAY);

describe.skipIf(!hasDatabase)("home (PostgreSQL)", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    saved: typeof import("@/server/repositories/saved-senses");
    bank: typeof import("@/server/learning/bank");
    home: typeof import("@/server/learning/home");
    review: typeof import("@/server/learning/review");
    reasons: typeof import("@/learning/selection");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const itemId = `it-home-${run}`;
  const sense = (key: string) => `${itemId}.${key}`;
  const KEYS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "bare"] as const;
  const USERS = ["a", "b", "c", "d", "e", "f", "g", "h"].map((k) => `it-home-${k}-${run}`);
  const [alice, bob, carol, dave, erin, frank, gina, hana] = USERS as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  let number = 0;

  async function save(
    userId: string,
    key: string,
    savedAt: Date,
    card?: { box: number; dueAt: Date },
  ) {
    const { db, schema } = mod;
    await db.insert(schema.savedSenses).values({ userId, senseId: sense(key), savedAt });
    if (card) {
      await db.insert(schema.reviewCards).values({
        userId,
        senseId: sense(key),
        box: card.box,
        reviews: card.box,
        lapses: 0,
        dueAt: card.dueAt,
      });
    }
  }
  /**
   * One wrong answer that matched this sense's authored mistake, at a known time; or, with
   * `mistake`, another one that is no longer in the content.
   */
  async function missed(userId: string, key: string, reviewedAt: Date, mistake = "m") {
    await mod.db.insert(mod.schema.reviewLog).values({
      userId,
      cardId: "00000000-0000-4000-8000-000000000000",
      senseId: sense(key),
      reviewNumber: ++number,
      exerciseId: `mistake:${sense(key)}:${mistake}`,
      exerciseType: "mistake",
      outcome: "incorrect",
      answerMatch: "mistake",
      answer: null,
      expected: `right ${key}`,
      mistakeId: `${sense(key)}:${mistake}`,
      boxBefore: 1,
      boxAfter: 1,
      dueAfter: reviewedAt,
      reviewedAt,
    });
  }

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      saved: await import("@/server/repositories/saved-senses"),
      bank: await import("@/server/learning/bank"),
      home: await import("@/server/learning/home"),
      review: await import("@/server/learning/review"),
      reasons: await import("@/learning/selection"),
    };
    const { db, schema } = mod;
    await db
      .insert(schema.users)
      .values(USERS.map((id) => ({ id, name: "Home", email: `${id}@lexora.test` })));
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
      headword: `home-${run}`,
      normalized: `home-${run}`,
      status: "published",
      sourceId,
      authoredBy: "test",
    });
    await db.insert(schema.senses).values(
      KEYS.map((key, position) => ({
        id: sense(key),
        itemId,
        position,
        label: key,
        definition: `Definition ${key}.`,
        partOfSpeech: "adjective" as const,
        cefr: "B2" as const,
        registers: ["neutral" as const],
        skills: ["writing" as const],
        ieltsRelevance: "core" as const,
        ieltsTasks: ["writing-2" as const],
        bestWhen: `Best when ${key}.`,
        // As the importer stores it (test/practice-material.integration.test.ts checks that).
        hasExercise: key !== "bare",
      })),
    );
    // Every sense but "bare" has one authored mistake, so it has an exercise.
    await db.insert(schema.mistakes).values(
      KEYS.filter((key) => key !== "bare").map((key) => ({
        id: `${sense(key)}:m`,
        senseId: sense(key),
        wrong: `wrong ${key}`,
        wrongNormalized: `wrong ${key}`,
        right: `right ${key}`,
        explanation: `Explanation ${key}.`,
        type: "grammar" as const,
        position: 0,
      })),
    );
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db.delete(schema.users).where(inArray(schema.users.id, USERS));
    await db.delete(schema.mistakes).where(inArray(schema.mistakes.senseId, KEYS.map(sense)));
    await db.delete(schema.senses).where(eq(schema.senses.itemId, itemId));
    await db.delete(schema.languageItems).where(eq(schema.languageItems.id, itemId));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
  });

  it("has nothing to show a learner who has saved nothing", async () => {
    expect(await mod.home.loadHome(carol, NOW)).toEqual({
      kind: "empty",
      unfinished: null,
    });
  });

  it("shows the learner's own counts, latest saves and recurring mistakes", async () => {
    await save(alice, "a", at(-30), { box: 4, dueAt: at(9) }); // known
    await save(alice, "b", at(-20), { box: 2, dueAt: at(-1) }); // due
    await save(alice, "c", at(-10)); // new, no card
    await save(alice, "bare", at(-5), { box: 1, dueAt: at(2) }); // learning, no exercise
    await save(alice, "d", at(-2), { box: 1, dueAt: at(1) }); // learning
    // Recurring: "a" twice (latest at -2), "b" twice (latest at -1); "d" only once.
    await missed(alice, "a", at(-6));
    await missed(alice, "a", at(-2));
    await missed(alice, "b", at(-4));
    await missed(alice, "b", at(-1));
    await missed(alice, "d", at(-1));

    const home = await mod.home.loadHome(alice, NOW);
    expect(home.kind).toBe("learner");
    if (home.kind !== "learner") return;

    // The bank line is the bank's own chips: a due sense also counts under its stage, so "b"
    // (learning, due) is both learning and due, as the bank's filters count it.
    const { filters } = (await mod.bank.loadBankPage(alice, 1, NOW)).counts;
    expect(filters.all).toBe(await mod.saved.countSavedSenses(alice));
    expect(home.bank).toEqual([
      { filter: "all", count: filters.all, label: "saved", href: "/bank" },
      {
        filter: "learning",
        count: filters.learning,
        label: "learning",
        href: "/bank?show=learning",
      },
      { filter: "known", count: filters.known, label: "known", href: "/bank?show=known" },
      { filter: "due", count: filters.due, label: "due", href: "/bank?show=due" },
    ]);
    expect(home.bank.map((link) => link.count)).toEqual([5, 3, 1, 2]);
    // Each link's filtered view lists that many senses.
    for (const link of home.bank) {
      const page = await mod.bank.loadBankPage(alice, 1, NOW, undefined, link.filter);
      expect(page.rows, link.filter).toHaveLength(link.count);
    }

    // Ready: "b" (due, missed twice in a row) and "c" (new), in Practice's order and words.
    expect(home.ready).toEqual({
      kind: "session",
      count: 2,
      atLeast: false,
      reasons: [
        { text: "Missed the last 2 times.", count: 1 },
        { text: "Not practised yet.", count: 1 },
      ],
    });

    expect(home.recent.map((r) => [r.senseLabel, r.status])).toEqual([
      ["d", "learning"],
      ["bare", "no_exercise"],
      ["c", "new"],
      ["b", "due"],
    ]);
    expect(home.recent[0]).toEqual({
      senseId: sense("d"),
      term: `home-${run}`,
      kind: "word",
      senseLabel: "d",
      context: "Best when d.",
      href: `/language/${itemId}#sense-d`,
      status: "learning",
    });

    expect(home.mistakes).toEqual([
      {
        kind: "authored",
        wrong: "wrong b",
        right: "right b",
        why: "Explanation b.",
        times: 2,
        term: `home-${run}`,
        href: `/language/${itemId}#sense-b`,
      },
      expect.objectContaining({ wrong: "wrong a", times: 2 }),
    ]);
  });

  it("names the next review when nothing is ready", async () => {
    await save(bob, "a", at(-30), { box: 3, dueAt: at(3) });
    await save(bob, "d", at(-20), { box: 2, dueAt: at(5) });
    const home = await mod.home.loadHome(bob, NOW);
    expect(home).toMatchObject({
      kind: "learner",
      ready: { kind: "caught_up", nextReview: { due: false, days: 3 } },
    });
    // No zeros: nothing is known or due, so the line names only what there is.
    expect(home.kind === "learner" && home.bank.map((link) => link.label)).toEqual([
      "saved",
      "learning",
    ]);
    // Saved senses with authored mistakes, but none made: no mistakes shown.
    expect(home.kind === "learner" && home.mistakes).toEqual([]);
  });

  it("shows at most three mistakes, and never another learner's", async () => {
    for (const key of ["a", "b", "c", "d", "e"]) {
      await save(dave, key, at(-30), { box: 1, dueAt: at(1) });
      await missed(dave, key, at(-3));
      await missed(dave, key, at(-2));
    }
    const home = await mod.home.loadHome(dave, NOW);
    expect(home.kind === "learner" && home.mistakes.map((m) => m.wrong)).toEqual([
      "wrong a",
      "wrong b",
      "wrong c",
    ]);
    // Bob saved "a" and "d" too, and Alice made mistakes on them: Bob sees none of them.
    const bobs = await mod.home.loadHome(bob, NOW);
    expect(bobs.kind === "learner" && bobs.mistakes).toEqual([]);
  });

  it("looks past recurring mistakes it can't show, a few at a time", async () => {
    // Six recent recurring mistakes whose authored mistake is gone from the content (more than
    // one batch's worth that can't be shown), then an older one that can.
    for (const [index, key] of ["a", "b", "c", "d", "e", "f"].entries()) {
      await save(gina, key, at(-30), { box: 1, dueAt: at(1) });
      await missed(gina, key, at(-3 + index / 10), "gone");
      await missed(gina, key, at(-2 + index / 10), "gone");
    }
    await save(gina, "g", at(-30), { box: 1, dueAt: at(1) });
    await missed(gina, "g", at(-9));
    await missed(gina, "g", at(-8));
    const home = await mod.home.loadHome(gina, NOW);
    expect(home.kind === "learner" && home.mistakes).toEqual([
      expect.objectContaining({ kind: "authored", wrong: "wrong g", times: 2 }),
    ]);
  });

  describe("the session Practice opens", () => {
    /** Practice's reasons as Home groups them: each reason's words, counted, in order. */
    function grouped(reasons: Parameters<typeof mod.reasons.practiceReasonText>[0][]) {
      const groups: { text: string; count: number }[] = [];
      for (const reason of reasons) {
        const text = mod.reasons.practiceReasonText(reason);
        const group = groups.find((g) => g.text === text);
        if (group) group.count += 1;
        else groups.push({ text, count: 1 });
      }
      return groups;
    }

    it("describes the first five items of Practice's session and counts all it can offer", async () => {
      // Seven due senses with an exercise and one ("bare") without: missed, due and new mixed.
      for (const [index, key] of ["a", "b", "c"].entries()) {
        await save(erin, key, at(-40), { box: 2, dueAt: at(-10 + index) });
        await missed(erin, key, at(-12 + index));
      }
      await missed(erin, "a", at(-11.5)); // "a" is missed twice in a row
      await save(erin, "d", at(-40), { box: 4, dueAt: at(-3) }); // known and due
      for (const key of ["e", "f", "g", "bare"]) await save(erin, key, at(-8));

      const home = await mod.home.loadHome(erin, NOW);
      const practice = await mod.review.loadReviewSession(erin, NOW);
      const plan = await mod.review.loadSessionPlan(erin, NOW, { countAvailable: true });
      if (home.kind !== "learner" || practice.kind !== "session" || plan.kind !== "session") {
        throw new Error("expected a learner Home and a session");
      }

      // One plan: Practice's session is the plan's first five, in the plan's order.
      expect(practice.items.map((item) => item.senseId)).toEqual(
        plan.items.map((item) => item.entry.senseId),
      );
      expect(practice.items.map((item) => item.senseId)).toEqual(
        ["a", "b", "c", "d", "e"].map(sense),
      );
      expect(practice.more).toBe(true);
      // Home's reasons are exactly those five's, grouped in Practice's order and words.
      expect(home.ready).toEqual({
        kind: "session",
        count: 7, // "bare" has no exercise, so it isn't ready
        atLeast: false,
        reasons: grouped(practice.items.map((item) => item.reason)),
      });
      expect(home.ready.kind === "session" && home.ready.reasons).toEqual([
        { text: "Missed the last 2 times.", count: 1 },
        { text: "Missed last time.", count: 2 },
        { text: "Due for review.", count: 1 },
        { text: "Not practised yet.", count: 1 },
      ]);

      // Deterministic: the same data at the same moment gives the same Home.
      expect(await mod.home.loadHome(erin, NOW)).toEqual(home);
    });

    it("summarises fewer than five, and never what isn't due", async () => {
      await save(frank, "e", at(-3)); // new, due
      await save(frank, "bare", at(-2)); // due, but no exercise
      await save(frank, "f", at(-20), { box: 3, dueAt: at(4) }); // learning, not due
      await save(frank, "g", at(-20), { box: 5, dueAt: at(20) }); // known, not due
      await missed(frank, "f", at(-4)); // missed, but not due
      const practice = await mod.review.loadReviewSession(frank, NOW);
      expect(practice).toMatchObject({ kind: "session", more: false });
      expect(practice.kind === "session" && practice.items.map((item) => item.senseId)).toEqual([
        sense("e"),
      ]);
      expect(await mod.home.loadHome(frank, NOW)).toMatchObject({
        kind: "learner",
        ready: {
          kind: "session",
          count: 1,
          atLeast: false,
          reasons: [{ text: "Not practised yet.", count: 1 }],
        },
      });
    });

    it("is caught up when nothing due has an exercise, as Practice is", async () => {
      await mod.db.delete(mod.schema.savedSenses).where(eq(mod.schema.savedSenses.userId, frank));
      await save(frank, "bare", at(-2)); // the only due sense, and it has no exercise
      await save(frank, "a", at(-20), { box: 2, dueAt: at(2) }); // learning, back in two days
      expect(await mod.review.loadReviewSession(frank, NOW)).toEqual({
        kind: "caught_up",
        nextReview: { due: false, days: 2 },
      });
      const home = await mod.home.loadHome(frank, NOW);
      expect(home).toMatchObject({
        kind: "learner",
        ready: { kind: "caught_up", nextReview: { due: false, days: 2 } },
      });
      // The bank's Due chip still counts "bare": due isn't the same as offerable.
      expect(home.kind === "learner" && home.bank.find((l) => l.filter === "due")?.count).toBe(1);
    });

    it("counts what it can offer beyond the senses a session considers", async () => {
      // Eleven new senses with an exercise and one without, all due: a session considers the
      // first ten; the count covers every one of them that has an exercise.
      const keys = ["a", "b", "c", "d", "e", "bare", "f", "g", "h", "i", "j", "k"];
      for (const [index, key] of keys.entries()) await save(hana, key, at(-20 + index));
      const plan = await mod.review.loadSessionPlan(hana, NOW, { countAvailable: true });
      expect(plan).toMatchObject({ kind: "session", more: true });
      expect(plan.kind === "session" && plan.available).toEqual({ count: 11, atLeast: false });
      expect(await mod.home.loadHome(hana, NOW)).toMatchObject({
        kind: "learner",
        ready: { kind: "session", count: 11, atLeast: false },
      });
      // Practice's session is unchanged by counting: the first five it would open anyway.
      const practice = await mod.review.loadReviewSession(hana, NOW);
      expect(practice.kind === "session" && practice.items.map((item) => item.senseId)).toEqual(
        ["a", "b", "c", "d", "e"].map(sense),
      );
    });

    it("is the same before an import has stored whether senses have an exercise", async () => {
      const { db, schema } = mod;
      const flagged = [await mod.home.loadHome(erin, NOW), await mod.home.loadHome(hana, NOW)];
      await db
        .update(schema.senses)
        .set({ hasExercise: null })
        .where(eq(schema.senses.itemId, itemId));
      try {
        // Read from the material instead: the same count, reasons and statuses ("bare" included).
        expect([await mod.home.loadHome(erin, NOW), await mod.home.loadHome(hana, NOW)]).toEqual(
          flagged,
        );
      } finally {
        await db
          .update(schema.senses)
          .set({ hasExercise: true })
          .where(eq(schema.senses.itemId, itemId));
        await db
          .update(schema.senses)
          .set({ hasExercise: false })
          .where(eq(schema.senses.id, sense("bare")));
      }
    });

    it("reads a fixed number of statements, whatever the bank's size", async () => {
      const client = mod.db.$client as unknown as {
        options: { debug?: (connection: number, query: string) => void };
      };
      const counted = async (userId: string) => {
        const statements: string[] = [];
        client.options.debug = (_connection, query) => statements.push(query);
        try {
          await mod.home.loadHome(userId, NOW);
          return statements.length;
        } finally {
          delete client.options.debug;
        }
      };
      // Something due: counts, saves and mistakes (3); the plan: the due queue (which carries
      // each sense's exercise flag, so counting reads nothing more), the learning state and the
      // session's practice material (2 + 4); then what names the first mistakes (1). The latest
      // saves' statuses come from the same flag: no material read for them. Always two more, of
      // one row each, for the unfinished attempt (P12.7).
      expect(await counted(erin)).toBe(3 + 6 + 1 + 2);
      expect(await counted(alice)).toBe(3 + 6 + 1 + 2);
      expect(await counted(hana)).toBe(3 + 6 + 2);
      // Nothing due: the plan reads the due queue, the saved count, the next review and its
      // material instead (1 + 1 + 1 + 4); no mistakes, so nothing more.
      expect(await counted(bob)).toBe(3 + 7 + 2);
    });
  });
});
