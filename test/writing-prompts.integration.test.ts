import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The prompt list against PostgreSQL: which prompts are visible, their order, and that no question
 * text or chart data comes with them. Uses throwaway rows with unique IDs, looks only at those, and
 * removes them afterwards. Skipped when no database is configured.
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
  const ids = [...rows.map((row) => id(row.name)), id("essay")];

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
        title: "Essay",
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
    expect((await list("task_2")).map((prompt) => prompt.id)).toEqual([id("essay")]);
  });

  it("adds drafts only when asked, and never a retired prompt", async () => {
    const withDrafts = (await list("task_1", true)).map((prompt) => prompt.id);
    expect(withDrafts).toContain(id("draft"));
    expect(withDrafts).not.toContain(id("retired"));
  });

  it("returns only what a list shows", async () => {
    const [essay] = await list("task_2");
    expect(essay).toEqual({
      id: id("essay"),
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
});
