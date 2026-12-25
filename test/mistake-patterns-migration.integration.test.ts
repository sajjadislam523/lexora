import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTempDatabase } from "./temp-database";

/**
 * Migration 0014 (Phase 21) against PostgreSQL, in the order a release runs it: applied to a
 * database that already holds a mistake, it only adds an empty column. Its own throwaway database.
 */
describe.skipIf(!process.env.DATABASE_URL)("migration 0014: mistake patterns (PostgreSQL)", () => {
  let temp: Awaited<ReturnType<typeof createTempDatabase>>;

  beforeAll(async () => {
    temp = await createTempDatabase({ upTo: "0013_word_order" });
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("adds an empty column and changes no existing row", async () => {
    const { db } = temp;
    const rows = async () => [
      ...(await db.execute<Record<string, unknown>>(sql`select * from mistakes order by id`)),
    ];
    // Raw SQL in the 0013 shape, so later schema changes can't break this setup.
    await db.execute(sql`
      insert into content_sources (id, name, kind, licence, permitted_uses)
        values ('lexora-editorial', 'Editorial', 'editorial', 'All rights reserved', '{definitions}')`);
    await db.execute(sql`
      insert into language_items (id, slug, kind, headword, normalized, status, source_id, authored_by)
        values ('crucial', 'crucial', 'word', 'crucial', 'crucial', 'published', 'lexora-editorial', 'claude')`);
    await db.execute(sql`
      insert into senses (id, item_id, position, definition, part_of_speech, cefr, registers, skills,
          ielts_relevance, ielts_tasks, best_when)
        values ('crucial.essential', 'crucial', 1, 'not new', 'adjective', 'B2', '{neutral}', '{writing}',
          'core', '{writing-2}', 'something is not new')`);
    await db.execute(sql`
      insert into mistakes (id, sense_id, wrong, wrong_normalized, "right", explanation, type, position)
        values ('crucial.essential:m', 'crucial.essential', 'a', 'a', 'b', 'c', 'grammar', 0)`);
    const before = await rows();

    await migrate(db, { migrationsFolder: "drizzle" });

    expect(await rows()).toEqual(before.map((row) => ({ ...row, check_patterns: null })));
  });
});
