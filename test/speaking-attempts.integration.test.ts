import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, expectTypeOf, it } from "vitest";

import type {
  SpeakingAttemptChanges,
  SpeakingAttemptInput,
} from "@/server/repositories/speaking-attempts";

/**
 * Speaking attempts against PostgreSQL: each learner reaches only their own attempts, updates touch
 * only the supplied fields, and creating an attempt follows question visibility. Uses throwaway rows
 * with unique IDs and removes them afterwards. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Speaking attempts", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    repo: typeof import("@/server/repositories/speaking-attempts");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const published = `it-part-1-${run}-published`;
  const draftQuestion = `it-part-1-${run}-draft`;
  const retired = `it-part-1-${run}-retired`;
  /** Published at first; one test retires it. */
  const retiredLater = `it-part-1-${run}-retired-later`;
  /** Only the comparison test answers it. */
  const comparedQuestion = `it-part-1-${run}-compared`;
  const learner = `it-user-${run}`;
  const other = `it-other-${run}`;
  const ratings = {
    fluencyRating: 6,
    vocabularyRating: 7,
    grammarRating: 6,
    pronunciationRating: 7,
  };
  const noRatings = {
    fluencyRating: null,
    vocabularyRating: null,
    grammarRating: null,
    pronunciationRating: null,
  };
  /** A recording is one attempt, so each has a key of its own. */
  const recording = () => ({
    audioStorageType: "indexeddb" as const,
    audioStorageKey: `key-${run}-${randomUUID()}`,
  });
  const itsAudio = {
    audioStorageType: "indexeddb",
    audioStorageKey: expect.stringContaining(`key-${run}-`),
  };

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      repo: await import("@/server/repositories/speaking-attempts"),
    };
    const { db, schema } = mod;
    await db
      .insert(schema.users)
      .values([learner, other].map((id) => ({ id, name: "Speaker", email: `${id}@lexora.test` })));
    await db.insert(schema.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    await db.insert(schema.speakingQuestions).values(
      [
        { id: published, status: "published" as const },
        { id: draftQuestion, status: "draft" as const },
        { id: retired, status: "retired" as const },
        { id: retiredLater, status: "published" as const },
        { id: comparedQuestion, status: "published" as const },
      ].map(({ id, status }) => ({
        id,
        part: "part_1" as const,
        topic: "work" as const,
        difficulty: "intermediate" as const,
        question: `Question ${id}`,
        followUpQuestions: [],
        preparationSeconds: 0,
        speakingSeconds: 30,
        status,
        sourceId,
        authoredBy: "test",
      })),
    );
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db.delete(schema.users).where(inArray(schema.users.id, [learner, other]));
    await db
      .delete(schema.speakingQuestions)
      .where(
        inArray(schema.speakingQuestions.id, [
          published,
          draftQuestion,
          retired,
          retiredLater,
          comparedQuestion,
        ]),
      );
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  /** The stored row, read directly, so "unchanged" doesn't depend on the repository. */
  async function row(id: string) {
    const { db, schema } = mod;
    const [stored] = await db
      .select()
      .from(schema.speakingAttempts)
      .where(eq(schema.speakingAttempts.id, id));
    return stored;
  }

  async function countFor(userId: string) {
    const { db, schema } = mod;
    const rows = await db
      .select({ id: schema.speakingAttempts.id })
      .from(schema.speakingAttempts)
      .where(eq(schema.speakingAttempts.userId, userId));
    return rows.length;
  }

  /** An attempt with every field filled in. */
  async function record(userId = learner, questionId = published) {
    const attempt = await mod.repo.createSpeakingAttempt(
      userId,
      {
        questionId,
        durationSeconds: 28,
        transcript: "I work in a library.",
        audio: recording(),
        ratings,
        notes: "Slow down.",
      },
      { includeDrafts: false },
    );
    return attempt!;
  }

  describe("creating an attempt", () => {
    it("saves an attempt without a recording, ratings or text", async () => {
      const attempt = await mod.repo.createSpeakingAttempt(
        learner,
        { questionId: published, durationSeconds: 0 },
        { includeDrafts: false },
      );
      expect(attempt).toMatchObject({
        userId: learner,
        questionId: published,
        durationSeconds: 0,
        transcript: null,
        audioStorageType: null,
        audioStorageKey: null,
        ...noRatings,
        notes: null,
      });
    });

    it("saves every field", async () => {
      const attempt = await record();
      expect(attempt).toMatchObject({
        userId: learner,
        questionId: published,
        durationSeconds: 28,
        transcript: "I work in a library.",
        ...itsAudio,
        ...ratings,
        notes: "Slow down.",
      });
      expect(await row(attempt.id)).toEqual(attempt);
    });

    it.each([
      ["an unknown question", `it-part-1-${run}-missing`, false],
      ["a retired question", retired, false],
      ["a retired question, even in draft preview", retired, true],
      ["a draft question outside draft preview", draftQuestion, false],
    ])("refuses %s", async (_, questionId, includeDrafts) => {
      const before = await countFor(learner);
      expect(
        await mod.repo.createSpeakingAttempt(
          learner,
          { questionId, durationSeconds: 0 },
          { includeDrafts },
        ),
      ).toBeNull();
      expect(await countFor(learner)).toBe(before);
    });

    it("saves an attempt on a draft question in draft preview", async () => {
      const attempt = await mod.repo.createSpeakingAttempt(
        learner,
        { questionId: draftQuestion, durationSeconds: 0 },
        { includeDrafts: true },
      );
      expect(attempt).toMatchObject({ questionId: draftQuestion });
    });
  });

  // Checked by `pnpm typecheck`; nothing runs.
  it("accepts ratings and audio references only as whole groups", () => {
    expectTypeOf(ratings).toExtend<SpeakingAttemptInput["ratings"]>();
    expectTypeOf({ fluencyRating: 6 }).not.toExtend<SpeakingAttemptInput["ratings"]>();
    expectTypeOf({ fluencyRating: 6 }).not.toExtend<SpeakingAttemptChanges["ratings"]>();
    expectTypeOf(recording()).toExtend<SpeakingAttemptInput["audio"]>();
    expectTypeOf({ audioStorageKey: "key" }).not.toExtend<SpeakingAttemptInput["audio"]>();
  });

  describe("reading and listing", () => {
    it("reads the learner's own attempt and nobody else's", async () => {
      const attempt = await record();
      expect(await mod.repo.getSpeakingAttempt(learner, attempt.id)).toEqual(attempt);
      expect(await mod.repo.getSpeakingAttempt(other, attempt.id)).toBeNull();
    });

    it.each([randomUUID(), "not-a-uuid", ""])("reads %j as not found", async (id) => {
      expect(await mod.repo.getSpeakingAttempt(learner, id)).toBeNull();
    });

    it("lists the learner's attempts newest first, without transcripts or notes", async () => {
      const { db, schema } = mod;
      const older = await record();
      const newer = await record();
      await db
        .update(schema.speakingAttempts)
        .set({ updatedAt: new Date(Date.now() - 60_000) })
        .where(eq(schema.speakingAttempts.id, older.id));

      const list = await mod.repo.listSpeakingAttempts(learner);
      const ids = list.map((attempt) => attempt.id);
      expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
      for (const attempt of list) {
        for (const hidden of ["userId", "transcript", "notes"]) {
          expect(attempt).not.toHaveProperty(hidden);
        }
      }
      expect(list.find((attempt) => attempt.id === newer.id)).toMatchObject({
        part: "part_1",
        question: `Question ${published}`,
        durationSeconds: 28,
        ...itsAudio,
        ...ratings,
      });
      expect(await mod.repo.listSpeakingAttempts(learner, { limit: 2 })).toEqual(list.slice(0, 2));
      expect(await mod.repo.listSpeakingAttempts(learner, { limit: 2, offset: 1 })).toEqual(
        list.slice(1, 3),
      );
      expect(await mod.repo.countSpeakingAttempts(learner)).toBe(list.length);
    });

    it("keeps each learner's list separate", async () => {
      const own = await record(other);
      const otherIds = (await mod.repo.listSpeakingAttempts(other)).map((attempt) => attempt.id);
      expect(otherIds).toEqual([own.id]);
      const learnerIds = (await mod.repo.listSpeakingAttempts(learner)).map((a) => a.id);
      expect(learnerIds).not.toContain(own.id);
    });

    it("lists a question's answers in the order they were made, always with the one asked for", async () => {
      const { db, schema } = mod;
      const ids: string[] = [];
      for (let made = 0; made < 4; made += 1) {
        const { id } = await record(learner, comparedQuestion);
        ids.push(id);
        await db
          .update(schema.speakingAttempts)
          // Changed in the opposite order, which must not matter.
          .set({
            createdAt: new Date(Date.UTC(2026, 0, 1 + made)),
            updatedAt: new Date(Date.UTC(2026, 1, 20 - made)),
          })
          .where(eq(schema.speakingAttempts.id, id));
      }
      await mod.repo.updateSpeakingAttempt(learner, ids[3]!, { transcript: "Newest." });
      await record(other, comparedQuestion);
      await record(learner);

      const list = async (attemptId: string, limit: number) => {
        const { answers, total } = await mod.repo.listAnswersToQuestion(
          learner,
          comparedQuestion,
          attemptId,
          limit,
        );
        return { total, answers: answers.map(({ id, number }) => [number, id]) };
      };
      const row = (number: number) => [number, ids[number - 1]];
      expect(await list(ids[3]!, 10)).toEqual({ total: 4, answers: [4, 3, 2, 1].map(row) });
      expect(await list(ids[3]!, 2)).toEqual({ total: 4, answers: [4, 3].map(row) });
      expect(await list(ids[0]!, 2)).toEqual({ total: 4, answers: [4, 3, 1].map(row) });
      // An old answer comes with the one before it, for its transcript.
      expect(await list(ids[2]!, 2)).toEqual({ total: 4, answers: [4, 3, 2].map(row) });
      expect(await list(ids[1]!, 1)).toEqual({ total: 4, answers: [4, 2, 1].map(row) });
      const { answers } = await mod.repo.listAnswersToQuestion(
        learner,
        comparedQuestion,
        ids[0]!,
        1,
      );
      expect(answers[0]).toMatchObject({
        durationSeconds: 28,
        transcript: "Newest.",
        ...ratings,
      });
      expect(answers[0]!.createdAt).toEqual(new Date(Date.UTC(2026, 0, 4)));
      for (const hidden of ["userId", "notes", "audioStorageKey", "total", "next"]) {
        expect(answers[0]).not.toHaveProperty(hidden);
      }
      // Another learner asking for these gets only their own.
      const theirs = await mod.repo.listAnswersToQuestion(other, comparedQuestion, ids[0]!, 10);
      expect(theirs.total).toBe(1);
      expect(ids).not.toContain(theirs.answers[0]!.id);

      // Two made at the same moment keep one order.
      await db
        .update(schema.speakingAttempts)
        .set({ createdAt: new Date(Date.UTC(2026, 0, 9)) })
        .where(inArray(schema.speakingAttempts.id, ids.slice(2)));
      const tied = (await list(ids[0]!, 10)).answers.slice(0, 2).map(([, id]) => id);
      expect(tied).toEqual(ids.slice(2).sort().reverse());
    });

    it("keeps an attempt usable after its question is retired", async () => {
      const { db, schema } = mod;
      const attempt = await record(learner, retiredLater);
      await db
        .update(schema.speakingQuestions)
        .set({ status: "retired" })
        .where(eq(schema.speakingQuestions.id, retiredLater));

      expect(await mod.repo.getSpeakingAttempt(learner, attempt.id)).toEqual(attempt);
      const ids = (await mod.repo.listSpeakingAttempts(learner)).map((a) => a.id);
      expect(ids).toContain(attempt.id);
      expect(
        await mod.repo.updateSpeakingAttempt(learner, attempt.id, { notes: "Still mine." }),
      ).toMatchObject({ notes: "Still mine." });
      expect(await mod.repo.deleteSpeakingAttempt(learner, attempt.id)).toBe(true);
    });
  });

  describe("updating", () => {
    it("changes only the supplied field", async () => {
      const attempt = await record();
      const updated = await mod.repo.updateSpeakingAttempt(learner, attempt.id, {
        transcript: "I work in a small library.",
      });
      expect(updated).toEqual({
        ...attempt,
        transcript: "I work in a small library.",
        updatedAt: updated!.updatedAt,
      });
      expect(await row(attempt.id)).toEqual(updated);
    });

    it("clears a field set to null, and replaces or clears the ratings together", async () => {
      const attempt = await record();
      const better = {
        fluencyRating: 7,
        vocabularyRating: 8,
        grammarRating: 7,
        pronunciationRating: 8,
      };
      expect(
        await mod.repo.updateSpeakingAttempt(learner, attempt.id, { ratings: better }),
      ).toMatchObject({ ...better, transcript: attempt.transcript, notes: attempt.notes });
      expect(
        await mod.repo.updateSpeakingAttempt(learner, attempt.id, {
          transcript: null,
          ratings: null,
          notes: null,
        }),
      ).toMatchObject({ transcript: null, ...noRatings, notes: null, ...itsAudio });
    });

    it.each([
      ["no fields", {}],
      ["only undefined fields", { transcript: undefined, ratings: undefined, notes: undefined }],
    ])("changes nothing when given %s", async (_, changes) => {
      const attempt = await record();
      expect(await mod.repo.updateSpeakingAttempt(learner, attempt.id, changes)).toEqual(attempt);
      expect(await row(attempt.id)).toEqual(attempt);
      expect(await mod.repo.updateSpeakingAttempt(other, attempt.id, changes)).toBeNull();
    });

    it("keeps concurrent edits to different fields", async () => {
      const attempt = await record();
      await Promise.all([
        mod.repo.updateSpeakingAttempt(learner, attempt.id, { transcript: "Tab one" }),
        mod.repo.updateSpeakingAttempt(learner, attempt.id, { notes: "Tab two" }),
      ]);
      expect(await row(attempt.id)).toMatchObject({ transcript: "Tab one", notes: "Tab two" });
    });

    it("ignores fields that are fixed at creation", async () => {
      const attempt = await record();
      const changes = {
        notes: "Edited.",
        userId: other,
        questionId: retired,
        durationSeconds: 1,
        audioStorageType: null,
        audioStorageKey: null,
      } as SpeakingAttemptChanges;
      const updated = await mod.repo.updateSpeakingAttempt(learner, attempt.id, changes);
      expect(updated).toEqual({ ...attempt, notes: "Edited.", updatedAt: updated!.updatedAt });
    });

    it("refuses to change another learner's attempt", async () => {
      const attempt = await record();
      const changes = { transcript: "Not mine", ratings: null, notes: null };
      expect(await mod.repo.updateSpeakingAttempt(other, attempt.id, changes)).toBeNull();
      expect(await row(attempt.id)).toEqual(attempt);
      for (const id of [randomUUID(), "not-a-uuid"]) {
        expect(await mod.repo.updateSpeakingAttempt(learner, id, changes)).toBeNull();
      }
    });
  });

  describe("deleting", () => {
    it("deletes one attempt, once, and leaves the rest", async () => {
      const { db, schema } = mod;
      const attempt = await record();
      const kept = await record();
      expect(await mod.repo.deleteSpeakingAttempt(learner, attempt.id)).toBe(true);
      expect(await row(attempt.id)).toBeUndefined();
      expect(await mod.repo.deleteSpeakingAttempt(learner, attempt.id)).toBe(false);
      expect(await row(kept.id)).toEqual(kept);
      const questions = await db
        .select({ id: schema.speakingQuestions.id })
        .from(schema.speakingQuestions)
        .where(eq(schema.speakingQuestions.id, published));
      expect(questions).toHaveLength(1);
    });

    it("refuses to delete another learner's attempt", async () => {
      const attempt = await record();
      expect(await mod.repo.deleteSpeakingAttempt(other, attempt.id)).toBe(false);
      expect(await row(attempt.id)).toEqual(attempt);
      for (const id of [randomUUID(), "not-a-uuid"]) {
        expect(await mod.repo.deleteSpeakingAttempt(learner, id)).toBe(false);
      }
    });
  });
});
