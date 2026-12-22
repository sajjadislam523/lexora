import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The Speaking question reads against PostgreSQL (P11.2): which questions are visible, their order,
 * and that a Part 3 question never shows an unpublished card. Uses throwaway rows with unique IDs,
 * looks only at those, and removes them afterwards. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Speaking questions", () => {
  let mod: {
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
    repo: typeof import("@/server/repositories/speaking-questions");
  };
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const id = (name: string) => `it-${run}-${name}`;
  // Added out of order, so the list's own order shows.
  const cards = [
    { name: "card", question: "Describe B.", difficulty: "advanced", status: "published" },
    { name: "card-easy", question: "Describe C.", difficulty: "beginner", status: "published" },
    { name: "card-easy-a", question: "Describe A.", difficulty: "beginner", status: "published" },
    { name: "card-draft", question: "Describe D.", difficulty: "beginner", status: "draft" },
    { name: "card-retired", question: "Describe E.", difficulty: "beginner", status: "retired" },
  ] as const;
  const followers = [
    { name: "after-card", related: "card" },
    { name: "after-draft", related: "card-draft" },
  ] as const;

  beforeAll(async () => {
    mod = {
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
      repo: await import("@/server/repositories/speaking-questions"),
    };
    const { db, schema } = mod;
    await db.insert(schema.contentSources).values({
      id: sourceId,
      name: "Integration test",
      kind: "editorial",
      licence: "LicenseRef-Test",
      permittedUses: ["definitions"],
    });
    const common = { topic: "work" as const, sourceId, authoredBy: "test" };
    await db.insert(schema.speakingQuestions).values(
      cards.map(({ name, ...row }) => ({
        ...common,
        ...row,
        id: id(name),
        part: "part_2" as const,
        cueCardPoints: ["one", "two", "three"],
        followUpQuestions: [],
        preparationSeconds: 60,
        speakingSeconds: 120,
      })),
    );
    await db.insert(schema.speakingQuestions).values(
      followers.map(({ name, related }) => ({
        ...common,
        id: id(name),
        part: "part_3" as const,
        question: `Why ${name}?`,
        difficulty: "beginner" as const,
        status: "published" as const,
        relatedQuestionId: id(related),
        followUpQuestions: ["And then?"],
        preparationSeconds: 0,
        speakingSeconds: 60,
      })),
    );
  });

  afterAll(async () => {
    if (!mod) return;
    const { db, schema } = mod;
    for (const rows of [followers, cards]) {
      await db.delete(schema.speakingQuestions).where(
        inArray(
          schema.speakingQuestions.id,
          rows.map((row) => id(row.name)),
        ),
      );
    }
    await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    await db.$client.end();
  });

  async function list(part: "part_1" | "part_2" | "part_3", includeDrafts = false) {
    const questions = await mod.repo.listSpeakingQuestions(part, { includeDrafts });
    return questions.filter((question) => question.id.startsWith(`it-${run}-`));
  }

  it("lists a part's published questions, easiest first, then by their words", async () => {
    expect((await list("part_2")).map((question) => question.id)).toEqual(
      ["card-easy-a", "card-easy", "card"].map(id),
    );
    expect(await list("part_1")).toEqual([]);
  });

  it("adds drafts only when asked, and never a retired question", async () => {
    const withDrafts = (await list("part_2", true)).map((question) => question.id);
    expect(withDrafts).toContain(id("card-draft"));
    expect(withDrafts).not.toContain(id("card-retired"));
  });

  it("returns what learners see, and nothing about the source or review", async () => {
    expect((await list("part_3")).find((question) => question.id === id("after-card"))).toEqual({
      id: id("after-card"),
      part: "part_3",
      topic: "work",
      difficulty: "beginner",
      question: "Why after-card?",
      cueCardPoints: null,
      followUpQuestions: ["And then?"],
      preparationSeconds: 0,
      speakingSeconds: 60,
      status: "published",
      relatedCard: { id: id("card"), question: "Describe B." },
    });
  });

  it("never shows an unpublished card with a published question", async () => {
    const related = async (includeDrafts: boolean) =>
      (await mod.repo.getSpeakingQuestion(id("after-draft"), { includeDrafts }))?.relatedCard;
    expect(await related(false)).toBeNull();
    expect(await related(true)).toEqual({ id: id("card-draft"), question: "Describe D." });
  });

  it("reads one question under the same rule", async () => {
    const get = (name: string, includeDrafts = false) =>
      mod.repo.getSpeakingQuestion(id(name), { includeDrafts });
    expect(await get("card")).toMatchObject({
      cueCardPoints: ["one", "two", "three"],
      relatedCard: null,
    });
    expect(await get("card-draft")).toBeNull();
    expect(await get("card-draft", true)).toMatchObject({ status: "draft" });
    expect(await get("card-retired", true)).toBeNull();
  });

  it.each(["it-unknown", "", "No Such Question", "a\u0000b", "' or true --"])(
    "finds nothing for %j, without an error",
    async (unknown) => {
      expect(await mod.repo.getSpeakingQuestion(unknown, { includeDrafts: true })).toBeNull();
    },
  );
});
