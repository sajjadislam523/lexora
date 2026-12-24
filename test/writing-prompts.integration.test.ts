import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The prompt reads against PostgreSQL: which prompts are visible, the list's order, that no question
 * text or chart data comes with a list, and that one prompt comes without its source or review.
 * Uses throwaway rows with unique IDs, looks only at those, and removes them afterwards. Skipped
 * when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Writing prompts", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    repo: typeof import("@/server/repositories/writing-prompts");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const id = (name: string) => `it-${run}-${name}`;
  // Added out of order, so the list's own order shows.
  const rows = [
    { name: "advanced", title: "A", difficulty: "advanced", status: "published" },
    { name: "beginner-b", title: "B", difficulty: "beginner", status: "published" },
    { name: "beginner-a", title: "A", difficulty: "beginner", status: "published" },
    { name: "draft", title: "C", difficulty: "beginner", status: "draft" },
    { name: "retired", title: "D", difficulty: "beginner", status: "retired" },
  ] as const;
  const ids = [...rows.map((row) => id(row.name)), id("essay"), id("untyped")];

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      repo: await import("@/server/repositories/writing-prompts"),
    };
    const { db, schema } = mod;
    await db.insert(schema.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    const common = {
      prompt: "Prompt",
      instructions: "Instructions",
      topic: "work" as const,
      sourceId,
      authoredBy: "test",
    };
    await db.insert(schema.writingPrompts).values([
      ...rows.map(({ name, ...row }) => ({
        ...common,
        ...row,
        id: id(name),
        taskType: "task_1" as const,
        minimumWords: 150,
        suggestedMinutes: 20,
        visual: { kind: "table" } as never,
      })),
      {
        ...common,
        id: id("essay"),
        taskType: "task_2" as const,
        essayType: "opinion" as const,
        title: "Essay",
        difficulty: "beginner" as const,
        status: "published" as const,
        minimumWords: 250,
        suggestedMinutes: 40,
      },
      {
        ...common,
        id: id("untyped"),
        taskType: "task_2" as const,
        title: "Untyped",
        difficulty: "beginner" as const,
        status: "published" as const,
        minimumWords: 250,
        suggestedMinutes: 40,
      },
    ]);
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    await db.delete(schema.writingPrompts).where(inArray(schema.writingPrompts.id, ids));
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  async function list(taskType: "task_1" | "task_2", includeDrafts = false) {
    const prompts = await mod.repo.listWritingPrompts(taskType, { includeDrafts });
    return prompts.filter((prompt) => ids.includes(prompt.id));
  }

  it("lists a task's published prompts, easiest first, then by title", async () => {
    expect((await list("task_1")).map((prompt) => prompt.id)).toEqual(
      ["beginner-a", "beginner-b", "advanced"].map(id),
    );
    expect((await list("task_2")).map((prompt) => prompt.id)).toEqual(["essay", "untyped"].map(id));
  });

  it("adds drafts only when asked, and never a retired prompt", async () => {
    const withDrafts = (await list("task_1", true)).map((prompt) => prompt.id);
    expect(withDrafts).toContain(id("draft"));
    expect(withDrafts).not.toContain(id("retired"));
  });

  it("returns only what a list shows", async () => {
    const [essay, untyped] = await list("task_2");
    expect(untyped).toMatchObject({ essayType: null });
    expect(essay).toEqual({
      id: id("essay"),
      essayType: "opinion",
      title: "Essay",
      topic: "work",
      difficulty: "beginner",
      minimumWords: 250,
      suggestedMinutes: 40,
      status: "published",
      visualKind: null,
    });
    expect((await list("task_1"))[0]).toMatchObject({ visualKind: "table" });
    expect((await list("task_1"))[0]).not.toHaveProperty("visual");
  });

  describe("reading one prompt", () => {
    const get = (promptId: string, includeDrafts = false) =>
      mod.repo.getWritingPrompt(promptId, { includeDrafts });

    it("returns exactly what its page shows", async () => {
      expect(await get(id("advanced"))).toEqual({
        id: id("advanced"),
        taskType: "task_1",
        essayType: null,
        title: "A",
        topic: "work",
        difficulty: "advanced",
        minimumWords: 150,
        suggestedMinutes: 20,
        status: "published",
        prompt: "Prompt",
        instructions: "Instructions",
        visual: { kind: "table" },
      });
      expect(await get(id("essay"))).toMatchObject({ taskType: "task_2", visual: null });
    });

    it("finds a draft only when asked, and never a retired prompt", async () => {
      expect(await get(id("draft"))).toBeNull();
      expect(await get(id("draft"), true)).toMatchObject({ status: "draft" });
      expect(await get(id("retired"))).toBeNull();
      expect(await get(id("retired"), true)).toBeNull();
    });

    it.each(["it-unknown", "", "No Such Prompt", "%00", "a\u0000b", "' or true --"])(
      "finds nothing for %j, without an error",
      async (unknown) => {
        expect(await get(unknown, true)).toBeNull();
      },
    );
  });
});
