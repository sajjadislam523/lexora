import { randomUUID } from "node:crypto";

import { asc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixtureContent, toFiles } from "./content-fixture";
import { loadPublishedContent } from "./published-content";
import { questionFiles, speakingQuestionFixtures } from "./speaking-question-fixture";
import { createTempDatabase } from "./temp-database";

/**
 * Importing Speaking questions (P8.10b) into a throwaway PostgreSQL database: every field reaches
 * its column, a repeated import changes nothing, published questions can't disappear or return to
 * draft, a draft question with learner attempts can't be deleted, drafts go when their files do
 * (Part 3 first, after a kept Part 3 question has moved to another card), and a card and its
 * Part 3 question can arrive together. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Data = Record<string, unknown>;
type Mutate = (questions: Record<string, Data>) => void;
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
  const questions = speakingQuestionFixtures();
  mutate?.(questions);
  const result = mod.validate.validateContent([
    ...toFiles(fixtureContent()),
    ...questionFiles(questions),
  ]);
  if (!result.ok) throw new Error(result.issues.map(mod.validate.formatIssue).join("\n"));
  return result.content;
}

function importSpeaking(temp: Temp, mod: Modules, mutate?: Mutate, force = false) {
  return mod.importer.importContent(temp.db, validated(mod, mutate), { force });
}

/** Every question, plus the number of releases, for "nothing changed" comparisons. */
async function snapshot(temp: Temp, mod: Modules) {
  const s = mod.schema;
  const [releases] = await temp.db.execute<{ n: number }>(
    sql`select count(*)::int as n from content_releases`,
  );
  return {
    questions: await temp.db
      .select()
      .from(s.speakingQuestions)
      .orderBy(asc(s.speakingQuestions.id)),
    releases: releases!.n,
  };
}

async function stored(temp: Temp, mod: Modules, id: string) {
  const s = mod.schema;
  const [row] = await temp.db
    .select()
    .from(s.speakingQuestions)
    .where(eq(s.speakingQuestions.id, id));
  return row;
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

describe.skipIf(!hasDatabase)("Speaking import: mapping and repeat imports", () => {
  let temp: Temp;
  let mod: Modules;

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("writes every question with its fields", async () => {
    const result = await importSpeaking(temp, mod);
    expect(result).toMatchObject({ status: "imported", counts: { speakingQuestions: 6 } });

    const { questions } = await snapshot(temp, mod);
    expect(questions.map((row) => row.id)).toEqual(Object.keys(speakingQuestionFixtures()).sort());
    const fixtures = speakingQuestionFixtures();
    const row = (id: string) => questions.find((question) => question.id === id)!;

    expect(row("part-1-morning-routines")).toMatchObject({
      part: "part_1",
      cueCardPoints: null,
      relatedQuestionId: null,
      followUpQuestions: fixtures["part-1-morning-routines"]!.follow_ups,
      preparationSeconds: 0,
      speakingSeconds: 30,
      status: "published",
      reviewedBy: "owner",
      reviewedOn: "2026-12-14",
    });
    expect(row("part-1-bus-and-train")).toMatchObject({
      followUpQuestions: [],
      speakingSeconds: 45,
      status: "draft",
      reviewedBy: null,
    });
    expect(row("part-2-useful-skill")).toMatchObject({
      cueCardPoints: fixtures["part-2-useful-skill"]!.cue_card_points,
      preparationSeconds: 60,
      speakingSeconds: 120,
    });
    expect(row("part-3-practical-learning")).toMatchObject({
      relatedQuestionId: "part-2-useful-skill",
      preparationSeconds: 0,
      cueCardPoints: null,
    });
    expect(row("part-3-crowds").relatedQuestionId).toBe("part-2-busy-place");
  });

  it("changes nothing when the content is imported again", async () => {
    const before = await snapshot(temp, mod);
    expect(await importSpeaking(temp, mod)).toMatchObject({ status: "unchanged" });
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("touches no question on a forced import, and records the count", async () => {
    const before = await snapshot(temp, mod);
    const result = await importSpeaking(temp, mod, undefined, true);
    expect(result.status).toBe("imported");
    const after = await snapshot(temp, mod);
    expect(after.questions).toEqual(before.questions);
    expect(after.releases).toBe(before.releases + 1);

    const s = mod.schema;
    const [release] = await temp.db
      .select()
      .from(s.contentReleases)
      .where(eq(s.contentReleases.id, result.releaseId!));
    expect(release!.counts).toMatchObject({ speakingQuestions: 6 });
  });

  it("updates only the questions whose content changed", async () => {
    const before = await snapshot(temp, mod);
    await importSpeaking(temp, mod, (questions) => {
      questions["part-1-bus-and-train"]!.question = "How often do you travel by bus or train?";
      (questions["part-2-useful-skill"]!.cue_card_points as string[])[1] =
        "who showed you how, or how you worked it out";
    });
    const after = await snapshot(temp, mod);
    const changed = after.questions.filter(
      (row, index) => row.updatedAt.getTime() !== before.questions[index]!.updatedAt.getTime(),
    );
    expect(changed.map((row) => row.id)).toEqual(["part-1-bus-and-train", "part-2-useful-skill"]);
    expect(changed[0]!.question).toBe("How often do you travel by bus or train?");
    expect(changed[1]!.cueCardPoints![1]).toBe("who showed you how, or how you worked it out");

    await importSpeaking(temp, mod);
    expect((await stored(temp, mod, "part-1-bus-and-train"))!.question).toBe(
      speakingQuestionFixtures()["part-1-bus-and-train"]!.question,
    );
    expect((await stored(temp, mod, "part-2-useful-skill"))!.cueCardPoints).toEqual(
      speakingQuestionFixtures()["part-2-useful-skill"]!.cue_card_points,
    );
  });
});

describe.skipIf(!hasDatabase)("Speaking import: refusals", () => {
  let temp: Temp;
  let mod: Modules;

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
    await importSpeaking(temp, mod);
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("refuses an import in which a published question is missing", async () => {
    const before = await snapshot(temp, mod);
    const message = await refusal(
      importSpeaking(temp, mod, (questions) => {
        delete questions["part-1-morning-routines"];
      }),
    );
    expect(message).toMatch(
      /speaking question "part-1-morning-routines" is published but missing from content\/speaking\/part-1\/: set status: retired/,
    );
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("names each missing published question with its own part folder", async () => {
    const before = await snapshot(temp, mod);
    const message = await refusal(
      importSpeaking(temp, mod, (questions) => {
        delete questions["part-2-useful-skill"];
        delete questions["part-3-practical-learning"];
      }),
    );
    expect(message).toMatch(
      /speaking question "part-2-useful-skill" is published but missing from content\/speaking\/part-2\//,
    );
    expect(message).toMatch(
      /speaking question "part-3-practical-learning" is published but missing from content\/speaking\/part-3\//,
    );
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("refuses to return a published question to draft", async () => {
    const before = await snapshot(temp, mod);
    const message = await refusal(
      importSpeaking(temp, mod, (questions) => {
        questions["part-1-morning-routines"]!.status = "draft";
        questions["part-1-morning-routines"]!.review = { author: "claude" };
      }),
    );
    expect(message).toMatch(
      /speaking question "part-1-morning-routines" was published and can't return to draft/,
    );
    expect(await snapshot(temp, mod)).toEqual(before);
  });

  it("keeps a draft question that learners have attempts on, until it is retired", async () => {
    const s = mod.schema;
    const userId = `user-${randomUUID().slice(0, 8)}`;
    await temp.db
      .insert(s.users)
      .values({ id: userId, name: "Learner", email: `${userId}@x.test` });
    await temp.db.insert(s.speakingAttempts).values({ userId, questionId: "part-1-bus-and-train" });
    const before = await snapshot(temp, mod);

    const message = await refusal(
      importSpeaking(temp, mod, (questions) => {
        delete questions["part-1-bus-and-train"];
      }),
    );
    expect(message).toMatch(
      /speaking question "part-1-bus-and-train" is a draft with 1 learner attempt, so it can't be deleted: keep its file with status: retired/,
    );
    expect(await snapshot(temp, mod)).toEqual(before);

    expect(
      await importSpeaking(temp, mod, (questions) => {
        questions["part-1-bus-and-train"]!.status = "retired";
      }),
    ).toMatchObject({ status: "imported" });
    expect((await stored(temp, mod, "part-1-bus-and-train"))?.status).toBe("retired");
    const attempts = await temp.db
      .select()
      .from(s.speakingAttempts)
      .where(eq(s.speakingAttempts.userId, userId));
    expect(attempts).toHaveLength(1);
  });
});

describe.skipIf(!hasDatabase)("Speaking import: removing, moving and replacing", () => {
  let temp: Temp;
  let mod: Modules;

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
    await importSpeaking(temp, mod);
  });

  afterAll(async () => {
    await temp?.drop();
  });

  async function ids() {
    return (await snapshot(temp, mod)).questions.map((row) => row.id);
  }

  it("moves a draft Part 3 question off a draft card deleted in the same import", async () => {
    expect(
      await importSpeaking(temp, mod, (questions) => {
        questions["part-3-crowds"]!.related_question = "part-2-useful-skill";
        delete questions["part-2-busy-place"];
      }),
    ).toMatchObject({ status: "imported" });
    expect(await ids()).not.toContain("part-2-busy-place");
    expect((await stored(temp, mod, "part-3-crowds"))!.relatedQuestionId).toBe(
      "part-2-useful-skill",
    );
  });

  it("deletes a draft card together with its draft Part 3 question", async () => {
    await importSpeaking(temp, mod);
    expect(await ids()).toContain("part-2-busy-place");

    await importSpeaking(temp, mod, (questions) => {
      delete questions["part-2-busy-place"];
      delete questions["part-3-crowds"];
    });
    const after = await ids();
    expect(after).not.toContain("part-2-busy-place");
    expect(after).not.toContain("part-3-crowds");
  });

  it("deletes a draft Part 1 question when its file goes", async () => {
    await importSpeaking(temp, mod, (questions) => {
      delete questions["part-1-bus-and-train"];
    });
    expect(await ids()).not.toContain("part-1-bus-and-train");
  });

  it("adds a card and a Part 3 question that follows it in the same import", async () => {
    await importSpeaking(temp, mod, (questions) => {
      questions["part-2-new-card"] = {
        ...questions["part-2-busy-place"],
        id: "part-2-new-card",
        question: "Describe a market you like to walk around.",
        cue_card_points: [
          "where the market is",
          "what is sold there",
          "who you usually go with",
          "why you keep going back",
        ],
      };
      questions["part-3-new-card-discussion"] = {
        ...questions["part-3-crowds"],
        id: "part-3-new-card-discussion",
        related_question: "part-2-new-card",
        question: "Why do outdoor markets survive when so much shopping happens online?",
      };
    });
    expect(await stored(temp, mod, "part-2-new-card")).toMatchObject({ part: "part_2" });
    expect((await stored(temp, mod, "part-3-new-card-discussion"))!.relatedQuestionId).toBe(
      "part-2-new-card",
    );
  });

  it("sets and clears replaced_by", async () => {
    const weekend = (status: string, replacedBy?: string) => (questions: Record<string, Data>) => {
      questions["part-1-weekend-mornings"] = {
        ...questions["part-1-morning-routines"],
        id: "part-1-weekend-mornings",
        question: "Are your weekend mornings different from your weekday ones?",
        status,
        ...(replacedBy && { replaced_by: replacedBy }),
      };
    };

    await importSpeaking(temp, mod, weekend("published"));
    expect(await stored(temp, mod, "part-1-weekend-mornings")).toMatchObject({
      status: "published",
      replacedBy: null,
    });
    await importSpeaking(temp, mod, weekend("retired", "part-1-morning-routines"));
    expect(await stored(temp, mod, "part-1-weekend-mornings")).toMatchObject({
      status: "retired",
      replacedBy: "part-1-morning-routines",
    });
    await importSpeaking(temp, mod, weekend("retired"));
    expect(await stored(temp, mod, "part-1-weekend-mornings")).toMatchObject({
      status: "retired",
      replacedBy: null,
    });
  });
});

describe.skipIf(!hasDatabase)("Speaking import: the real content", () => {
  let temp: Temp;
  let mod: Modules;

  beforeAll(async () => {
    temp = await createTempDatabase();
    mod = await loadModules();
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("imports every authored question, linked to its card, then has nothing to do", async () => {
    const content = await loadPublishedContent();
    const result = await mod.importer.importContent(temp.db, content);
    expect(result.status).toBe("imported");
    expect(result.counts).toMatchObject({ speakingQuestions: content.speakingQuestions.length });

    const { questions } = await snapshot(temp, mod);
    expect(questions).toHaveLength(content.speakingQuestions.length);
    const cards = new Set(questions.filter((q) => q.part === "part_2").map((q) => q.id));
    const partThree = questions.filter((q) => q.part === "part_3");
    expect(partThree.length).toBeGreaterThan(0);
    for (const question of partThree) expect(cards.has(question.relatedQuestionId!)).toBe(true);

    expect((await mod.importer.importContent(temp.db, content)).status).toBe("unchanged");
  });
});
