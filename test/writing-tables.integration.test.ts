import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  ESSAY_TYPES,
  WRITING_ATTEMPT_LIMITS,
  WRITING_ATTEMPT_STATUSES,
  WRITING_DIFFICULTIES,
  WRITING_TASK_TYPES,
} from "@/writing/schema/vocabulary";

import { createTempDatabase } from "./temp-database";

/**
 * The Writing Lab tables (migration 0009, P8.9a) against PostgreSQL: the enums match the
 * vocabulary, the migration applies to a database that already holds learner data without
 * touching it, and the constraints guard what the endpoints will validate. Each describe block
 * has its own throwaway database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Temp = Awaited<ReturnType<typeof createTempDatabase>>;
type Schema = typeof import("@/server/db/schema");

/** The constraint a failed statement broke, or undefined if it succeeded. */
async function brokenConstraint(statement: PromiseLike<unknown>): Promise<string | undefined> {
  try {
    await statement;
    return undefined;
  } catch (error) {
    const cause = (error as { cause?: { constraint_name?: string } }).cause;
    return cause?.constraint_name ?? String(error);
  }
}

const id = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;

describe.skipIf(!hasDatabase)("writing tables on a fresh database (PostgreSQL)", () => {
  let temp: Temp;

  beforeAll(async () => {
    temp = await createTempDatabase();
  });

  afterAll(async () => {
    await temp?.drop();
  });

  async function enumValues(name: string) {
    const rows = await temp.db.execute<{ value: string }>(sql`
      select e.enumlabel as value from pg_enum e join pg_type t on t.oid = e.enumtypid
        where t.typname = ${name} order by e.enumsortorder
    `);
    return rows.map((row) => row.value);
  }

  it("creates the enums from the writing vocabulary", async () => {
    expect(await enumValues("writing_task_type")).toEqual([...WRITING_TASK_TYPES]);
    expect(await enumValues("writing_essay_type")).toEqual([...ESSAY_TYPES]);
    expect(await enumValues("writing_difficulty")).toEqual([...WRITING_DIFFICULTIES]);
    expect(await enumValues("writing_attempt_status")).toEqual([...WRITING_ATTEMPT_STATUSES]);
  });

  it("creates the four tables", async () => {
    const rows = await temp.db.execute<{ name: string }>(sql`
      select table_name as name from information_schema.tables
        where table_schema = 'public' and table_name like 'writing_%' order by table_name
    `);
    expect(rows.map((row) => row.name)).toEqual([
      "writing_assessments",
      "writing_attempts",
      "writing_model_answers",
      "writing_prompts",
    ]);
  });
});

describe.skipIf(!hasDatabase)("writing tables on a database with learner data (PostgreSQL)", () => {
  let temp: Temp;
  const userId = id("user");
  const tables = [
    "users",
    "content_sources",
    "language_items",
    "senses",
    "saved_senses",
    "review_cards",
    "review_log",
    "learner_profiles",
    "request_limits",
  ];

  beforeAll(async () => {
    temp = await createTempDatabase({ upTo: "0008_sense_has_exercise" });
  });

  afterAll(async () => {
    await temp?.drop();
  });

  async function snapshot() {
    const result: Record<string, unknown[]> = {};
    for (const table of tables) {
      result[table] = [...(await temp.db.execute(sql.raw(`select * from "${table}" order by 1`)))];
    }
    return result;
  }

  it("applies migration 0009 without changing existing rows", async () => {
    const { db } = temp;
    // Raw SQL in the 0008 shape, so later schema changes can't break this setup.
    await db.execute(sql`
      insert into users (id, name, email) values (${userId}, 'Learner', ${`${userId}@example.test`})
    `);
    await db.execute(sql`
      insert into content_sources (id, name, kind, licence, permitted_uses)
        values ('editorial-it', 'Editorial', 'editorial', 'All rights reserved', '{definitions}')
    `);
    await db.execute(sql`
      insert into language_items (id, slug, kind, headword, normalized, status, source_id, authored_by)
        values ('crucial', 'crucial', 'word', 'crucial', 'crucial', 'published', 'editorial-it', 'claude')
    `);
    await db.execute(sql`
      insert into senses (id, item_id, position, definition, part_of_speech, cefr, registers, skills,
          ielts_relevance, ielts_tasks, best_when)
        values ('crucial.essential', 'crucial', 1, 'extremely important', 'adjective', 'B2',
          '{academic}', '{writing}', 'core', '{writing-2}', 'something decides an outcome')
    `);
    await db.execute(
      sql`insert into saved_senses (user_id, sense_id) values (${userId}, 'crucial.essential')`,
    );
    const cardId = randomUUID();
    await db.execute(sql`
      insert into review_cards (id, user_id, sense_id, box, due_at, reviews)
        values (${cardId}, ${userId}, 'crucial.essential', 1, now(), 1)
    `);
    await db.execute(sql`
      insert into review_log (user_id, card_id, sense_id, review_number, exercise_id, exercise_type,
          outcome, answer_match, expected, box_before, box_after, due_after)
        values (${userId}, ${cardId}, 'crucial.essential', 1, 'term:ex1', 'term', 'correct',
          'expected', 'crucial', 0, 1, now())
    `);
    await db.execute(sql`
      insert into learner_profiles (user_id, target_band, focus_skill) values (${userId}, 7.5, 'writing')
    `);
    await db.execute(sql`
      insert into request_limits (user_id, action, window_start, count)
        values (${userId}, 'bank_write', now(), 3)
    `);

    const before = await snapshot();
    await migrate(db, { migrationsFolder: "drizzle" });
    expect(await snapshot()).toEqual(before);
  });

  it("stores a prompt, an attempt and an assessment for the existing user", async () => {
    const { db } = temp;
    await db.execute(sql`
      insert into writing_prompts (id, task_type, title, prompt, instructions, topic, difficulty,
          minimum_words, suggested_minutes, status, source_id, authored_by)
        values ('task-2-it', 'task_2', 'Title', 'Prompt', 'Instructions', 'work', 'beginner',
          250, 40, 'draft', 'editorial-it', 'claude')
    `);
    const [attempt] = await db.execute<{ id: string }>(sql`
      insert into writing_attempts (user_id, prompt_id) values (${userId}, 'task-2-it') returning id
    `);
    await db.execute(sql`
      insert into writing_assessments (attempt_id, user_id, task_achievement_response,
          coherence_cohesion, lexical_resource, grammar_accuracy)
        values (${attempt!.id}, ${userId}, 6, 7, 6, 7)
    `);
    const [count] = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from writing_assessments where user_id = ${userId}`,
    );
    expect(count!.n).toBe(1);
  });
});

describe.skipIf(!hasDatabase)("writing table constraints (PostgreSQL)", () => {
  let temp: Temp;
  let s: Schema;
  const sourceId = id("source");
  const userId = id("user");
  const otherUserId = id("user");
  const taskOne = id("task-1");
  const taskTwo = id("task-2");

  const visual = { kind: "line", title: "A chart" } as never;

  function prompt(overrides: Partial<Schema["writingPrompts"]["$inferInsert"]> = {}) {
    return {
      id: id("task-2"),
      taskType: "task_2" as const,
      title: "Title",
      prompt: "Prompt",
      instructions: "Instructions",
      topic: "work" as const,
      difficulty: "intermediate" as const,
      minimumWords: 250,
      suggestedMinutes: 40,
      status: "draft" as const,
      sourceId,
      authoredBy: "claude",
      ...overrides,
    };
  }

  async function newAttempt(values: Partial<Schema["writingAttempts"]["$inferInsert"]> = {}) {
    const [row] = await temp.db
      .insert(s.writingAttempts)
      .values({ userId, promptId: taskTwo, ...values })
      .returning();
    return row!;
  }

  function assessment(
    attemptId: string,
    values: Partial<Schema["writingAssessments"]["$inferInsert"]> = {},
  ) {
    return temp.db.insert(s.writingAssessments).values({
      attemptId,
      userId,
      taskAchievementResponse: 6,
      coherenceCohesion: 6,
      lexicalResource: 6,
      grammarAccuracy: 6,
      ...values,
    });
  }

  beforeAll(async () => {
    temp = await createTempDatabase();
    s = await import("@/server/db/schema");
    await temp.db.insert(s.contentSources).values({
      id: sourceId,
      name: "Editorial",
      kind: "editorial",
      licence: "All rights reserved",
      permittedUses: ["definitions"],
    });
    for (const user of [userId, otherUserId]) {
      await temp.db
        .insert(s.users)
        .values({ id: user, name: "Learner", email: `${user}@example.test` });
    }
    await temp.db.insert(s.writingPrompts).values([
      prompt({
        id: taskOne,
        taskType: "task_1",
        minimumWords: 150,
        suggestedMinutes: 20,
        visual,
      }),
      prompt({ id: taskTwo }),
    ]);
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("requires a visual for Task 1 and refuses one for Task 2", async () => {
    expect(
      await brokenConstraint(
        temp.db.insert(s.writingPrompts).values(prompt({ taskType: "task_1", visual: null })),
      ),
    ).toBe("writing_prompts_visual_task");
    expect(
      await brokenConstraint(temp.db.insert(s.writingPrompts).values(prompt({ visual }))),
    ).toBe("writing_prompts_visual_task");
  });

  it("takes an essay type on Task 2 only, and doesn't require one", async () => {
    for (const essayType of ["opinion", null] as const) {
      expect(
        await brokenConstraint(temp.db.insert(s.writingPrompts).values(prompt({ essayType }))),
      ).toBeUndefined();
    }
    expect(
      await brokenConstraint(
        temp.db
          .insert(s.writingPrompts)
          .values(prompt({ taskType: "task_1", visual, essayType: "opinion" })),
      ),
    ).toBe("writing_prompts_essay_type_task");
  });

  it("requires a positive word minimum and time", async () => {
    expect(
      await brokenConstraint(temp.db.insert(s.writingPrompts).values(prompt({ minimumWords: 0 }))),
    ).toBe("writing_prompts_positive");
    expect(
      await brokenConstraint(
        temp.db.insert(s.writingPrompts).values(prompt({ suggestedMinutes: 0 })),
      ),
    ).toBe("writing_prompts_positive");
  });

  it("starts an attempt as an empty draft at revision 0", async () => {
    const attempt = await newAttempt();
    expect(attempt).toMatchObject({
      revision: 0,
      status: "draft",
      draft: "",
      elapsedSeconds: 0,
      wordCount: 0,
      completedAt: null,
    });
    expect(attempt.startedAt).toBeInstanceOf(Date);
  });

  it("refuses negative counters", async () => {
    for (const values of [{ revision: -1 }, { elapsedSeconds: -1 }, { wordCount: -1 }]) {
      expect(await brokenConstraint(newAttempt(values))).toBe("writing_attempts_counts");
    }
  });

  it("caps the draft at WRITING_ATTEMPT_LIMITS.draftChars", async () => {
    const limit = WRITING_ATTEMPT_LIMITS.draftChars;
    expect((await newAttempt({ draft: "a".repeat(limit) })).draft).toHaveLength(limit);
    expect(await brokenConstraint(newAttempt({ draft: "a".repeat(limit + 1) }))).toBe(
      "writing_attempts_lengths",
    );
    expect(
      await brokenConstraint(
        newAttempt({ title: "t".repeat(WRITING_ATTEMPT_LIMITS.titleChars + 1) }),
      ),
    ).toBe("writing_attempts_lengths");
  });

  it("ties the completion time to the status", async () => {
    expect(await brokenConstraint(newAttempt({ status: "completed" }))).toBe(
      "writing_attempts_completion",
    );
    expect(await brokenConstraint(newAttempt({ completedAt: new Date() }))).toBe(
      "writing_attempts_completion",
    );
    const done = await newAttempt({ status: "completed", completedAt: new Date() });
    expect(done.status).toBe("completed");
  });

  it("keeps ratings between 1 and 9 and keeps every assessment", async () => {
    const attempt = await newAttempt();
    expect(await brokenConstraint(assessment(attempt.id, { lexicalResource: 0 }))).toBe(
      "writing_assessments_score_range",
    );
    expect(await brokenConstraint(assessment(attempt.id, { grammarAccuracy: 10 }))).toBe(
      "writing_assessments_score_range",
    );
    await assessment(attempt.id, { taskAchievementResponse: 1 });
    await assessment(attempt.id, { taskAchievementResponse: 9 });
    const rows = await temp.db
      .select()
      .from(s.writingAssessments)
      .where(eq(s.writingAssessments.attemptId, attempt.id));
    expect(rows).toHaveLength(2);
  });

  it("caps assessment notes at WRITING_ATTEMPT_LIMITS.notesChars", async () => {
    const attempt = await newAttempt();
    const limit = WRITING_ATTEMPT_LIMITS.notesChars;
    expect(
      await brokenConstraint(assessment(attempt.id, { notes: "n".repeat(limit) })),
    ).toBeUndefined();
    expect(await brokenConstraint(assessment(attempt.id, { notes: "n".repeat(limit + 1) }))).toBe(
      "writing_assessments_notes_length",
    );
  });

  it("refuses an assessment whose owner isn't the attempt's owner", async () => {
    const attempt = await newAttempt();
    expect(await brokenConstraint(assessment(attempt.id, { userId: otherUserId }))).toBe(
      "writing_assessments_attempt_owner_fk",
    );
  });

  it("keeps editorial bands to 6–9 in half steps", async () => {
    const answer = (band: string) =>
      temp.db.insert(s.writingModelAnswers).values({
        id: id(`${taskTwo}-answer`),
        promptId: taskTwo,
        content: "An answer.",
        annotations: [],
        editorialBandLabel: band,
        status: "draft",
        sourceId,
        authoredBy: "claude",
      });
    expect(await brokenConstraint(answer("5.5"))).toBe("writing_model_answers_band_range");
    expect(await brokenConstraint(answer("8.25"))).toBe("writing_model_answers_band_range");
    expect(await brokenConstraint(answer("8.5"))).toBeUndefined();
  });

  it("refuses to delete a prompt that has attempts or model answers", async () => {
    await newAttempt();
    expect(
      await brokenConstraint(
        temp.db.delete(s.writingPrompts).where(eq(s.writingPrompts.id, taskTwo)),
      ),
    ).toBe("writing_attempts_prompt_id_writing_prompts_id_fk");

    const answered = id("task-2");
    await temp.db.insert(s.writingPrompts).values(prompt({ id: answered }));
    await temp.db.insert(s.writingModelAnswers).values({
      id: `${answered}-answer`,
      promptId: answered,
      content: "An answer.",
      annotations: [],
      status: "draft",
      sourceId,
      authoredBy: "claude",
    });
    expect(
      await brokenConstraint(
        temp.db.delete(s.writingPrompts).where(eq(s.writingPrompts.id, answered)),
      ),
    ).toBe("writing_model_answers_prompt_id_writing_prompts_id_fk");
  });

  it("removes a user's attempts and assessments with the user, and keeps the content", async () => {
    const leaving = id("user");
    await temp.db
      .insert(s.users)
      .values({ id: leaving, name: "Leaving", email: `${leaving}@example.test` });
    const attempt = await newAttempt({ userId: leaving });
    await assessment(attempt.id, { userId: leaving });

    await temp.db.delete(s.users).where(eq(s.users.id, leaving));

    const attempts = await temp.db
      .select()
      .from(s.writingAttempts)
      .where(eq(s.writingAttempts.userId, leaving));
    const assessments = await temp.db
      .select()
      .from(s.writingAssessments)
      .where(eq(s.writingAssessments.userId, leaving));
    expect(attempts).toEqual([]);
    expect(assessments).toEqual([]);
    const prompts = await temp.db
      .select()
      .from(s.writingPrompts)
      .where(eq(s.writingPrompts.id, taskTwo));
    expect(prompts).toHaveLength(1);
  });
});
