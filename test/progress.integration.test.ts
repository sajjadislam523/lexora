import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Progress against PostgreSQL (P12.1–P12.3, P12.5, P12.8): every number and event is counted from
 * the learner's own records, and never from another learner's, who does the same things here on the
 * same content. Throwaway rows with unique IDs, removed afterwards. Skipped without a database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const NOW = new Date("2026-11-20T12:00:00.000Z");
const at = (days: number, minutes = 0) => new Date(NOW.getTime() + days * DAY + minutes * MINUTE);

describe.skipIf(!hasDatabase)("progress (PostgreSQL)", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    repo: typeof import("@/server/repositories/progress");
    progress: typeof import("@/server/learning/progress");
    bank: typeof import("@/server/learning/bank");
    home: typeof import("@/server/learning/home");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const itemId = `it-progress-${run}`;
  const senseIds = ["a", "b", "c"].map((key) => `${itemId}.${key}`);
  const prompts = { task_1: `it-p1-${run}`, task_2: `it-p2-${run}` } as const;
  const questions = { part_1: `it-q1-${run}`, part_2: `it-q2-${run}` } as const;
  const passageId = `it-r1-${run}`;
  const learner = `it-progress-a-${run}`;
  const other = `it-progress-b-${run}`;
  const fresh = `it-progress-c-${run}`;
  let number = 0;

  async function answer(userId: string, when: Date, outcome: "correct" | "incorrect") {
    await mod.db.insert(mod.schema.reviewLog).values({
      userId,
      cardId: randomUUID(),
      senseId: senseIds[0]!,
      reviewNumber: ++number,
      exerciseId: "term:x",
      exerciseType: "term",
      outcome,
      answerMatch: outcome === "correct" ? "expected" : "unrecognised",
      answer: `typed ${number}`,
      expected: "right",
      boxBefore: 1,
      boxAfter: 1,
      dueAfter: when,
      reviewedAt: when,
    });
  }
  async function write(
    userId: string,
    task: keyof typeof prompts,
    startedAt: Date,
    more: { title?: string; completedAt?: Date } = {},
  ) {
    const [row] = await mod.db
      .insert(mod.schema.writingAttempts)
      .values({
        userId,
        promptId: prompts[task],
        startedAt,
        createdAt: startedAt,
        updatedAt: more.completedAt ?? startedAt,
        ...more,
        status: more.completedAt ? "completed" : "draft",
      })
      .returning({ id: mod.schema.writingAttempts.id });
    return row!.id;
  }
  const writingRatings = (band: number) => ({
    taskAchievementResponse: band,
    coherenceCohesion: band,
    lexicalResource: band + 1,
    grammarAccuracy: band,
  });
  const assess = (userId: string, attemptId: string, band: number, createdAt: Date) =>
    mod.db
      .insert(mod.schema.writingAssessments)
      .values({ userId, attemptId, ...writingRatings(band), notes: "private", createdAt });
  const speakingRatings = (band: number) => ({
    fluencyRating: band,
    vocabularyRating: band,
    grammarRating: band,
    pronunciationRating: band + 1,
  });
  async function speak(
    userId: string,
    part: keyof typeof questions,
    createdAt: Date,
    band: number | null,
    recorded = false,
  ) {
    const [row] = await mod.db
      .insert(mod.schema.speakingAttempts)
      .values({
        userId,
        questionId: questions[part],
        createdAt,
        updatedAt: createdAt,
        ...(band === null ? {} : speakingRatings(band)),
        ...(recorded
          ? { durationSeconds: 60, audioStorageType: "indexeddb", audioStorageKey: randomUUID() }
          : {}),
      })
      .returning({ id: mod.schema.speakingAttempts.id });
    return row!.id;
  }

  /** An attempt on the test passage; with `correct`, checked an hour after it was started. */
  async function read(userId: string, startedAt: Date, correct: number | null = null) {
    const checkedAt = correct === null ? null : new Date(startedAt.getTime() + 60 * MINUTE);
    const [row] = await mod.db
      .insert(mod.schema.readingAttempts)
      .values({
        userId,
        passageId,
        startedAt,
        updatedAt: checkedAt ?? startedAt,
        answers: { a: "private" },
        ...(checkedAt ? { checkedAt, correctCount: correct, questionCount: 13, marks: [] } : {}),
      })
      .returning({ id: mod.schema.readingAttempts.id });
    return row!.id;
  }

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      repo: await import("@/server/repositories/progress"),
      progress: await import("@/server/learning/progress"),
      bank: await import("@/server/learning/bank"),
      home: await import("@/server/learning/home"),
    };
    const { db, schema } = mod;
    await db.insert(schema.users).values(
      [learner, other, fresh].map((id) => ({
        id,
        name: "Progress",
        email: `${id}@lexora.test`,
      })),
    );
    await db.insert(schema.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    const authored = { status: "published" as const, sourceId, authoredBy: "test" };
    await db.insert(schema.languageItems).values({
      id: itemId,
      slug: itemId,
      kind: "word",
      headword: `progress-${run}`,
      normalized: `progress-${run}`,
      ...authored,
    });
    await db.insert(schema.senses).values(
      senseIds.map((id, position) => ({
        id,
        itemId,
        position,
        label: id,
        definition: "Definition.",
        partOfSpeech: "adjective" as const,
        cefr: "B2" as const,
        registers: ["neutral" as const],
        skills: ["writing" as const],
        ieltsRelevance: "core" as const,
        ieltsTasks: ["writing-2" as const],
        bestWhen: "Best when.",
      })),
    );
    await db.insert(schema.writingPrompts).values(
      (["task_1", "task_2"] as const).map((taskType) => ({
        id: prompts[taskType],
        taskType,
        title: `Prompt ${taskType}`,
        prompt: "Prompt",
        instructions: "Instructions",
        topic: "work" as const,
        difficulty: "intermediate" as const,
        minimumWords: 150,
        suggestedMinutes: 20,
        ...(taskType === "task_1"
          ? {
              visual: { kind: "table", title: "Table", columns: ["A"], rows: [] },
            }
          : {}),
        ...authored,
      })) as unknown as (typeof schema.writingPrompts.$inferInsert)[],
    );
    await db.insert(schema.speakingQuestions).values(
      (["part_1", "part_2"] as const).map((part) => ({
        id: questions[part],
        part,
        topic: "work" as const,
        difficulty: "intermediate" as const,
        question: `Question ${part}`,
        cueCardPoints: part === "part_2" ? ["one", "two", "three"] : null,
        followUpQuestions: [],
        preparationSeconds: part === "part_2" ? 60 : 0,
        speakingSeconds: 60,
        ...authored,
      })),
    );
    await db.insert(schema.readingPassages).values({
      id: passageId,
      title: "The harbour",
      summary: "Summary.",
      topic: "work",
      difficulty: "intermediate",
      paragraphs: ["Text."],
      questionGroups: [
        {
          type: "true_false_not_given",
          questions: ["a", "b"].map((id) => ({
            id,
            statement: "Statement.",
            answer: "true" as const,
            evidence: "Text.",
            reason: "private",
          })),
        },
      ],
      suggestedMinutes: 20,
      ...authored,
    });
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db.delete(schema.users).where(inArray(schema.users.id, [learner, other, fresh]));
    await db.delete(schema.readingPassages).where(eq(schema.readingPassages.id, passageId));
    await db
      .delete(schema.speakingQuestions)
      .where(inArray(schema.speakingQuestions.id, Object.values(questions)));
    await db
      .delete(schema.writingPrompts)
      .where(inArray(schema.writingPrompts.id, Object.values(prompts)));
    await db.delete(schema.senses).where(eq(schema.senses.itemId, itemId));
    await db.delete(schema.languageItems).where(eq(schema.languageItems.id, itemId));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  /** What the learner did. The other learner does more, at the same times. */
  let ids: Record<"report" | "essay" | "later" | "first" | "card" | "weak" | "strong", string>;
  beforeAll(async () => {
    const { db, schema } = mod;
    // Two sittings of saves: two an hour apart on day -20, one on day -3.
    await db.insert(schema.savedSenses).values([
      { userId: learner, senseId: senseIds[0]!, savedAt: at(-20) },
      { userId: learner, senseId: senseIds[1]!, savedAt: at(-20, 10) },
      { userId: learner, senseId: senseIds[2]!, savedAt: at(-3) },
      { userId: other, senseId: senseIds[0]!, savedAt: at(-1) },
    ]);
    // Reviews: three in one sitting, one 31 minutes later, one long ago.
    await answer(learner, at(-2), "correct");
    await answer(learner, at(-2, 5), "incorrect");
    await answer(learner, at(-2, 34), "correct");
    await answer(learner, at(-2, 65), "correct");
    await answer(learner, at(-40), "incorrect");
    for (let i = 0; i < 4; i++) await answer(other, at(-2, i), "incorrect");

    const report = await write(learner, "task_1", at(-10), { completedAt: at(-9) });
    const essay = await write(learner, "task_2", at(-8), { title: "My essay" });
    const later = await write(learner, "task_2", at(-35));
    await assess(learner, essay, 5, at(-7));
    await assess(learner, report, 4, at(-6));
    await assess(learner, later, 6, at(-5));
    const theirs = await write(other, "task_2", at(-1), { completedAt: at(-1, 5) });
    await assess(other, theirs, 8, at(-5, -1));

    const first = await speak(learner, "part_1", at(-4), 5, true);
    await speak(learner, "part_1", at(-3, 1), null);
    const card = await speak(learner, "part_2", at(-1), 6);
    await speak(other, "part_2", at(-2), 8, true);
    const weak = await read(learner, at(-31), 6);
    const strong = await read(learner, at(-12), 11);
    await read(learner, at(-15));
    await read(other, at(-12), 13);
    ids = { report, essay, later, first, card, weak, strong };
  });

  it("counts recent practice in the last 28 days only", async () => {
    expect(await mod.repo.recentPractice(learner, NOW)).toEqual({
      reviews: 4,
      writing: 2,
      speaking: 3,
      reading: 2,
    });
    expect(await mod.repo.recentPractice(other, NOW)).toEqual({
      reviews: 4,
      writing: 1,
      speaking: 1,
      reading: 1,
    });
  });

  it("groups review answers into seven-day periods", async () => {
    expect(await mod.repo.reviewWeeks(learner, NOW, 8)).toEqual([
      { weeksAgo: 5, answers: 1, correct: 0 },
      { weeksAgo: 0, answers: 4, correct: 3 },
    ]);
    expect(await mod.repo.reviewWeeks(learner, NOW, 5)).toHaveLength(1);
  });

  it("counts Writing by task, and lists assessments with the one before on the same task", async () => {
    expect(await mod.repo.writingByTask(learner)).toEqual([
      { taskType: "task_1", attempts: 1, completed: 1 },
      { taskType: "task_2", attempts: 2, completed: 0 },
    ]);
    const history = await mod.repo.writingAssessmentHistory(learner, 5);
    expect(history).toEqual([
      {
        id: expect.any(String),
        attemptId: ids.later,
        taskType: "task_2",
        title: "Prompt task_2",
        ratings: writingRatings(6),
        previous: writingRatings(5),
        createdAt: at(-5),
      },
      expect.objectContaining({ attemptId: ids.report, previous: null }),
      expect.objectContaining({ attemptId: ids.essay, title: "My essay", previous: null }),
    ]);
    // A short list still knows what came before.
    expect(await mod.repo.writingAssessmentHistory(learner, 1)).toEqual([history[0]]);
  });

  it("counts Speaking by part, and lists rated attempts with the one before", async () => {
    expect(await mod.repo.speakingByPart(learner)).toEqual([
      { part: "part_1", attempts: 2, recorded: 1 },
      { part: "part_2", attempts: 1, recorded: 0 },
    ]);
    expect(await mod.repo.speakingAssessmentHistory(learner, 5)).toEqual([
      {
        attemptId: ids.card,
        part: "part_2",
        question: "Question part_2",
        ratings: speakingRatings(6),
        previous: speakingRatings(5),
        createdAt: at(-1),
      },
      expect.objectContaining({ attemptId: ids.first, previous: null }),
    ]);
  });

  it("counts Reading attempts, and lists the checked ones with their scores", async () => {
    expect(await mod.repo.readingCounts(learner)).toEqual({ attempts: 3, checked: 2 });
    expect(await mod.repo.readingCounts(fresh)).toEqual({ attempts: 0, checked: 0 });
    const results = await mod.repo.readingResults(learner, 5);
    expect(results).toEqual([
      {
        attemptId: ids.strong,
        sitting: false,
        title: "The harbour",
        correctCount: 11,
        correctInTime: null,
        questionCount: 13,
        elapsedSeconds: 0,
        checkedAt: at(-12, 60),
      },
      expect.objectContaining({ attemptId: ids.weak, correctCount: 6 }),
    ]);
    expect(await mod.repo.readingResults(learner, 1)).toEqual([results[0]]);
  });

  it("is there for a learner who has only read", async () => {
    const attemptId = await read(fresh, at(-1));
    expect(await mod.progress.loadProgress(fresh, NOW)).toMatchObject({
      recent: { reading: 1 },
      reading: { counts: { attempts: 1, checked: 0 }, results: [] },
      activity: [{ kind: "reading_started", attemptId }],
    });
    await mod.db
      .delete(mod.schema.readingAttempts)
      .where(eq(mod.schema.readingAttempts.id, attemptId));
  });

  it("lists what the learner did, newest first, with sittings as one event", async () => {
    const events = await mod.repo.recentActivity(learner, 50);
    expect(events.map(({ kind, at: when }) => [kind, when.toISOString()])).toEqual(
      [
        ["speaking_saved", at(-1)],
        ["reviewed", at(-2, 65)],
        ["reviewed", at(-2, 34)],
        ["speaking_saved", at(-3, 1)],
        ["saved", at(-3)],
        ["speaking_saved", at(-4)],
        ["writing_assessed", at(-5)],
        ["writing_assessed", at(-6)],
        ["writing_assessed", at(-7)],
        ["writing_started", at(-8)],
        ["writing_finished", at(-9)],
        ["writing_started", at(-10)],
        ["reading_checked", at(-12, 60)],
        ["reading_started", at(-12)],
        ["reading_started", at(-15)],
        ["saved", at(-20, 10)],
        ["reading_checked", at(-31, 60)],
        ["reading_started", at(-31)],
        ["writing_started", at(-35)],
        ["reviewed", at(-40)],
      ].map(([kind, when]) => [kind, (when as Date).toISOString()]),
    );
    expect(events[2]).toMatchObject({ answers: 3, correct: 2 });
    expect(events[15]).toMatchObject({ meanings: 2, latest: `progress-${run}` });
    expect(events[9]).toMatchObject({ attemptId: ids.essay, title: "My essay" });
    // A short list is the start of the long one.
    expect(await mod.repo.recentActivity(learner, 4)).toEqual(events.slice(0, 4));
  });

  it("puts the page together, with the bank's own counts", async () => {
    const progress = await mod.progress.loadProgress(learner, NOW);
    const { filters } = (await mod.bank.loadBankPage(learner, 1, NOW)).counts;
    expect(progress?.bank?.[0]).toMatchObject({ count: filters.all, label: "saved" });
    expect(progress).toMatchObject({ trend: null, mistakes: [] });
    expect(progress?.activity).toHaveLength(12);
  });

  it("has nothing for a learner who has done nothing", async () => {
    expect(await mod.progress.loadProgress(fresh, NOW)).toBeNull();
  });

  it("offers the latest unfinished attempt of the last 14 days, and only that", async () => {
    const latest = (userId: string, days = 0) => mod.repo.latestUnfinishedAttempt(userId, at(days));
    // The unrated Speaking answer (day -3) is later than the unfinished essay (day -8).
    expect(await latest(learner)).toMatchObject({
      lab: "speaking",
      title: "Question part_1",
      updatedAt: at(-3, 1),
    });
    // Everything the other learner did is finished, rated or checked.
    expect(await latest(other)).toBeNull();
    expect(await latest(fresh)).toBeNull();

    // A newer draft comes first; a finished one never does.
    const user = fresh;
    const old = await write(user, "task_1", at(-20));
    expect(await latest(user)).toBeNull();
    expect(await latest(user, -7)).toMatchObject({ lab: "writing", attemptId: old });
    const draft = await write(user, "task_2", at(-2), { title: "Mine" });
    await write(user, "task_2", at(-1), { completedAt: at(-1, 5) });
    expect(await latest(user)).toEqual({
      lab: "writing",
      attemptId: draft,
      title: "Mine",
      updatedAt: at(-2),
    });
    // A Reading attempt is unfinished until it is checked, and gone once it is deleted.
    const { home } = mod;
    const passage = await read(user, at(-1, 30));
    expect(await latest(user)).toEqual({
      lab: "reading",
      attemptId: passage,
      sitting: false,
      title: "The harbour",
      updatedAt: at(-1, 30),
      answered: 1,
      questions: 2,
    });
    expect(await home.loadHome(user, NOW)).toMatchObject({ unfinished: { attemptId: passage } });
    await read(user, at(-1), 13);
    expect(await latest(user)).toMatchObject({ attemptId: passage });
    await mod.db
      .delete(mod.schema.readingAttempts)
      .where(eq(mod.schema.readingAttempts.id, passage));
    expect(await home.loadHome(user, NOW)).toMatchObject({
      kind: "empty",
      unfinished: { attemptId: draft },
    });
    expect(await home.loadHome(learner, NOW)).toMatchObject({
      kind: "learner",
      unfinished: { lab: "speaking" },
    });
    expect(await home.loadHome(other, NOW)).toMatchObject({ kind: "learner", unfinished: null });
  });

  it("never shows one learner's work to another", async () => {
    const mine = await mod.progress.loadProgress(learner, NOW);
    const theirs = await mod.progress.loadProgress(other, NOW);
    const attempts = (progress: typeof mine) => [
      ...progress!.writing.assessments.map((entry) => entry.attemptId),
      ...progress!.speaking.assessments.map((entry) => entry.attemptId),
      ...progress!.reading.results.map((entry) => entry.attemptId),
      ...progress!.activity.flatMap((event) => ("attemptId" in event ? [event.attemptId] : [])),
    ];
    expect(attempts(theirs).filter((id) => attempts(mine).includes(id))).toEqual([]);
    expect(theirs).toMatchObject({
      writing: {
        tasks: [{ taskType: "task_2", attempts: 1, completed: 1 }],
        // Not "previous" from the first learner's assessment on the same prompt.
        assessments: [{ previous: null }],
      },
      speaking: {
        parts: [{ part: "part_2", attempts: 1, recorded: 1 }],
        assessments: [{ previous: null }],
      },
    });
    expect(theirs!.reading).toMatchObject({
      counts: { attempts: 1, checked: 1 },
      results: [{ correctCount: 13 }],
    });
    expect(theirs!.activity).toHaveLength(8);
    expect(JSON.stringify([mine, theirs])).not.toContain("private");
  });
});
