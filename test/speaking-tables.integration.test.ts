import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  SPEAKING_ATTEMPT_LIMITS,
  SPEAKING_AUDIO_STORAGE_TYPES,
  SPEAKING_DIFFICULTIES,
  SPEAKING_PARTS,
} from "@/speaking/schema/vocabulary";

import { createTempDatabase } from "./temp-database";

/**
 * The Speaking Lab tables and the Phase 8 request limits (migration 0010, P8.9b) against
 * PostgreSQL: the enums match the vocabulary, the migration applies to a database that already
 * holds learner and writing data without touching it, the new limited actions are usable once it
 * has committed, and the constraints guard what the endpoints will validate. Each describe block
 * has its own throwaway database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Temp = Awaited<ReturnType<typeof createTempDatabase>>;
type Schema = typeof import("@/server/db/schema");

const NEW_ACTIONS = [
  "writing_attempt_write",
  "writing_draft_save",
  "writing_analyze",
  "speaking_attempt_write",
] as const;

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

describe.skipIf(!hasDatabase)("speaking tables on a fresh database (PostgreSQL)", () => {
  let temp: Temp;
  let s: Schema;

  beforeAll(async () => {
    temp = await createTempDatabase();
    s = await import("@/server/db/schema");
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

  it("creates the enums from the speaking vocabulary", async () => {
    expect(await enumValues("speaking_part")).toEqual([...SPEAKING_PARTS]);
    expect(await enumValues("speaking_difficulty")).toEqual([...SPEAKING_DIFFICULTIES]);
    expect(await enumValues("speaking_audio_storage_type")).toEqual([
      ...SPEAKING_AUDIO_STORAGE_TYPES,
    ]);
  });

  it("appends the Phase 8 limited actions after the existing ones", async () => {
    const expected = ["bank_write", "review_answer", ...NEW_ACTIONS];
    // Later phases append after these (Reading in Phase 31).
    expect(s.limitedAction.enumValues.slice(0, expected.length)).toEqual(expected);
    expect(await enumValues("limited_action")).toEqual(s.limitedAction.enumValues);
  });

  it("creates the Speaking tables", async () => {
    const rows = await temp.db.execute<{ name: string }>(sql`
      select table_name as name from information_schema.tables
        where table_schema = 'public' and table_name like 'speaking_%' order by table_name
    `);
    expect(rows.map((row) => row.name)).toEqual([
      "speaking_attempts",
      "speaking_model_answers",
      "speaking_questions",
    ]);
  });
});

describe.skipIf(!hasDatabase)(
  "speaking tables on a database with learner data (PostgreSQL)",
  () => {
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
      "writing_prompts",
      "writing_attempts",
      "writing_assessments",
    ];

    beforeAll(async () => {
      temp = await createTempDatabase({ upTo: "0009_writing_tables" });
    });

    afterAll(async () => {
      await temp?.drop();
    });

    async function snapshot() {
      const result: Record<string, unknown[]> = {};
      for (const table of tables) {
        result[table] = [
          ...(await temp.db.execute(sql.raw(`select * from "${table}" order by 1`))),
        ];
      }
      return result;
    }

    it("applies migration 0010 without changing existing rows", async () => {
      const { db } = temp;
      // Raw SQL in the 0009 shape, so later schema changes can't break this setup.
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
      insert into learner_profiles (user_id, target_band, focus_skill) values (${userId}, 7.5, 'speaking')
    `);
      await db.execute(sql`
      insert into request_limits (user_id, action, window_start, count)
        values (${userId}, 'bank_write', now(), 3)
    `);
      await db.execute(sql`
      insert into writing_prompts (id, task_type, title, prompt, instructions, topic, difficulty,
          minimum_words, suggested_minutes, status, source_id, authored_by)
        values ('task-2-it', 'task_2', 'Title', 'Prompt', 'Instructions', 'work', 'beginner',
          250, 40, 'draft', 'editorial-it', 'claude')
    `);
      const [attempt] = await db.execute<{ id: string }>(sql`
      insert into writing_attempts (user_id, prompt_id, draft, revision, word_count)
        values (${userId}, 'task-2-it', 'A first paragraph.', 2, 3) returning id
    `);
      await db.execute(sql`
      insert into writing_assessments (attempt_id, user_id, task_achievement_response,
          coherence_cohesion, lexical_resource, grammar_accuracy)
        values (${attempt!.id}, ${userId}, 6, 7, 6, 7)
    `);

      const before = await snapshot();
      await migrate(db, { migrationsFolder: "drizzle" });
      // Migration 0012, applied after it, adds an empty column to prompts (P18.2).
      const prompts = before.writing_prompts as Record<string, unknown>[];
      expect(await snapshot()).toEqual({
        ...before,
        writing_prompts: prompts.map((row) => ({ ...row, essay_type: null })),
      });
    });

    it("counts the new actions for the existing user once the migration has committed", async () => {
      const { db } = temp;
      for (const action of NEW_ACTIONS) {
        await db.execute(sql`
        insert into request_limits (user_id, action, window_start, count)
          values (${userId}, ${action}, now(), 1)
      `);
      }
      const rows = await db.execute<{ action: string }>(sql`
      select action::text as action from request_limits where user_id = ${userId}
          order by request_limits.action
    `);
      expect(rows.map((row) => row.action)).toEqual(["bank_write", ...NEW_ACTIONS]);
    });

    it("stores a Part 2 card, a linked Part 3 question and an attempt for the existing user", async () => {
      const { db } = temp;
      await db.execute(sql`
      insert into speaking_questions (id, part, topic, difficulty, question, cue_card_points,
          follow_up_questions, preparation_seconds, speaking_seconds, status, source_id, authored_by)
        values ('part-2-it', 'part_2', 'work', 'intermediate', 'Describe a job.',
          '["what it was", "why"]', '[]', 60, 120, 'draft', 'editorial-it', 'claude')
    `);
      await db.execute(sql`
      insert into speaking_questions (id, part, topic, difficulty, question, related_question_id,
          follow_up_questions, preparation_seconds, speaking_seconds, status, source_id, authored_by)
        values ('part-3-it', 'part_3', 'work', 'advanced', 'Why do jobs change?', 'part-2-it',
          '[]', 0, 60, 'draft', 'editorial-it', 'claude')
    `);
      await db.execute(sql`
      insert into speaking_attempts (user_id, question_id, transcript, duration_seconds)
        values (${userId}, 'part-3-it', 'Jobs change because…', 45)
    `);
      const [count] = await db.execute<{ n: number }>(
        sql`select count(*)::int as n from speaking_attempts where user_id = ${userId}`,
      );
      expect(count!.n).toBe(1);
    });
  },
);

describe.skipIf(!hasDatabase)("speaking table constraints (PostgreSQL)", () => {
  let temp: Temp;
  let s: Schema;
  const sourceId = id("source");
  const userId = id("user");
  const partOne = id("part-1");
  const partTwo = id("part-2");

  type QuestionInsert = Schema["speakingQuestions"]["$inferInsert"];
  type AttemptInsert = Schema["speakingAttempts"]["$inferInsert"];

  const shapes: Record<"part_1" | "part_2" | "part_3", Partial<QuestionInsert>> = {
    part_1: { part: "part_1", cueCardPoints: null, preparationSeconds: 0, speakingSeconds: 30 },
    part_2: {
      part: "part_2",
      cueCardPoints: ["what", "where", "why"],
      preparationSeconds: 60,
      speakingSeconds: 120,
    },
    part_3: {
      part: "part_3",
      cueCardPoints: null,
      relatedQuestionId: partTwo,
      preparationSeconds: 0,
      speakingSeconds: 60,
    },
  };

  function question(part: keyof typeof shapes, overrides: Partial<QuestionInsert> = {}) {
    return {
      id: id(part.replace("_", "-")),
      topic: "work" as const,
      difficulty: "intermediate" as const,
      question: "A question?",
      followUpQuestions: [],
      status: "draft" as const,
      sourceId,
      authoredBy: "claude",
      ...shapes[part],
      ...overrides,
    } as QuestionInsert;
  }

  const insertQuestion = (part: keyof typeof shapes, overrides: Partial<QuestionInsert> = {}) =>
    temp.db.insert(s.speakingQuestions).values(question(part, overrides));

  async function newAttempt(values: Partial<AttemptInsert> = {}) {
    const [row] = await temp.db
      .insert(s.speakingAttempts)
      .values({ userId, questionId: partOne, ...values })
      .returning();
    return row!;
  }

  const ratings = {
    fluencyRating: 6,
    vocabularyRating: 7,
    grammarRating: 6,
    pronunciationRating: 7,
  };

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
    await temp.db
      .insert(s.users)
      .values({ id: userId, name: "Learner", email: `${userId}@example.test` });
    await insertQuestion("part_1", { id: partOne });
    await insertQuestion("part_2", { id: partTwo });
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("keeps cue-card points to Part 2", async () => {
    expect(await brokenConstraint(insertQuestion("part_2", { cueCardPoints: null }))).toBe(
      "speaking_questions_cue_card_part",
    );
    expect(
      await brokenConstraint(insertQuestion("part_1", { cueCardPoints: ["a", "b", "c"] })),
    ).toBe("speaking_questions_cue_card_part");
  });

  it("links Part 3 questions, and only them, to a card", async () => {
    expect(await brokenConstraint(insertQuestion("part_3", { relatedQuestionId: null }))).toBe(
      "speaking_questions_related_part",
    );
    expect(await brokenConstraint(insertQuestion("part_1", { relatedQuestionId: partTwo }))).toBe(
      "speaking_questions_related_part",
    );
    expect(await brokenConstraint(insertQuestion("part_3"))).toBeUndefined();
  });

  it("gives preparation time to Part 2 only and needs speaking time", async () => {
    expect(await brokenConstraint(insertQuestion("part_2", { preparationSeconds: 0 }))).toBe(
      "speaking_questions_timings",
    );
    expect(await brokenConstraint(insertQuestion("part_1", { preparationSeconds: 60 }))).toBe(
      "speaking_questions_timings",
    );
    expect(await brokenConstraint(insertQuestion("part_1", { speakingSeconds: 0 }))).toBe(
      "speaking_questions_timings",
    );
  });

  it("refuses to delete a card that a Part 3 question follows", async () => {
    const card = id("part-2");
    await insertQuestion("part_2", { id: card });
    await insertQuestion("part_3", { relatedQuestionId: card });
    expect(
      await brokenConstraint(
        temp.db.delete(s.speakingQuestions).where(eq(s.speakingQuestions.id, card)),
      ),
    ).toBe("speaking_questions_related_question_fk");
  });

  it("refuses to delete a question that has attempts", async () => {
    const asked = id("part-1");
    await insertQuestion("part_1", { id: asked });
    await newAttempt({ questionId: asked });
    expect(
      await brokenConstraint(
        temp.db.delete(s.speakingQuestions).where(eq(s.speakingQuestions.id, asked)),
      ),
    ).toBe("speaking_attempts_question_id_speaking_questions_id_fk");
  });

  it("starts an attempt with no recording, transcript or ratings", async () => {
    expect(await newAttempt()).toMatchObject({
      durationSeconds: 0,
      transcript: null,
      audioStorageType: null,
      audioStorageKey: null,
      fluencyRating: null,
      vocabularyRating: null,
      grammarRating: null,
      pronunciationRating: null,
      notes: null,
    });
  });

  it("refuses a negative duration", async () => {
    expect(await brokenConstraint(newAttempt({ durationSeconds: -1 }))).toBe(
      "speaking_attempts_duration",
    );
  });

  it("stores the audio location and key together or not at all", async () => {
    expect(await brokenConstraint(newAttempt({ audioStorageType: "indexeddb" }))).toBe(
      "speaking_attempts_audio_pair",
    );
    expect(await brokenConstraint(newAttempt({ audioStorageKey: randomUUID() }))).toBe(
      "speaking_attempts_audio_pair",
    );
    const recorded = await newAttempt({
      audioStorageType: "indexeddb",
      audioStorageKey: randomUUID(),
      durationSeconds: 95,
    });
    expect(recorded.audioStorageType).toBe("indexeddb");
  });

  it("keeps ratings between 1 and 9", async () => {
    expect(await brokenConstraint(newAttempt({ ...ratings, fluencyRating: 0 }))).toBe(
      "speaking_attempts_rating_range",
    );
    expect(await brokenConstraint(newAttempt({ ...ratings, pronunciationRating: 10 }))).toBe(
      "speaking_attempts_rating_range",
    );
  });

  it("takes all four ratings or none", async () => {
    expect(await brokenConstraint(newAttempt({ fluencyRating: 6, vocabularyRating: 7 }))).toBe(
      "speaking_attempts_ratings_complete",
    );
    const rated = await newAttempt({ ...ratings, fluencyRating: 1, grammarRating: 9 });
    expect(rated).toMatchObject({ fluencyRating: 1, grammarRating: 9 });
  });

  it("caps the transcript, notes and key at SPEAKING_ATTEMPT_LIMITS", async () => {
    const { transcriptChars, notesChars, audioKeyChars } = SPEAKING_ATTEMPT_LIMITS;
    const audio = (length: number) => ({
      audioStorageType: "indexeddb" as const,
      audioStorageKey: "k".repeat(length),
    });
    expect(await brokenConstraint(newAttempt({ transcript: "t".repeat(transcriptChars) }))).toBe(
      undefined,
    );
    expect(await brokenConstraint(newAttempt({ notes: "n".repeat(notesChars) }))).toBe(undefined);
    expect(await brokenConstraint(newAttempt(audio(audioKeyChars)))).toBe(undefined);
    expect(
      await brokenConstraint(newAttempt({ transcript: "t".repeat(transcriptChars + 1) })),
    ).toBe("speaking_attempts_lengths");
    expect(await brokenConstraint(newAttempt({ notes: "n".repeat(notesChars + 1) }))).toBe(
      "speaking_attempts_lengths",
    );
    expect(await brokenConstraint(newAttempt(audio(audioKeyChars + 1)))).toBe(
      "speaking_attempts_lengths",
    );
  });

  it("removes a user's attempts with the user, and keeps the questions", async () => {
    const leaving = id("user");
    await temp.db
      .insert(s.users)
      .values({ id: leaving, name: "Leaving", email: `${leaving}@example.test` });
    await newAttempt({ userId: leaving });
    await newAttempt({ userId: leaving, questionId: partTwo, ...ratings });

    await temp.db.delete(s.users).where(eq(s.users.id, leaving));

    const attempts = await temp.db
      .select()
      .from(s.speakingAttempts)
      .where(eq(s.speakingAttempts.userId, leaving));
    expect(attempts).toEqual([]);
    const questions = await temp.db
      .select()
      .from(s.speakingQuestions)
      .where(eq(s.speakingQuestions.id, partOne));
    expect(questions).toHaveLength(1);
  });
});
