import { randomUUID } from "node:crypto";

import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Writing attempts against PostgreSQL: each learner reaches only their own attempts and
 * assessments, a refused save changes nothing, and starting an attempt follows prompt visibility.
 * Uses throwaway rows with unique IDs and removes them afterwards. Skipped when no database is
 * configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Writing attempts", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    repo: typeof import("@/server/repositories/writing-attempts");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const published = `it-task-2-${run}-published`;
  const draftPrompt = `it-task-2-${run}-draft`;
  const retired = `it-task-2-${run}-retired`;
  const learner = `it-user-${run}`;
  const other = `it-other-${run}`;
  // Their own learners, so the attempts they need don't change what the lists above them hold.
  const returning = `it-returning-${run}`;
  const neighbour = `it-neighbour-${run}`;
  const comparing = `it-comparing-${run}`;
  const ratings = {
    taskAchievementResponse: 6,
    coherenceCohesion: 7,
    lexicalResource: 6,
    grammarAccuracy: 7,
  };

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      repo: await import("@/server/repositories/writing-attempts"),
    };
    const { db, schema } = mod;
    await db.insert(schema.users).values(
      [learner, other, returning, neighbour, comparing].map((id) => ({
        id,
        name: "Writer",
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
    await db.insert(schema.writingPrompts).values(
      [
        { id: published, status: "published" as const },
        { id: draftPrompt, status: "draft" as const },
        { id: retired, status: "retired" as const },
      ].map(({ id, status }) => ({
        id,
        taskType: "task_2" as const,
        title: `Prompt ${id}`,
        prompt: "Prompt",
        instructions: "Instructions",
        topic: "work" as const,
        difficulty: "intermediate" as const,
        minimumWords: 250,
        suggestedMinutes: 40,
        status,
        sourceId,
        authoredBy: "test",
      })),
    );
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db
      .delete(schema.users)
      .where(inArray(schema.users.id, [learner, other, returning, neighbour, comparing]));
    await db
      .delete(schema.writingPrompts)
      .where(inArray(schema.writingPrompts.id, [published, draftPrompt, retired]));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  /** The stored row, read directly, so "unchanged" doesn't depend on the repository. */
  async function row(id: string) {
    const { db, schema } = mod;
    const [stored] = await db
      .select()
      .from(schema.writingAttempts)
      .where(eq(schema.writingAttempts.id, id));
    return stored!;
  }

  async function countFor(userId: string) {
    const { db, schema } = mod;
    const rows = await db
      .select({ id: schema.writingAttempts.id })
      .from(schema.writingAttempts)
      .where(eq(schema.writingAttempts.userId, userId));
    return rows.length;
  }

  function start(userId = learner, promptId = published) {
    return mod.repo.createWritingAttempt(
      userId,
      { promptId, title: "My essay" },
      { includeDrafts: false },
    );
  }

  describe("starting an attempt", () => {
    it("starts an empty draft on a published prompt", async () => {
      const attempt = await start();
      expect(attempt).toMatchObject({
        userId: learner,
        promptId: published,
        title: "My essay",
        revision: 0,
        status: "draft",
        draft: "",
        completedAt: null,
      });
    });

    it.each([
      ["an unknown prompt", "missing", false],
      ["a retired prompt", "retired", false],
      ["a retired prompt, even in draft preview", "retired", true],
      ["a draft prompt outside draft preview", "draft", false],
    ] as const)("refuses %s", async (_, which, includeDrafts) => {
      const promptId =
        which === "missing"
          ? `it-task-2-${run}-missing`
          : which === "retired"
            ? retired
            : draftPrompt;
      const before = await countFor(learner);
      expect(
        await mod.repo.createWritingAttempt(learner, { promptId }, { includeDrafts }),
      ).toBeNull();
      expect(await countFor(learner)).toBe(before);
    });

    it("starts an attempt on a draft prompt in draft preview", async () => {
      const attempt = await mod.repo.createWritingAttempt(
        learner,
        { promptId: draftPrompt },
        { includeDrafts: true },
      );
      expect(attempt).toMatchObject({ promptId: draftPrompt, title: null });
    });
  });

  describe("reading and listing", () => {
    it("reads the learner's own attempt and nobody else's", async () => {
      const attempt = (await start())!;
      expect(await mod.repo.getWritingAttempt(learner, attempt.id)).toEqual(attempt);
      expect(await mod.repo.getWritingAttempt(other, attempt.id)).toBeNull();
    });

    it.each([randomUUID(), "not-a-uuid", ""])("reads %j as not found", async (id) => {
      expect(await mod.repo.getWritingAttempt(learner, id)).toBeNull();
    });

    it("opens an attempt with its prompt, whatever became of the prompt since", async () => {
      const { db, schema } = mod;
      const inserted = await db
        .insert(schema.writingAttempts)
        .values(
          [published, draftPrompt, retired].map((promptId) => ({ userId: learner, promptId })),
        )
        .returning();
      expect(inserted).toHaveLength(3);
      for (const { userId, ...attempt } of inserted) {
        const found = await mod.repo.getWritingAttemptWithPrompt(userId, attempt.id);
        // Everything but the owner's ID, and the prompt without its source or review.
        expect(found).toEqual({
          attempt,
          prompt: {
            id: attempt.promptId,
            taskType: "task_2",
            essayType: null,
            title: `Prompt ${attempt.promptId}`,
            topic: "work",
            difficulty: "intermediate",
            minimumWords: 250,
            suggestedMinutes: 40,
            status: attempt.promptId.split("-").at(-1),
            prompt: "Prompt",
            instructions: "Instructions",
            visual: null,
          },
        });
        expect(await mod.repo.getWritingAttemptWithPrompt(other, attempt.id)).toBeNull();
      }
    });

    it.each([randomUUID(), "not-a-uuid", ""])("opens nothing for %j", async (id) => {
      expect(await mod.repo.getWritingAttemptWithPrompt(learner, id)).toBeNull();
    });

    it("lists the learner's attempts newest first, without draft text", async () => {
      const { db, schema } = mod;
      const older = (await start())!;
      const newer = (await start())!;
      await db
        .update(schema.writingAttempts)
        .set({ updatedAt: new Date(Date.now() - 60_000) })
        .where(eq(schema.writingAttempts.id, older.id));

      const list = await mod.repo.listWritingAttempts(learner);
      const ids = list.map((attempt) => attempt.id);
      expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
      expect(list.every((attempt) => !("draft" in attempt) && !("userId" in attempt))).toBe(true);
      expect(list.find((attempt) => attempt.id === newer.id)).toMatchObject({
        taskType: "task_2",
        promptTitle: `Prompt ${published}`,
      });
      expect(await mod.repo.listWritingAttempts(learner, { limit: 1 })).toHaveLength(1);
      expect(await mod.repo.listWritingAttempts(learner, { limit: 2, offset: 1 })).toEqual(
        list.slice(1, 3),
      );
      expect(await mod.repo.countWritingAttempts(learner)).toBe(list.length);
    });

    it("lists attempts whose prompt is a draft or has been retired since", async () => {
      const { db, schema } = mod;
      const inserted = await db
        .insert(schema.writingAttempts)
        .values([draftPrompt, retired].map((promptId) => ({ userId: learner, promptId })))
        .returning();
      const listed = await mod.repo.listWritingAttempts(learner);
      for (const { id, promptId } of inserted) {
        expect(listed.find((attempt) => attempt.id === id)).toMatchObject({
          promptId,
          promptTitle: `Prompt ${promptId}`,
          taskType: "task_2",
        });
      }
    });

    it("hides archived attempts from the list but still reads them", async () => {
      const { db, schema } = mod;
      const [archived] = await db
        .insert(schema.writingAttempts)
        .values({ userId: learner, promptId: published, status: "archived" })
        .returning();
      const ids = (await mod.repo.listWritingAttempts(learner)).map((attempt) => attempt.id);
      expect(ids).not.toContain(archived!.id);
      expect(await mod.repo.getWritingAttempt(learner, archived!.id)).not.toBeNull();
    });

    it("keeps each learner's list separate", async () => {
      const own = (await start(other))!;
      const otherIds = (await mod.repo.listWritingAttempts(other)).map((attempt) => attempt.id);
      expect(otherIds).toEqual([own.id]);
      const learnerIds = (await mod.repo.listWritingAttempts(learner)).map((a) => a.id);
      expect(learnerIds).not.toContain(own.id);
    });
  });

  describe("finding the attempt to continue", () => {
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);

    it("finds the latest unfinished one on the prompt, and only the learner's own", async () => {
      const { db, schema } = mod;
      const updatedAt = hoursAgo(2);
      const mine = { userId: returning, promptId: published };
      // First in, so that without an order it would come back first.
      await db
        .insert(schema.writingAttempts)
        .values({ ...mine, draft: "Older", wordCount: 300, updatedAt: hoursAgo(3) });
      const [latest] = await db
        .insert(schema.writingAttempts)
        .values({ ...mine, draft: "Latest", wordCount: 120, updatedAt })
        .returning();
      // Every other row it must not pick is newer.
      await db.insert(schema.writingAttempts).values([
        { ...mine, status: "completed", completedAt: hoursAgo(1), updatedAt: hoursAgo(1) },
        { ...mine, status: "archived", updatedAt: hoursAgo(1) },
        { ...mine, promptId: draftPrompt, updatedAt: hoursAgo(1) },
        { ...mine, userId: neighbour, updatedAt: hoursAgo(1) },
      ]);
      // Exactly these fields: no draft text, title or owner.
      expect(await mod.repo.getUnfinishedWritingAttempt(returning, published)).toStrictEqual({
        id: latest!.id,
        status: "draft",
        completedAt: null,
        wordCount: 120,
        updatedAt,
      });
    });

    it("finds none when the learner's are finished and only someone else's isn't", async () => {
      const { db, schema } = mod;
      const mine = { userId: returning, promptId: retired };
      await db.insert(schema.writingAttempts).values([
        { ...mine, status: "completed", completedAt: hoursAgo(1) },
        { ...mine, status: "archived" },
        { ...mine, userId: neighbour },
      ]);
      expect(await mod.repo.getUnfinishedWritingAttempt(returning, retired)).toBeNull();
    });
  });

  describe("saving a draft", () => {
    const save = (id: string, draft: string, expectedRevision: number, elapsedSeconds?: number) =>
      mod.repo.saveWritingDraft(learner, id, { draft, expectedRevision, elapsedSeconds });

    /** An attempt saved once (revision 1), then given the status. */
    async function savedAttempt(status: "draft" | "completed" | "archived") {
      const { db, schema } = mod;
      const { id } = (await start())!;
      await save(id, "Finished text", 0);
      const completedAt = status === "completed" ? new Date() : null;
      await db
        .update(schema.writingAttempts)
        .set({ status, completedAt })
        .where(eq(schema.writingAttempts.id, id));
      return id;
    }

    it("saves on the stored revision and refuses a stale one", async () => {
      const { id } = (await start())!;
      // The spaced dash isn't a word, so counting by spaces would store 4.
      const first = await save(id, "cities – and towns", 0);
      const saved = await row(id);
      expect(saved).toMatchObject({ draft: "cities – and towns", wordCount: 3, revision: 1 });
      expect(first).toEqual({ status: "saved", revision: 1, updatedAt: saved.updatedAt });
      expect(await save(id, "cities and more", 1)).toMatchObject({ status: "saved", revision: 2 });

      const before = await row(id);
      expect(await save(id, "Older text from another tab", 1)).toEqual({
        status: "stale",
        revision: 2,
      });
      expect(await row(id)).toEqual(before);
    });

    it("never lowers the recorded time, and keeps it when none is sent", async () => {
      const { id } = (await start())!;
      const times: number[] = [];
      for (const [revision, seconds] of [30, 10, undefined, 45].entries()) {
        expect(await save(id, `Text ${revision}`, revision, seconds)).toMatchObject({
          status: "saved",
        });
        times.push((await row(id)).elapsedSeconds);
      }
      expect(times).toEqual([30, 30, 30, 45]);
    });

    it("answers a repeated save as saved, and writes nothing", async () => {
      const { id } = (await start())!;
      const first = await save(id, "Its answer was lost", 0);
      const before = await row(id);
      expect(await save(id, "Its answer was lost", 0)).toEqual(first);
      expect(await row(id)).toEqual(before);
      // Only the last save: the same text from further back is an older copy.
      await save(id, "Something else", 1);
      await save(id, "Its answer was lost", 2);
      expect(await save(id, "Its answer was lost", 0)).toEqual({ status: "stale", revision: 3 });
    });

    it("answers a save and its repeat arriving together with one revision", async () => {
      const { id } = (await start())!;
      const results = await Promise.all([0, 0].map((revision) => save(id, "Sent twice", revision)));
      const { updatedAt } = await row(id);
      expect(results).toEqual([0, 0].map(() => ({ status: "saved", revision: 1, updatedAt })));
    });

    it.each(["completed", "archived"] as const)("never changes a %s attempt", async (status) => {
      const id = await savedAttempt(status);
      const before = await row(id);
      for (const [draft, revision] of [
        ["Written after finishing", 1],
        ["Written before finishing", 0],
        ["Finished text", 0], // the last save again
      ] as const) {
        expect(await save(id, draft, revision), `${draft}, ${revision}`).toEqual({
          status: "finished",
        });
      }
      expect(await row(id)).toEqual(before);
    });

    it("refuses a save that was waiting while the attempt was completed", async () => {
      const { db, schema } = mod;
      const id = await savedAttempt("draft");
      let waiting: ReturnType<typeof save>;
      await db.transaction(async (tx) => {
        await tx
          .update(schema.writingAttempts)
          .set({ status: "completed", completedAt: new Date() })
          .where(eq(schema.writingAttempts.id, id));
        // It sees a draft on the right revision, then has to wait for this transaction.
        waiting = save(id, "Too late", 1);
        await vi.waitFor(
          async () => {
            const blocked = await db.execute(sql`select 1 from pg_stat_activity
              where datname = current_database() and wait_event_type = 'Lock'
                and query like 'update "writing_attempts"%'`);
            expect(blocked).toHaveLength(1);
          },
          { timeout: 5000, interval: 20 },
        );
      });
      expect(await waiting!).toEqual({ status: "finished" });
      expect(await row(id)).toMatchObject({ draft: "Finished text", revision: 1 });
    });

    it("lets exactly one of two racing saves win", async () => {
      const attempt = (await start())!;
      const results = await Promise.all(
        ["Tab one", "Tab two"].map((draft) =>
          mod.repo.saveWritingDraft(learner, attempt.id, {
            draft,
            expectedRevision: 0,
          }),
        ),
      );
      expect(results.map((result) => result.status).sort()).toEqual(["saved", "stale"]);
      const winner = results.findIndex((result) => result.status === "saved");
      const stored = await row(attempt.id);
      expect(stored.revision).toBe(1);
      expect(stored.draft).toBe(["Tab one", "Tab two"][winner]);
    });

    it("refuses to save another learner's attempt", async () => {
      const attempt = (await start())!;
      const before = await row(attempt.id);
      const input = { draft: "Not mine", expectedRevision: before.revision };
      expect(await mod.repo.saveWritingDraft(other, attempt.id, input)).toEqual({
        status: "not_found",
      });
      expect(await row(attempt.id)).toEqual(before);
      for (const id of [randomUUID(), "not-a-uuid"]) {
        expect(await mod.repo.saveWritingDraft(learner, id, input)).toEqual({
          status: "not_found",
        });
      }
    });
  });

  describe("completing", () => {
    it("completes once and keeps the draft, revision and assessments", async () => {
      const attempt = (await start())!;
      await mod.repo.saveWritingDraft(learner, attempt.id, {
        draft: "An essay",
        expectedRevision: 0,
      });
      const assessment = await mod.repo.addWritingAssessment(learner, attempt.id, ratings);
      const completed = await mod.repo.completeWritingAttempt(learner, attempt.id, {
        elapsedSeconds: 1800,
      });
      const stored = await row(attempt.id);
      expect(stored).toMatchObject({
        status: "completed",
        elapsedSeconds: 1800,
        draft: "An essay",
        revision: 1,
      });
      expect(stored.completedAt).toBeInstanceOf(Date);
      // Everything about the attempt but its text and its owner.
      const { draft: _draft, userId: _userId, ...shown } = stored;
      expect(completed).toEqual({ status: "completed", attempt: shown });

      const again = await mod.repo.completeWritingAttempt(learner, attempt.id, {
        elapsedSeconds: 2000,
      });
      expect(again).toEqual(completed);
      expect(await row(attempt.id)).toEqual(stored);
      expect(await mod.repo.listWritingAssessments(learner, attempt.id)).toEqual([assessment]);
    });

    it("never lowers the recorded time", async () => {
      const attempt = (await start())!;
      await mod.repo.saveWritingDraft(learner, attempt.id, {
        draft: "An essay",
        elapsedSeconds: 900,
        expectedRevision: 0,
      });
      expect(
        await mod.repo.completeWritingAttempt(learner, attempt.id, { elapsedSeconds: 30 }),
      ).toMatchObject({ status: "completed", attempt: { elapsedSeconds: 900 } });
    });

    it("refuses an archived attempt and changes nothing", async () => {
      const { db, schema } = mod;
      const attempt = (await start())!;
      await db
        .update(schema.writingAttempts)
        .set({ status: "archived" })
        .where(eq(schema.writingAttempts.id, attempt.id));
      const before = await row(attempt.id);
      expect(
        await mod.repo.completeWritingAttempt(learner, attempt.id, { elapsedSeconds: 60 }),
      ).toEqual({ status: "finished" });
      expect(await row(attempt.id)).toEqual(before);
    });

    it("refuses to complete another learner's attempt", async () => {
      const attempt = (await start())!;
      const before = await row(attempt.id);
      expect(
        await mod.repo.completeWritingAttempt(other, attempt.id, { elapsedSeconds: 60 }),
      ).toEqual({ status: "not_found" });
      expect(await row(attempt.id)).toEqual(before);
      expect(
        await mod.repo.completeWritingAttempt(learner, "not-a-uuid", { elapsedSeconds: 60 }),
      ).toEqual({ status: "not_found" });
    });
  });

  describe("self-assessments", () => {
    // The database backstop (the composite owner FK) is tested in writing-tables.integration.test.ts.
    it("keeps every assessment, newest first", async () => {
      const attempt = (await start())!;
      const first = await mod.repo.addWritingAssessment(learner, attempt.id, ratings);
      await new Promise((resolve) => setTimeout(resolve, 5));
      const second = await mod.repo.addWritingAssessment(learner, attempt.id, {
        ...ratings,
        lexicalResource: 7,
        notes: "Better range this time.",
      });
      const list = await mod.repo.listWritingAssessments(learner, attempt.id);
      expect(list.map((assessment) => assessment.id)).toEqual([second!.id, first!.id]);
      expect(list[1]).toMatchObject({ lexicalResource: 6, notes: null });
    });

    it("refuses to assess, or list the assessments of, another learner's attempt", async () => {
      const attempt = (await start())!;
      await mod.repo.addWritingAssessment(learner, attempt.id, ratings);
      expect(await mod.repo.addWritingAssessment(other, attempt.id, ratings)).toBeNull();
      expect(await mod.repo.listWritingAssessments(learner, attempt.id)).toHaveLength(1);
      expect(await mod.repo.listWritingAssessments(other, attempt.id)).toEqual([]);
      for (const id of [randomUUID(), "not-a-uuid"]) {
        expect(await mod.repo.addWritingAssessment(learner, id, ratings)).toBeNull();
        expect(await mod.repo.listWritingAssessments(learner, id)).toEqual([]);
      }
    });

    it("lists only the latest assessment of each attempt, without notes (P10.7c)", async () => {
      const twice = (await start())!;
      const once = (await start())!;
      const never = (await start())!;
      await mod.repo.addWritingAssessment(learner, twice.id, ratings);
      await new Promise((resolve) => setTimeout(resolve, 5));
      const latest = await mod.repo.addWritingAssessment(learner, twice.id, {
        ...ratings,
        grammarAccuracy: 8,
        notes: "Stays on the attempt's page.",
      });
      const onlyOne = await mod.repo.addWritingAssessment(learner, once.id, ratings);
      const mine = await mod.repo.listLatestWritingAssessments(learner, [
        twice.id,
        once.id,
        never.id,
      ]);
      // Only the attempts asked for, as the history's page has.
      expect(await mod.repo.listLatestWritingAssessments(learner, [once.id])).toHaveLength(1);
      expect(await mod.repo.listLatestWritingAssessments(learner, [])).toEqual([]);
      expect(
        mine.sort((a, b) => (a.attemptId === twice.id ? -1 : b.attemptId === twice.id ? 1 : 0)),
      ).toEqual([
        {
          attemptId: twice.id,
          ...ratings,
          grammarAccuracy: 8,
          createdAt: latest!.createdAt,
        },
        { attemptId: once.id, ...ratings, createdAt: onlyOne!.createdAt },
      ]);
      expect(Object.keys(mine[0]!)).not.toContain("notes");
    });

    it("never lists another learner's latest assessments", async () => {
      const theirs = (await start(other))!;
      await mod.repo.addWritingAssessment(other, theirs.id, ratings);
      expect(await mod.repo.listLatestWritingAssessments(learner, [theirs.id])).toEqual([]);
      expect(await mod.repo.listLatestWritingAssessments(other, [theirs.id])).toHaveLength(1);
    });
  });

  describe("comparing the answers to one prompt (Phase 24)", () => {
    it("lists only the learner's finished answers, in the order they were finished", async () => {
      const { db, schema } = mod;
      const finish = async (userId: string, draft: string, day: number) => {
        const { id } = (await start(userId))!;
        await mod.repo.saveWritingDraft(userId, id, {
          draft,
          elapsedSeconds: 60 * day,
          expectedRevision: 0,
        });
        await mod.repo.completeWritingAttempt(userId, id, { elapsedSeconds: 0 });
        await db
          .update(schema.writingAttempts)
          // Started in the opposite order, which must not matter.
          .set({
            completedAt: new Date(Date.UTC(2026, 0, day)),
            startedAt: new Date(Date.UTC(2025, 0, 20 - day)),
          })
          .where(eq(schema.writingAttempts.id, id));
        return id;
      };
      const ids: string[] = [];
      for (const [index, draft] of ["One.", "One two.", "One two three.", "Four."].entries()) {
        ids.push(await finish(comparing, draft, index + 1));
      }
      const unfinished = (await start(comparing))!;
      const archived = await finish(comparing, "Hidden.", 9);
      await db
        .update(schema.writingAttempts)
        .set({ status: "archived" })
        .where(eq(schema.writingAttempts.id, archived));
      const theirs = await finish(neighbour, "Not yours.", 3);

      const list = async (attemptId: string, limit: number, userId = comparing) => {
        const { answers, total } = await mod.repo.listFinishedAnswersToPrompt(
          userId,
          published,
          attemptId,
          limit,
        );
        return {
          total,
          answers: answers.map(({ id, number, previousDraft }) => [number, id, previousDraft]),
        };
      };
      const answer = (number: number, previousDraft: string | null = null) => [
        number,
        ids[number - 1],
        previousDraft,
      ];
      expect(await list(ids[3]!, 10)).toEqual({
        total: 4,
        answers: [answer(4), answer(3, "One two three."), answer(2), answer(1)],
      });
      // An old answer comes with the one before it, whose text only it gets.
      expect(await list(ids[1]!, 1)).toEqual({
        total: 4,
        answers: [answer(4), answer(2), answer(1, "One.")],
      });
      expect(await list(ids[0]!, 1)).toEqual({ total: 4, answers: [answer(4), answer(1)] });
      expect(await list(unfinished.id, 1)).toEqual({ total: 4, answers: [answer(4)] });

      const { answers } = await mod.repo.listFinishedAnswersToPrompt(
        comparing,
        published,
        ids[2]!,
        10,
      );
      expect(answers[1]).toEqual({
        id: ids[2],
        number: 3,
        wordCount: 3,
        elapsedSeconds: 180,
        completedAt: new Date(Date.UTC(2026, 0, 3)),
        previousDraft: null,
      });
      // Another learner asking for these gets only their own.
      expect(await list(ids[3]!, 10, neighbour)).toEqual({
        total: 1,
        answers: [[1, theirs, null]],
      });

      // Two finished at the same moment keep one order.
      await db
        .update(schema.writingAttempts)
        .set({ completedAt: new Date(Date.UTC(2026, 0, 9)) })
        .where(inArray(schema.writingAttempts.id, ids.slice(2)));
      const [older, newer] = ids.slice(2).sort();
      const tied = (await list(newer!, 10)).answers.slice(0, 2);
      expect(tied.map(([, id]) => id)).toEqual([newer, older]);
      expect(tied.map(([, , previousDraft]) => previousDraft)).toEqual([
        null,
        (await row(older!)).draft,
      ]);
    });
  });

  // Last: deleting must not change what the lists above them hold.
  describe("deleting (P9.9b)", () => {
    /** The attempt's assessments, read directly: the repository only reads its learner's. */
    async function assessmentsOf(attemptId: string) {
      const { db, schema } = mod;
      return db
        .select({ id: schema.writingAssessments.id })
        .from(schema.writingAssessments)
        .where(eq(schema.writingAssessments.attemptId, attemptId));
    }

    it("deletes the attempt once, with its assessments, and nothing else", async () => {
      const [first, second] = [(await start())!, (await start())!];
      await mod.repo.addWritingAssessment(learner, first.id, ratings);
      await mod.repo.addWritingAssessment(learner, first.id, ratings);
      await mod.repo.addWritingAssessment(learner, second.id, ratings);
      const secondBefore = await row(second.id);
      const kept = await assessmentsOf(second.id);

      expect(await mod.repo.deleteWritingAttempt(learner, first.id)).toBe(true);
      expect(await row(first.id)).toBeUndefined();
      expect(await assessmentsOf(first.id)).toEqual([]);
      expect(await row(second.id)).toEqual(secondBefore);
      expect(await assessmentsOf(second.id)).toEqual(kept);
      expect(await mod.repo.deleteWritingAttempt(learner, first.id)).toBe(false);

      const { db, schema } = mod;
      const prompts = await db
        .select({ id: schema.writingPrompts.id })
        .from(schema.writingPrompts)
        .where(eq(schema.writingPrompts.id, published));
      expect(prompts).toHaveLength(1);
    });

    it.each([
      ["a completed attempt", { status: "completed" as const, completedAt: new Date() }],
      ["an archived attempt", { status: "archived" as const }],
      ["an attempt on a retired prompt", { promptId: retired }],
      ["an attempt on a draft prompt", { promptId: draftPrompt }],
    ])("deletes %s too", async (_, values) => {
      const { db, schema } = mod;
      const [attempt] = await db
        .insert(schema.writingAttempts)
        .values({ userId: learner, promptId: published, ...values })
        .returning();
      expect(await mod.repo.deleteWritingAttempt(learner, attempt!.id)).toBe(true);
      expect(await row(attempt!.id)).toBeUndefined();
    });

    it("refuses another learner's attempt, an unknown ID and a malformed one", async () => {
      const attempt = (await start())!;
      await mod.repo.addWritingAssessment(learner, attempt.id, ratings);
      const before = await row(attempt.id);
      const assessments = await assessmentsOf(attempt.id);
      expect(await mod.repo.deleteWritingAttempt(other, attempt.id)).toBe(false);
      expect(await row(attempt.id)).toEqual(before);
      expect(await assessmentsOf(attempt.id)).toEqual(assessments);
      for (const id of [randomUUID(), "not-a-uuid", ""]) {
        expect(await mod.repo.deleteWritingAttempt(learner, id)).toBe(false);
      }
      expect(await row(attempt.id)).toEqual(before);
    });
  });
});
