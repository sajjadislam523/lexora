import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  DRAFT_PASSAGE,
  linked,
  PUBLISHED_PASSAGE,
  readingFilesWith,
  readingFixtures,
  TEST_ID,
  TEST_PASSAGE_IDS,
  testFilesWith,
  type PassageData,
} from "./reading-fixture";
import { createTempDatabase } from "./temp-database";

/**
 * The Reading tables and import (migration 0016, P31.1) against PostgreSQL: every field reaches its
 * column, a repeated import changes nothing, published passages and attempted drafts can't go, and
 * the constraints keep a checked attempt whole. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Mutate = (passages: Record<string, PassageData>) => void;

describe.skipIf(!hasDatabase)("reading passages and attempts (PostgreSQL)", () => {
  let temp: Awaited<ReturnType<typeof createTempDatabase>>;
  let s: typeof import("@/server/db/schema");
  let importer: typeof import("@/server/content/import");
  let validate: typeof import("@/server/content/validate");
  const userId = `user-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    temp = await createTempDatabase();
    s = await import("@/server/db/schema");
    importer = await import("@/server/content/import");
    validate = await import("@/server/content/validate");
    await temp.db
      .insert(s.users)
      .values({ id: userId, name: "Learner", email: `${userId}@example.test` });
  });

  afterAll(async () => {
    await temp?.drop();
  });

  async function run(mutate?: Mutate, force = false) {
    const result = validate.validateContent(readingFilesWith(mutate));
    if (!result.ok) throw new Error(result.issues.map(validate.formatIssue).join("\n"));
    return importer.importContent(temp.db, result.content, { force });
  }

  const passages = () => temp.db.select().from(s.readingPassages).orderBy(s.readingPassages.id);

  const rejects = async (statement: PromiseLike<unknown>, constraint: string) => {
    const error = await Promise.resolve(statement).then(
      () => undefined,
      (e: { cause?: { constraint_name?: string } }) => e.cause?.constraint_name,
    );
    expect(error).toBe(constraint);
  };

  it("imports every field, and nothing the second time", async () => {
    expect(await run()).toMatchObject({ status: "imported", counts: { readingPassages: 2 } });
    const rows = await passages();
    const file = readingFixtures()[PUBLISHED_PASSAGE]!;
    expect(rows.map((row) => [row.id, row.status])).toEqual([
      [PUBLISHED_PASSAGE, "published"],
      [DRAFT_PASSAGE, "draft"],
    ]);
    expect(rows[0]).toMatchObject({
      title: file.title,
      summary: file.summary,
      paragraphs: file.paragraphs,
      questionGroups: file.groups,
      suggestedMinutes: 20,
      reviewedBy: "owner",
    });
    expect(rows[0]).not.toHaveProperty("references");

    expect(await run()).toMatchObject({ status: "unchanged" });
    await run(undefined, true);
    expect(await passages()).toEqual(rows);
  });

  it("adds expressions to a published passage, and takes them away (P32.1)", async () => {
    const before = (await passages())[0]!;
    expect(before.expressions).toEqual([]);
    let expected: unknown;
    await run((all) => {
      const passage = all[PUBLISHED_PASSAGE]!;
      expected = passage.expressions = linked(passage);
    });
    const after = (await passages())[0]!;
    expect(after.expressions).toEqual(expected);
    expect(after.questionGroups).toEqual(before.questionGroups);
    await run();
    expect((await passages())[0]!.expressions).toEqual([]);
  });

  it("refuses to drop or unpublish a published passage", async () => {
    await expect(run((all) => void delete all[PUBLISHED_PASSAGE])).rejects.toThrow(
      /reading passage "reading-harbour" is published but missing from content\/reading\//,
    );
    await expect(run((all) => void (all[PUBLISHED_PASSAGE]!.status = "draft"))).rejects.toThrow(
      /can't return to draft/,
    );
  });

  it("keeps a draft that has attempts, and deletes it without them", async () => {
    await temp.db.insert(s.readingAttempts).values({ userId, passageId: DRAFT_PASSAGE });
    const withoutDraft: Mutate = (all) => void delete all[DRAFT_PASSAGE];
    await expect(run(withoutDraft)).rejects.toThrow(/is a draft with 1 learner attempt/);
    await temp.db.delete(s.readingAttempts);
    await run(withoutDraft);
    expect((await passages()).map((row) => row.id)).toEqual([PUBLISHED_PASSAGE]);
  });

  it("stores a check whole or not at all, with a possible score", async () => {
    const attempt = { userId, passageId: PUBLISHED_PASSAGE };
    const checked = { marks: [], checkedAt: new Date(), questionCount: 10 };
    const insert = (values: object) =>
      temp.db.insert(s.readingAttempts).values({ ...attempt, ...values });
    await rejects(insert(checked), "reading_attempts_checked_complete");
    await rejects(insert({ ...checked, correctCount: 11 }), "reading_attempts_score");
    await insert({ ...checked, correctCount: 9 });
  });

  it("imports a full practice, keeps its passages and never deletes one that was sat", async () => {
    const importTest = (mutate?: Parameters<typeof testFilesWith>[0]) => {
      const result = validate.validateContent(testFilesWith(mutate));
      if (!result.ok) throw new Error(result.issues.map(validate.formatIssue).join("\n"));
      return importer.importContent(temp.db, result.content);
    };
    const tests = () => temp.db.select().from(s.readingTests);
    const asDraft = ({ test }: { test: PassageData }) => void (test.status = "draft");
    const remove = ({ test }: { test: PassageData }) => void (test.id = "");
    const reorder = ({ test }: { test: PassageData }) => void test.passages.reverse();

    expect(await importTest(asDraft)).toMatchObject({ counts: { readingTests: 1 } });
    const [sitting] = await temp.db
      .insert(s.readingSittings)
      .values({ userId, testId: TEST_ID, endsAt: new Date(Date.now() + 1000) })
      .returning();
    await expect(importTest(remove)).rejects.toThrow(/draft with 1 learner attempt/);
    await temp.db.delete(s.readingSittings).where(eq(s.readingSittings.id, sitting!.id));
    await importTest(remove);
    expect(await tests()).toEqual([]);

    await importTest();
    expect(await tests()).toMatchObject([
      { id: TEST_ID, status: "published", passageIds: TEST_PASSAGE_IDS },
    ]);
    expect(await importTest()).toMatchObject({ status: "unchanged" });
    await expect(importTest(remove)).rejects.toThrow(/is published but missing/);
    await expect(importTest(reorder)).rejects.toThrow(/its passages can't change/);
  });

  it("allows one open sitting of a test, and deletes its attempts with it", async () => {
    const sit = (values: object = {}) =>
      temp.db
        .insert(s.readingSittings)
        .values({ userId, testId: TEST_ID, endsAt: new Date(Date.now() + 1000), ...values })
        .returning();
    const [open] = await sit();
    await rejects(sit(), "reading_sittings_open_idx");
    await rejects(sit({ checkedAt: new Date() }), "reading_sittings_checked_complete");
    await sit({ checkedAt: new Date(), correctInTime: 28 });

    const attempt = { userId, passageId: TEST_PASSAGE_IDS[0]!, sittingId: open!.id };
    await temp.db.insert(s.readingAttempts).values(attempt);
    await rejects(
      temp.db.insert(s.readingAttempts).values(attempt),
      "reading_attempts_sitting_idx",
    );
    await temp.db.delete(s.readingSittings).where(eq(s.readingSittings.id, open!.id));
    expect(
      await temp.db
        .select()
        .from(s.readingAttempts)
        .where(eq(s.readingAttempts.sittingId, open!.id)),
    ).toEqual([]);
  });

  it("deletes a learner's attempts with the account, and protects the passage", async () => {
    await rejects(
      temp.db.delete(s.readingPassages).where(eq(s.readingPassages.id, PUBLISHED_PASSAGE)),
      "reading_attempts_passage_id_reading_passages_id_fk",
    );
    await temp.db.delete(s.users).where(eq(s.users.id, userId));
    const [left] = await temp.db.execute<{ n: number }>(
      sql`select count(*)::int as n from reading_attempts`,
    );
    expect(left!.n).toBe(0);
  });
});
