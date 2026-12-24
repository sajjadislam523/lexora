import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PRACTICE_BLANKS } from "@/language/schema/vocabulary";

import { createTempDatabase } from "./temp-database";

/**
 * Migration 0011 (Phase 15, P15.2) against PostgreSQL: it only adds enum values, applies to a
 * database that already holds review data without touching it, and once it has committed the
 * review log takes every new exercise type and the `option` match. Its own throwaway database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Temp = Awaited<ReturnType<typeof createTempDatabase>>;

describe.skipIf(!hasDatabase)("migration 0011: practice types (PostgreSQL)", () => {
  let temp: Temp;
  const userId = `it-p15-${randomUUID()}`;
  const cardId = randomUUID();

  beforeAll(async () => {
    temp = await createTempDatabase({ upTo: "0010_speaking_tables_and_limits" });
  });

  afterAll(async () => {
    await temp?.drop();
  });

  async function enumValues(name: string) {
    const rows = await temp.db.execute<{ value: string }>(sql`
      select e.enumlabel as value from pg_enum e join pg_type t on t.oid = e.enumtypid
        where t.typname = ${name} order by e.enumsortorder`);
    return [...rows].map((row) => row.value);
  }

  async function snapshot() {
    const result: Record<string, unknown[]> = {};
    for (const table of ["users", "senses", "saved_senses", "review_cards", "review_log"]) {
      result[table] = [...(await temp.db.execute(sql.raw(`select * from "${table}" order by 1`)))];
    }
    return result;
  }

  it("applies without changing existing rows, and adds only enum values", async () => {
    const { db } = temp;
    // Raw SQL in the 0010 shape, so later schema changes can't break this setup.
    await db.execute(sql`
      insert into users (id, name, email) values (${userId}, 'Learner', ${`${userId}@example.test`})`);
    await db.execute(sql`
      insert into content_sources (id, name, kind, licence, permitted_uses)
        values ('editorial-it', 'Editorial', 'editorial', 'All rights reserved', '{definitions}')`);
    await db.execute(sql`
      insert into language_items (id, slug, kind, headword, normalized, status, source_id, authored_by)
        values ('crucial', 'crucial', 'word', 'crucial', 'crucial', 'published', 'editorial-it', 'claude')`);
    await db.execute(sql`
      insert into senses (id, item_id, position, definition, part_of_speech, cefr, registers, skills,
          ielts_relevance, ielts_tasks, best_when)
        values ('crucial.essential', 'crucial', 1, 'extremely important', 'adjective', 'B2',
          '{academic}', '{writing}', 'core', '{writing-2}', 'something decides an outcome')`);
    await db.execute(
      sql`insert into saved_senses (user_id, sense_id) values (${userId}, 'crucial.essential')`,
    );
    await db.execute(sql`
      insert into review_cards (id, user_id, sense_id, box, due_at, reviews)
        values (${cardId}, ${userId}, 'crucial.essential', 1, now(), 1)`);
    await db.execute(sql`
      insert into review_log (user_id, card_id, sense_id, review_number, exercise_id, exercise_type,
          outcome, answer_match, expected, box_before, box_after, due_after)
        values (${userId}, ${cardId}, 'crucial.essential', 1, 'term:ex1', 'term', 'correct',
          'expected', 'crucial', 0, 1, now())`);

    const before = await snapshot();
    expect(await enumValues("review_exercise_type")).toEqual(["term", "preposition", "mistake"]);

    await migrate(db, { migrationsFolder: "drizzle" });

    expect(await snapshot()).toEqual(before);
    expect(await enumValues("review_exercise_type")).toEqual([
      "term",
      "preposition",
      "mistake",
      "correction",
      "term_choice",
      "preposition_choice",
      "register",
      "word_order", // migration 0013
    ]);
    expect(await enumValues("answer_match")).toEqual([
      "expected",
      "form",
      "accepted",
      "mistake",
      "unrecognised",
      "option",
    ]);
    expect(await enumValues("practice_blank")).toEqual([...PRACTICE_BLANKS]);
  });

  it("records every new exercise type, and the option match, once it has committed", async () => {
    const types = ["correction", "term_choice", "preposition_choice", "register"];
    for (const [index, type] of types.entries()) {
      const match = type === "register" ? "option" : "mistake";
      await temp.db.execute(sql`
        insert into review_log (user_id, card_id, sense_id, review_number, exercise_id,
            exercise_type, outcome, answer_match, expected, box_before, box_after, due_after)
          values (${userId}, ${cardId}, 'crucial.essential', ${index + 2}, ${`${type}:x`},
            ${type}, 'incorrect', ${match}, 'crucial', 1, 1, now())`);
    }
    const logged = await temp.db.execute<{ type: string; match: string }>(sql`
      select exercise_type as type, answer_match as match from review_log
        where card_id = ${cardId} order by review_number`);
    expect([...logged].map((row) => row.type)).toEqual(["term", ...types]);
    expect([...logged].at(-1)?.match).toBe("option");
  });
});
