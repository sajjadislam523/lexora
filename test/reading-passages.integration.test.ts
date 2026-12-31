import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { KEY_FIELDS, KEY_ONLY, passageRows, QUESTION_COUNT } from "./reading-lab-fixture";

/**
 * Passages as learners read them (P31.2), against PostgreSQL: published ones only, drafts in local
 * draft preview, and never an answer, a reason or a piece of evidence.
 */
describe.skipIf(!process.env.DATABASE_URL)("Reading passages for learners (PostgreSQL)", () => {
  const rows = passageRows();
  let repository: typeof import("@/server/repositories/reading-passages");
  let database: typeof import("@/server/db/client");
  let schema: typeof import("@/server/db/schema");

  beforeAll(async () => {
    repository = await import("@/server/repositories/reading-passages");
    database = await import("@/server/db/client");
    schema = await import("@/server/db/schema");
    await rows.add(database.db, schema);
  });
  afterAll(async () => {
    if (!database) return;
    await rows.remove(database.db, schema);
    await database.db.$client.end();
  });

  const listed = async (includeDrafts: boolean) =>
    (await repository.listReadingPassages({ includeDrafts }))
      .map((passage) => passage.id)
      .filter((id) => Object.values(rows.ids).includes(id));

  it("lists published passages, and drafts only in draft preview", async () => {
    expect(await listed(false)).toEqual([rows.ids.published]);
    expect((await listed(true)).sort()).toEqual([rows.ids.published, rows.ids.draft].sort());
  });

  it("keeps a test's passages out of the lab until the test is retired", async () => {
    const { eq } = await import("drizzle-orm");
    const attempts = await import("@/server/repositories/reading-attempts");
    const id = `it-test-${rows.ids.published}`;
    const passageIds = [rows.ids.published, "other", "another"];
    await database.db.insert(schema.readingTests).values({
      id,
      title: "A test",
      passageIds,
      status: "draft",
    });
    const visible = { includeDrafts: true };
    try {
      expect(await listed(true)).toEqual([rows.ids.draft]);
      expect(await repository.getReadingPassage(rows.ids.published, visible)).toBeNull();
      expect(await attempts.createReadingAttempt("nobody", rows.ids.published, visible)).toBeNull();
      await database.db
        .update(schema.readingTests)
        .set({ status: "retired" })
        .where(eq(schema.readingTests.id, id));
      expect(await listed(false)).toEqual([rows.ids.published]);
    } finally {
      await database.db.delete(schema.readingTests).where(eq(schema.readingTests.id, id));
    }
  });

  it("lists neither the text nor the questions, only their number", async () => {
    const passages = await repository.listReadingPassages({ includeDrafts: false });
    const passage = passages.find(({ id }) => id === rows.ids.published)!;
    expect(passage.questionCount).toBe(QUESTION_COUNT);
    expect(Object.keys(passage).sort()).toEqual(
      [
        "difficulty",
        "id",
        "questionCount",
        "status",
        "suggestedMinutes",
        "summary",
        "title",
        "topic",
        "opinion",
      ].sort(),
    );
  });

  it("opens a passage without its answer key", async () => {
    const passage = await repository.getReadingPassage(rows.ids.published, {
      includeDrafts: false,
    });
    expect(passage).toMatchObject({ title: "The harbour, published", status: "published" });
    expect(passage!.groups.map((group) => group.type)).toEqual([
      "true_false_not_given",
      "multiple_choice",
      "sentence_completion",
    ]);
    expect(passage!.groups[2]).toMatchObject({ maxWords: 2 });
    const sent = JSON.stringify(passage);
    for (const text of KEY_ONLY) expect(sent).not.toContain(text);
    for (const field of [...KEY_FIELDS, "answer"]) expect(sent).not.toContain(`"${field}"`);
  });

  it("finds no draft, retired, unknown or malformed ID", async () => {
    for (const id of [rows.ids.draft, rows.ids.retired, "reading-none", "bad\0id"]) {
      expect(await repository.getReadingPassage(id, { includeDrafts: false }), id).toBeNull();
    }
    expect(
      await repository.getReadingPassage(rows.ids.retired, { includeDrafts: true }),
    ).toBeNull();
  });
});
