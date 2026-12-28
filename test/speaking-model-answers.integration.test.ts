import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { speakingAnswerFilesWith } from "./speaking-model-answer-fixture";
import { createTempDatabase } from "./temp-database";

/**
 * Speaking model answers through the importer into a throwaway PostgreSQL database, and back out
 * through the repository (Phase 28): fields reach their columns, a repeat import changes nothing,
 * a published answer can't disappear or return to draft, drafts can go, and learners never read a
 * draft or a retired answer. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const P1 = "part-1-morning-routines-tea-first";
const P3 = "part-3-crowds-two-kinds";

type Temp = Awaited<ReturnType<typeof createTempDatabase>>;
const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/db/client", () => ({
  get db() {
    return holder.db;
  },
}));

describe.skipIf(!hasDatabase)("Speaking model answers: import and read", () => {
  let temp: Temp;
  let list: typeof import("@/server/repositories/speaking-model-answers").listSpeakingModelAnswers;
  let run: (mutate?: Parameters<typeof speakingAnswerFilesWith>[0]) => Promise<{
    status: string;
    counts: Record<string, number>;
  }>;

  beforeAll(async () => {
    temp = await createTempDatabase();
    holder.db = temp.db;
    const { validateContent, formatIssue } = await import("@/server/content/validate");
    const { importContent } = await import("@/server/content/import");
    list = (await import("@/server/repositories/speaking-model-answers")).listSpeakingModelAnswers;
    run = (mutate) => {
      const result = validateContent(speakingAnswerFilesWith(mutate));
      if (!result.ok) throw new Error(result.issues.map(formatIssue).join("\n"));
      return importContent(temp.db, result.content);
    };
  });

  afterAll(async () => {
    await temp?.drop();
  });

  const read = (question: string, includeDrafts = false) => list(question, { includeDrafts });

  it("stores the answers, and shows a draft only when asked", async () => {
    expect(await run()).toMatchObject({ status: "imported", counts: { speakingModelAnswers: 2 } });
    const [answer] = await read("part-1-morning-routines");
    expect(answer).toMatchObject({ id: P1, status: "published" });
    expect(answer!.content.split("\n\n")).toHaveLength(2);
    expect(answer!.annotations[0]).toMatchObject({ id: "crucial", sense: "crucial.essential" });
    // Never the source, author or review.
    expect(Object.keys(answer!).sort()).toEqual([
      "annotations",
      "content",
      "id",
      "intro",
      "status",
    ]);
    expect(await read("part-3-crowds")).toEqual([]);
    expect((await read("part-3-crowds", true)).map((row) => row.id)).toEqual([P3]);
    expect(await read("bad\u0000id", true)).toEqual([]);
    expect(await run()).toMatchObject({ status: "unchanged" });
  });

  it("refuses to lose a published answer or return it to draft", async () => {
    await expect(run((answers) => void delete answers[P1])).rejects.toThrow(
      /speaking model answer ".*tea-first" is published but missing from content\/speaking\/model-answers\//,
    );
    await expect(
      run((answers) => {
        answers[P1]!.status = "draft";
        answers[P1]!.review = { author: "claude" };
      }),
    ).rejects.toThrow(/can't return to draft/);
    expect(await read("part-1-morning-routines")).toHaveLength(1);
  });

  it("updates an answer, and deletes a draft together with its question", async () => {
    await run((answers, questions) => {
      answers[P1]!.intro = "A new introduction.";
      delete answers[P3];
      delete questions["part-3-crowds"];
    });
    expect((await read("part-1-morning-routines"))[0]!.intro).toBe("A new introduction.");
    expect(await read("part-3-crowds", true)).toEqual([]);
  });

  it("never shows a retired answer", async () => {
    await run((answers) => {
      answers[P1]!.status = "retired";
    });
    expect(await read("part-1-morning-routines", true)).toEqual([]);
  });
});
