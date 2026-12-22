import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The model-answer read against PostgreSQL (P10.8a): which answers are visible for a prompt, and
 * that the source, author and review never come with them. Throwaway rows with unique IDs, removed
 * afterwards. Skipped when no database is configured. Test data only, invented for this test.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Writing model answers", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    repo: typeof import("@/server/repositories/writing-model-answers");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const prompt = (name: string) => `task-2-it-${run}-${name}`;
  const answer = (name: string) => `${prompt("main")}-${name}`;
  const answers = [
    { id: answer("b-published"), promptId: prompt("main"), status: "published", band: "8.0" },
    { id: answer("a-published"), promptId: prompt("main"), status: "published", band: null },
    { id: answer("draft"), promptId: prompt("main"), status: "draft", band: "6.5" },
    { id: answer("retired"), promptId: prompt("main"), status: "retired", band: "7.0" },
    {
      id: `${prompt("other")}-published`,
      promptId: prompt("other"),
      status: "published",
      band: "7.0",
    },
  ] as const;

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      repo: await import("@/server/repositories/writing-model-answers"),
    };
    const { db, schema } = mod;
    await db.insert(schema.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    await db.insert(schema.writingPrompts).values(
      ["main", "other"].map((name) => ({
        id: prompt(name),
        taskType: "task_2" as const,
        title: `Model answers ${run} ${name}`,
        prompt: "Prompt",
        instructions: "Instructions",
        topic: "work" as const,
        difficulty: "beginner" as const,
        status: "published" as const,
        minimumWords: 250,
        suggestedMinutes: 40,
        sourceId,
        authoredBy: "test",
      })),
    );
    await db.insert(schema.writingModelAnswers).values(
      answers.map(({ band, ...row }) => ({
        ...row,
        content: "First paragraph.\n\nSecond paragraph.",
        intro: "Intro",
        annotations: [{ id: "first", phrase: "First", kind: "structure", note: "Note" }] as never,
        editorialBandLabel: band,
        sourceId,
        authoredBy: "test",
        reviewedBy: "test-reviewer",
      })),
    );
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db.delete(schema.writingModelAnswers).where(
      inArray(
        schema.writingModelAnswers.id,
        answers.map((row) => row.id),
      ),
    );
    await db
      .delete(schema.writingPrompts)
      .where(inArray(schema.writingPrompts.id, [prompt("main"), prompt("other")]));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  it("lists a prompt's published answers in ID order, never another prompt's", async () => {
    const list = await mod.repo.listWritingModelAnswers(prompt("main"), { includeDrafts: false });
    expect(list.map((row) => row.id)).toEqual([answer("a-published"), answer("b-published")]);
    expect(list.map((row) => row.estimatedBand)).toEqual([null, 8]);
  });

  it("adds drafts only when asked, and never a retired answer", async () => {
    const list = await mod.repo.listWritingModelAnswers(prompt("main"), { includeDrafts: true });
    expect(list.map((row) => row.id)).toEqual([
      answer("a-published"),
      answer("b-published"),
      answer("draft"),
    ]);
    expect(list.find((row) => row.id === answer("draft"))).toMatchObject({
      status: "draft",
      estimatedBand: 6.5,
    });
  });

  it("returns what the page shows, and never the source, author or review", async () => {
    const [first] = await mod.repo.listWritingModelAnswers(prompt("main"), {
      includeDrafts: false,
    });
    expect(Object.keys(first!).sort()).toEqual(
      ["annotations", "content", "estimatedBand", "id", "intro", "status"].sort(),
    );
    expect(first!.annotations).toEqual([
      { id: "first", phrase: "First", kind: "structure", note: "Note" },
    ]);
  });

  it("has nothing for an unknown or malformed prompt ID", async () => {
    expect(await mod.repo.listWritingModelAnswers(prompt("none"), { includeDrafts: true })).toEqual(
      [],
    );
    expect(await mod.repo.listWritingModelAnswers("bad\u0000id", { includeDrafts: true })).toEqual(
      [],
    );
  });
});
