import { randomUUID } from "node:crypto";

import { asc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixtureContent, toFiles } from "./content-fixture";
import { loadPublishedContent } from "./published-content";
import { createTempDatabase } from "./temp-database";
import { answerFiles, modelAnswerFixtures } from "./writing-model-answer-fixture";
import { promptFiles, writingPromptFixtures } from "./writing-prompt-fixture";

/**
 * Importing Writing prompts and model answers (P8.10a) into a throwaway PostgreSQL database:
 * every field reaches its column, a repeated import changes nothing, published content can't
 * disappear or return to draft, a draft prompt with learner attempts can't be deleted, and drafts
 * go when their files do. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Data = Record<string, unknown>;
type Mutate = (prompts: Record<string, Data>, answers: Record<string, Data>) => void;
type Temp = Awaited<ReturnType<typeof createTempDatabase>>;
type Modules = {
  schema: typeof import("@/server/db/schema");
  importer: typeof import("@/server/content/import");
  validate: typeof import("@/server/content/validate");
};

async function loadModules(): Promise<Modules> {
  return {
    schema: await import("@/server/db/schema"),
    importer: await import("@/server/content/import"),
    validate: await import("@/server/content/validate"),
  };
}

function validated(mod: Modules, mutate?: Mutate) {
  const prompts = writingPromptFixtures();
  const answers = modelAnswerFixtures();
  mutate?.(prompts, answers);
  const result = mod.validate.validateContent([
    ...toFiles(fixtureContent()),
    ...promptFiles(prompts),
    ...answerFiles(answers),
  ]);
  if (!result.ok) throw new Error(result.issues.map(mod.validate.formatIssue).join("\n"));
  return result.content;
}

function importWriting(temp: Temp, mod: Modules, mutate?: Mutate, force = false) {
  return mod.importer.importContent(temp.db, validated(mod, mutate), { force });
}

/** Every Writing row, plus the number of releases, for "nothing changed" comparisons. */
async function snapshot(temp: Temp, mod: Modules) {
  const s = mod.schema;
  const [releases] = await temp.db.execute<{ n: number }>(
    sql`select count(*)::int as n from content_releases`,
  );
  return {
    prompts: await temp.db.select().from(s.writingPrompts).orderBy(asc(s.writingPrompts.id)),
    answers: await temp.db
      .select()
      .from(s.writingModelAnswers)
      .orderBy(asc(s.writingModelAnswers.id)),
    releases: releases!.n,
  };
}

/** The refusal message of an import, or undefined if it succeeded. */
async function refusal(result: Promise<unknown>) {
  try {
    await result;
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
}

describe.skipIf(!hasDatabase)("Writing import: mapping and repeat imports", () => {
  let temp: Temp;
  let mod: Modules;

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("writes every prompt and model answer with its fields", async () => {
    const result = await importWriting(temp, mod);
    expect(result).toMatchObject({
      status: "imported",
      counts: { writingPrompts: 6, writingModelAnswers: 2 },
    });

    const { prompts, answers } = await snapshot(temp, mod);
    expect(prompts.map((row) => row.id)).toEqual(Object.keys(writingPromptFixtures()).sort());

    const content = validated(mod);
    const linton = content.writingPrompts.find((p) => p.id === "task-1-commuting-linton")!;
    const storedLinton = prompts.find((row) => row.id === "task-1-commuting-linton")!;
    expect(storedLinton).toMatchObject({
      taskType: "task_1",
      essayType: null,
      minimumWords: 150,
      suggestedMinutes: 20,
      status: "published",
      replacedBy: null,
      sourceId: "lexora-editorial",
      authoredBy: "claude",
      reviewedBy: "owner",
      reviewedOn: "2026-12-14",
    });
    expect(storedLinton.visual).toEqual(linton.task_type === "task_1" ? linton.visual : null);
    expect(prompts.find((row) => row.id === "task-2-remote-work")).toMatchObject({
      taskType: "task_2",
      essayType: "benefits_drawbacks",
      visual: null,
      minimumWords: 250,
      reviewLevel: "editorial",
    });
    expect(prompts.find((row) => row.id === "task-1-glass-recycling")).toMatchObject({
      status: "draft",
      reviewedBy: null,
      reviewedOn: null,
      reviewLevel: null,
    });

    const authored = modelAnswerFixtures();
    const published = answers.find((row) => row.id === "task-2-remote-work-balanced-view")!;
    expect(published).toMatchObject({
      promptId: "task-2-remote-work",
      content: (authored["task-2-remote-work-balanced-view"]!.paragraphs as string[]).join("\n\n"),
      intro: authored["task-2-remote-work-balanced-view"]!.intro,
      editorialBandLabel: "8.0",
      status: "published",
    });
    expect(published.annotations).toEqual(
      authored["task-2-remote-work-balanced-view"]!.annotations,
    );
    expect(answers.find((row) => row.id === "task-1-commuting-linton-overview")).toMatchObject({
      promptId: "task-1-commuting-linton",
      editorialBandLabel: null,
      intro: null,
      status: "draft",
    });
  });

  it("changes nothing when the content is imported again", async () => {
    const before = await snapshot(temp, mod);
    expect(await importWriting(temp, mod)).toMatchObject({ status: "unchanged" });
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("touches no Writing row on a forced import, and records the counts", async () => {
    const before = await snapshot(temp, mod);
    const result = await importWriting(temp, mod, undefined, true);
    expect(result.status).toBe("imported");
    const after = await snapshot(temp, mod);
    expect(after.prompts).toEqual(before.prompts);
    expect(after.answers).toEqual(before.answers);
    expect(after.releases).toBe(before.releases + 1);

    const s = mod.schema;
    const [release] = await temp.db
      .select()
      .from(s.contentReleases)
      .where(eq(s.contentReleases.id, result.releaseId!));
    expect(release!.counts).toMatchObject({ writingPrompts: 6, writingModelAnswers: 2 });
  });

  it("updates only the rows whose content changed", async () => {
    const before = await snapshot(temp, mod);
    await importWriting(temp, mod, (prompts, answers) => {
      prompts["task-1-museum-visitors"]!.title = "Museum visitors by age group, revised";
      const annotations = answers["task-2-remote-work-balanced-view"]!.annotations as Data[];
      annotations[0]!.note = "The position comes first, so the reader knows what to expect.";
    });
    const after = await snapshot(temp, mod);

    const changedPrompts = after.prompts.filter(
      (row, index) => row.updatedAt.getTime() !== before.prompts[index]!.updatedAt.getTime(),
    );
    expect(changedPrompts.map((row) => row.id)).toEqual(["task-1-museum-visitors"]);
    expect(changedPrompts[0]!.title).toBe("Museum visitors by age group, revised");
    const changedAnswers = after.answers.filter(
      (row, index) => row.updatedAt.getTime() !== before.answers[index]!.updatedAt.getTime(),
    );
    expect(changedAnswers.map((row) => row.id)).toEqual(["task-2-remote-work-balanced-view"]);

    await importWriting(temp, mod);
    const restored = await snapshot(temp, mod);
    expect(restored.prompts.find((row) => row.id === "task-1-museum-visitors")!.title).toBe(
      writingPromptFixtures()["task-1-museum-visitors"]!.title,
    );
  });
});

describe.skipIf(!hasDatabase)("Writing import: refusals", () => {
  let temp: Temp;
  let mod: Modules;

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
    await importWriting(temp, mod);
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("refuses an import in which a published prompt is missing", async () => {
    const before = await snapshot(temp, mod);
    const message = await refusal(
      importWriting(temp, mod, (prompts, answers) => {
        delete prompts["task-2-remote-work"];
        delete answers["task-2-remote-work-balanced-view"];
      }),
    );
    expect(message).toMatch(
      /writing prompt "task-2-remote-work" is published but missing from content\/writing\/prompts\/: set status: retired/,
    );
    expect(message).toMatch(
      /model answer "task-2-remote-work-balanced-view" is published but missing from content\/writing\/model-answers\//,
    );
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("refuses an import in which a published model answer is missing", async () => {
    const before = await snapshot(temp, mod);
    const message = await refusal(
      importWriting(temp, mod, (_, answers) => {
        delete answers["task-2-remote-work-balanced-view"];
      }),
    );
    expect(message).toMatch(/model answer "task-2-remote-work-balanced-view" is published/);
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("refuses to return a published prompt to draft", async () => {
    const before = await snapshot(temp, mod);
    const message = await refusal(
      importWriting(temp, mod, (prompts) => {
        prompts["task-1-commuting-linton"]!.status = "draft";
        prompts["task-1-commuting-linton"]!.review = { author: "claude" };
      }),
    );
    expect(message).toMatch(
      /writing prompt "task-1-commuting-linton" was published and can't return to draft/,
    );
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("keeps a draft prompt that learners have attempts on, until it is retired", async () => {
    const s = mod.schema;
    const userId = `user-${randomUUID().slice(0, 8)}`;
    await temp.db
      .insert(s.users)
      .values({ id: userId, name: "Learner", email: `${userId}@x.test` });
    await temp.db
      .insert(s.writingAttempts)
      .values({ userId, promptId: "task-1-household-energy", draft: "Some words." });

    const message = await refusal(
      importWriting(temp, mod, (prompts) => {
        delete prompts["task-1-household-energy"];
      }),
    );
    expect(message).toMatch(
      /writing prompt "task-1-household-energy" is a draft with 1 learner attempt, so it can't be deleted: keep its file with status: retired/,
    );
    const kept = await snapshot(temp, mod);
    expect(kept.prompts.find((row) => row.id === "task-1-household-energy")?.status).toBe("draft");

    expect(
      await importWriting(temp, mod, (prompts) => {
        prompts["task-1-household-energy"]!.status = "retired";
      }),
    ).toMatchObject({ status: "imported" });
    const [prompt] = await temp.db
      .select()
      .from(s.writingPrompts)
      .where(eq(s.writingPrompts.id, "task-1-household-energy"));
    expect(prompt!.status).toBe("retired");
    const attempts = await temp.db
      .select()
      .from(s.writingAttempts)
      .where(eq(s.writingAttempts.userId, userId));
    expect(attempts).toHaveLength(1);
  });
});

describe.skipIf(!hasDatabase)("Writing import: removing and replacing", () => {
  let temp: Temp;
  let mod: Modules;

  const asDraft = (prompts: Record<string, Data>) => {
    prompts["task-1-commuting-linton"]!.status = "draft";
    prompts["task-1-commuting-linton"]!.review = { author: "claude" };
  };

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
  });

  afterAll(async () => {
    await temp?.drop();
  });

  async function ids() {
    const { prompts, answers } = await snapshot(temp, mod);
    return { prompts: prompts.map((row) => row.id), answers: answers.map((row) => row.id) };
  }

  it("deletes a draft prompt and its draft answer when their files go, answer first", async () => {
    await importWriting(temp, mod, asDraft);
    expect((await ids()).answers).toContain("task-1-commuting-linton-overview");

    await importWriting(temp, mod, (prompts, answers) => {
      delete prompts["task-1-commuting-linton"];
      delete answers["task-1-commuting-linton-overview"];
    });
    const after = await ids();
    expect(after.prompts).not.toContain("task-1-commuting-linton");
    expect(after.answers).toEqual(["task-2-remote-work-balanced-view"]);
  });

  it("deletes a draft prompt with no answers when its file goes", async () => {
    await importWriting(temp, mod, (prompts, answers) => {
      delete prompts["task-1-commuting-linton"];
      delete answers["task-1-commuting-linton-overview"];
      delete prompts["task-1-library-visits"];
    });
    expect((await ids()).prompts).not.toContain("task-1-library-visits");
  });

  it("sets and clears replaced_by", async () => {
    const hybrid = (status: string, replacedBy?: string) => (prompts: Record<string, Data>) => {
      prompts["task-2-hybrid-offices"] = {
        ...prompts["task-2-remote-work"],
        id: "task-2-hybrid-offices",
        title: "Offices for part of the week",
        prompt:
          "Some companies now ask staff to come to the office on fixed days only. Is this a positive or negative development?",
        status,
        ...(replacedBy && { replaced_by: replacedBy }),
      };
    };
    const stored = async () => {
      const s = mod.schema;
      const [row] = await temp.db
        .select()
        .from(s.writingPrompts)
        .where(eq(s.writingPrompts.id, "task-2-hybrid-offices"));
      return row!;
    };

    await importWriting(temp, mod, hybrid("published"));
    expect(await stored()).toMatchObject({ status: "published", replacedBy: null });
    await importWriting(temp, mod, hybrid("retired", "task-2-remote-work"));
    expect(await stored()).toMatchObject({
      status: "retired",
      replacedBy: "task-2-remote-work",
    });
    await importWriting(temp, mod, hybrid("retired"));
    expect(await stored()).toMatchObject({ status: "retired", replacedBy: null });
  });
});

describe.skipIf(!hasDatabase)("Writing import: the real content", () => {
  let temp: Temp;
  let mod: Modules;

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("imports every authored prompt and model answer, then has nothing to do", async () => {
    const content = await loadPublishedContent();
    const result = await mod.importer.importContent(temp.db, content);
    expect(result.status).toBe("imported");
    const { prompts, answers } = await snapshot(temp, mod);
    expect(prompts).toHaveLength(content.writingPrompts.length);
    expect(answers).toHaveLength(content.writingModelAnswers.length);
    expect(prompts.filter((row) => row.taskType === "task_2" && !row.essayType)).toEqual([]);
    expect(result.counts).toMatchObject({
      writingPrompts: content.writingPrompts.length,
      writingModelAnswers: content.writingModelAnswers.length,
    });

    expect((await mod.importer.importContent(temp.db, content)).status).toBe("unchanged");
  });
});
